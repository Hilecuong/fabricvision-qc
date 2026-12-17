"use strict";

// Station times use tenths of a second. Only the slower station in a pair can benefit from giving work away.
function adjacentMove(ticks, limit) {
  let best = {cycle: Math.max(...ticks), amount: 0};
  for (let i = 1; i < ticks.length; i++) {
    const from = ticks[i] > ticks[i - 1] ? i : i - 1;
    const to = from === i ? i - 1 : i;
    const rest = ticks.filter((_, j) => j !== from && j !== to);
    const amount = Math.min(limit, Math.floor((ticks[from] - ticks[to]) / 2));
    const cycle = Math.max(...rest, ticks[from] - amount, ticks[to] + amount);
    const needed = ticks[from] - cycle;
    if (cycle < best.cycle || (cycle === best.cycle && needed > 0 && needed < best.amount)) {
      best = {cycle, amount: needed, from, to};
    }
  }
  return best;
}

function planShift(state, settings) {
  const {times, volume, good, target} = state;
  const {downtime, maxMove, otRate, otLimit, extraCost} = settings;
  if (!volume || !good) return [];
  const ticks = times.map(n => Math.round(n * 10));
  const move = adjacentMove(ticks, Math.round(maxMove * 10));
  const slow = ticks.indexOf(Math.max(...ticks));
  const parallel = ticks.map((n, i) => i === slow ? n / 2 : n);
  const minutes = 480 - downtime;
  const required = Math.ceil(target * volume / good);

  function estimate(name, action, cycle, staff, fixedCost) {
    const output = mins => Math.floor(Math.floor(mins * 600 / cycle) * good / volume);
    const pieces = output(minutes);
    const overtime = Math.max(0, Math.ceil(required * cycle / 600) - minutes);
    const allowed = Math.min(otLimit, overtime);
    const cost = fixedCost + staff * allowed * otRate / 60;
    return {name, action, staff, seconds:cycle / 10, pieces, overtime, allowed, cost,
      shortfall:Math.max(0, target - output(minutes + allowed))};
  }

  const trial = move.amount ? move.amount / 10 + " s: " + operations[move.from] + " → " + operations[move.to]
    : "No faster adjacent move";
  const plans = [
    estimate("Current line", "Keep station times", ticks[slow], times.length, 0),
    {...estimate("Rebalance", trial, move.cycle, times.length, 0), move},
    estimate("Parallel station", "Add a second " + operations[slow] + " station", Math.max(...parallel), times.length + 1, extraCost)
  ];
  const feasible = plans.filter(p => !p.shortfall);
  feasible.sort((a, b) => a.cost - b.cost || a.overtime - b.overtime);
  if (feasible.length) feasible[0].best = true;
  return plans;
}

function settings() {
  return {downtime:value("downtime"), maxMove:value("maxMove"), otRate:value("otRate"),
    otLimit:value("otLimit"), extraCost:value("extraCost")};
}

function renderPlans(s) {
  const config = settings();
  const plans = planShift(s, config);
  const preview = $("tryMove");
  preview.disabled = true;
  $("options").replaceChildren();
  $("assumptions").textContent = "";
  if (!plans.length) {
    $("recommend").textContent = "Enter some first-pass output before estimating yield and staffing.";
    return;
  }
  $("assumptions").textContent = (480 - config.downtime) + " productive minutes · " +
    percent(s.good / s.volume) + " first-pass yield · target " + fmt(s.target) + " good pcs";
  const scale = Math.max(s.target, ...plans.map(p => p.pieces)) * 1.04;
  $("options").style.setProperty("--target", percent(s.target / scale));
  for (const p of plans) {
    const card = document.createElement("article");
    card.className = p.best ? "plan best" : "plan";
    card.innerHTML = `<h3>${p.name}</h3><p>${p.action}</p>
      <strong>${fmt(p.pieces)}</strong><p>good pcs before OT</p>
      <div class="track"><i style="width:${percent(p.pieces / scale)}"></i></div>
      <p class="${p.shortfall ? "short" : ""}">${p.shortfall ? fmt(p.shortfall) + " short after OT limit" :
        p.overtime ? "Target met with OT" : "Target met in shift"}</p>
      <dl><dt>Operators</dt><dd>${p.staff}</dd>
      <dt>Cycle</dt><dd>${fmt(p.seconds,2)} s</dd>
      <dt>OT needed</dt><dd>${fmt(p.overtime)} min</dd>
      <dt>OT planned</dt><dd>${fmt(p.allowed)} min</dd>
      <dt>Extra VND</dt><dd>${fmt(p.cost,0)}</dd></dl>`;
    $("options").append(card);
  }
  const best = plans.find(p => p.best);
  $("recommend").textContent = best
    ? best.name + " meets the target at the lowest modeled extra cost: " + fmt(best.cost,0) + " VND. Verify with a short trial."
    : "No option covers this order within the OT limit. Check the deadline or allocate more capacity.";
  const move = plans[1].move;
  if (move.amount) {
    preview.disabled = false;
    preview.onclick = () => {
      $("from").value = move.from;
      $("to").value = move.to;
      $("move").value = move.amount / 10;
      $("move").dispatchEvent(new Event("input"));
      $("balance").scrollIntoView();
      $("apply").focus({preventScroll:true});
    };
  }
}

function planRows(s) {
  const cfg = settings();
  const plans = planShift(s, cfg);
  return [
    ["Next shift simulation", "First-pass target", s.target],
    ["Downtime (min)",cfg.downtime], ["OT limit (min)",cfg.otLimit],
    ["Transfer limit (s)",cfg.maxMove], ["OT VND/person/h",cfg.otRate],
    ["Extra station VND",cfg.extraCost], ["Yield (%)",s.volume ? s.good / s.volume * 100 : "N/A"],
    ["Plan","Change","Operators","Cycle (s)","Good before OT","OT needed (min)","OT planned (min)","Shortfall","Extra VND","Lowest feasible cost"],
    ...plans.map(p => [p.name,p.action,p.staff,p.seconds,p.pieces,p.overtime,p.allowed,p.shortfall,Math.round(p.cost),p.best?"Yes":""]),
    [!plans.length ? "No positive yield" : plans.some(p => p.best) ? "Trial required before use" : "No feasible plan"]
  ];
}
