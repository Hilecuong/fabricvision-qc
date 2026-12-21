"use strict";

// Each entry is the bay occupied by the next operation in process order.
const originalRoute = [0, 5, 1, 8, 3, 2, 6];
const uRoute = [0, 1, 2, 5, 8, 7, 6];
const queues = [12, 32, 16, 8, 12];
const caseNames = ["Original Layout", "U-shaped Layout", "U-shaped Layout · 25% less WIP"];
const reduced = wip => wip.map(n => n * .75);
const changes = [];
let route = originalRoute;
let selectedBay = null;

function distance(a, b) {
  return Math.abs(a % 3 - b % 3) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3));
}

function pathSteps(path) {
  return sum(path.slice(1).map((bay, i) => distance(path[i], bay)));
}

// With seven free bays there are only 7 × 6 × 5 × 4 × 3 layouts.
function shortestLayout(current) {
  let best = current;
  let steps = pathSteps(best);
  let moves = 0;
  function visit(path, available) {
    if (path.length === 6) {
      const candidate = [...path, 6];
      const length = pathSteps(candidate);
      const count = candidate.filter((bay,i) => bay !== current[i]).length;
      if (length < steps || (length === steps && count < moves)) {
        steps = length;
        moves = count;
        best = candidate;
      }
      return;
    }
    for (const bay of available) visit([...path, bay], available.filter(b => b !== bay));
  }
  visit([0], [1,2,3,4,5,7,8]);
  return best;
}

function resetFlow() {
  changes.length = 0;
  selectedBay = null;
  route = originalRoute;
}

function showLayout(path, wip) {
  route = path;
  if (wip) wip.forEach((n,i) => $("trial"+i).value = n);
  selectedBay = null;
  render();
}

function updateLayout(path, wip) {
  const previous = read("trial", operations.length);
  const moved = path.some((bay,i) => bay !== route[i]);
  const changedQueues = wip && wip.some((n,i) => n !== previous[i]);
  // A preset can replace both the route and all five queues in one click.
  if (moved || changedQueues) {
    changes.push({path: route, wip: changedQueues ? previous : null});
  }
  showLayout(path, wip);
}

function undoLayout() {
  const previous = changes.pop();
  if (previous) showLayout(previous.path, previous.wip);
}

function pickBay(bay) {
  if ($("flowExport").disabled) return;
  if (selectedBay === null) {
    if (!route.includes(bay)) {
      $("moveHint").textContent = "Select a sewing station first.";
      return;
    }
    selectedBay = bay;
    render();
    return;
  }
  const first = selectedBay;
  updateLayout(route.map(b => b === first ? bay : b === bay ? first : b));
}

function initFlow() {
  for (let slot = 0; slot < 9; slot++) {
    const button = document.createElement("button");
    button.disabled = slot === 0 || slot === 6;
    button.onclick = () => pickBay(slot);
    $("floor").append(button);
  }
  $("original").onclick = () => updateLayout(originalRoute);
  $("uLine").onclick = () => updateLayout(uRoute);
  $("shortest").onclick = () => updateLayout(shortestLayout(route));
  $("backMove").onclick = $("undoCase").onclick = undoLayout;
  $("flow").innerHTML = operations.map((op,i) => `<article>
    <h3>${i+1}. ${op}</h3><p class="process"></p>
    <label>Current WIP<input id="wip${i}" type="number" min="0" max="10000" value="${queues[i]}"></label>
    <label>Trial WIP<input id="trial${i}" type="number" min="0" max="10000" step="0.25" value="${queues[i]}"></label>
    <p class="queue-time"></p></article>`).join("");
  $("matchQueues").onclick = () => updateLayout(route, read("wip",5));
  $("reduceQueues").onclick = () => updateLayout(route, reduced(read("wip",5)));
  for (const id of ["caseSteps","caseColumns"]) {
    caseNames.forEach((name,i) => {
      const button = document.createElement("button");
      button.textContent = id === "caseSteps" ? (i * 20) + "s · " + name : name;
      button.onclick = () => {
        const plan = flowModel(calculate()).cases[i];
        updateLayout(plan.path, plan.wip);
      };
      $(id).append(button);
    });
  }
}

function flowModel(state) {
  const pitch = value("pitch");
  const trips = Math.ceil(state.volume / value("bundle"));
  const throughput = state.volume / 8;
  const process = sum(state.times) / 60;
  function scenario(path, wip) {
    const meters = pathSteps(path) * pitch;
    const transport = meters / value("speed") / 60;
    const wait = throughput ? sum(wip) / throughput * 60 : null;
    const lead = throughput ? wait + transport + process : null;
    return {path, wip, meters, travel:meters*trips, transport, wait, lead, share:lead ? process/lead : null};
  }
  const current = read("wip",5);
  const base = scenario(originalRoute,current);
  return {pitch, trips, throughput, process, base,
    cases:[base, scenario(uRoute,current), scenario(uRoute,reduced(current))],
    trial:scenario(route, read("trial",5))};
}

function caseRows({cases, throughput}) {
  return [
    ["Material travel · m/bundle", ...cases.map(p => p.meters)],
    ["Transport · s/bundle", ...cases.map(p => p.transport * 60)],
    ["Waiting · min/piece", ...cases.map(p => p.wait)],
    ["Manufacturing lead time · min/piece", ...cases.map(p => p.lead)],
    ["Queued WIP · pcs", ...cases.map(p => sum(p.wip))],
    ["Gross throughput · pcs/h", ...cases.map(() => throughput)]
  ];
}

function renderCase(model) {
  const {cases, trial, throughput} = model;
  const [base,u,lean] = cases;
  for (const id of ["caseSteps","caseColumns"]) {
    cases.forEach((p,i) => {
      const active = p.path.join() === trial.path.join() && p.wip.join() === trial.wip.join();
      $(id).children[i].setAttribute("aria-pressed", String(active));
    });
  }
  $("caseGrid").innerHTML = caseRows(model).map(([name,...values]) => {
    const max = Math.max(...values);
    return `<b>${name}</b>` + values.map(n =>
      `<span>${n === null ? "N/A" : fmt(n,2)}<i style="width:${max ? percent(n/max) : "0%"}"></i></span>`
    ).join("");
  }).join("");
  $("caseResult").textContent = throughput ?
    `Layout saves ${fmt((base.transport-u.transport)*60,2)} s per bundle. Reducing queues saves another ${fmt(u.wait-lean.wait,2)} min per piece. Total lead time saved: ${fmt(base.lead-lean.lead,2)} min per piece.` :
    "Zero output. Waiting and lead time cannot be estimated.";
}

function drawFloor({pitch, base, trial, trips}) {
  const names = ["Cut input", ...operations, "Finish"];
  const point = bay => [bay % 3 * 100 + 6, Math.floor(bay / 3) * 100 + 91];
  let path = "";
  const dots = [];
  $("legs").replaceChildren();
  route.forEach((bay,i) => {
    const [x,y] = point(bay);
    dots.push(`<circle cx="${x}" cy="${y}" r="3.6" fill="#113e33"/>`);
    if (!i) { path = "M " + x + " " + y; return; }
    path += " H " + x + " V " + y;
    const item = document.createElement("li");
    item.textContent = names[i-1] + " → " + names[i] + ": " + fmt(distance(route[i-1],bay)*pitch) + " m";
    $("legs").append(item);
  });
  $("route").innerHTML = `<path d="${path}" fill="none" stroke="#3e876c" stroke-width="3" vector-effect="non-scaling-stroke"/>${dots.join("")}`;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("route").insertAdjacentHTML("beforeend", `<circle r="4.5" fill="#f4ac45" stroke="#583911" stroke-width=".8">
      <animateMotion path="${path}" dur="7s" repeatCount="1" fill="freeze"/></circle>`);
  }
  document.querySelectorAll("#floor button").forEach((button,bay) => {
    const i = route.indexOf(bay);
    button.classList.toggle("vacant", i < 0);
    button.setAttribute("aria-pressed", String(bay === selectedBay));
    button.innerHTML = "<span>Bay " + (bay+1) + "</span>" + (i < 0 ? "Vacant" :
      (i > 0 && i < 6 ? i + ". " : "") + names[i]);
  });
  $("backMove").disabled = $("undoCase").disabled = !changes.length;
  $("moveHint").textContent = selectedBay === null ? "Follow steps 1–5. Select a station to move it." :
    "Move " + names[route.indexOf(selectedBay)] + " to another bay, or select it again to cancel.";
  $("layoutName").textContent = route.join() === originalRoute.join() ? "Original layout" :
    route.join() === uRoute.join() ? "U-shaped line" : "Custom layout";
  $("travel").innerHTML = `<p>Original → selected layout</p>
    <h2>${fmt(base.meters)} → ${fmt(trial.meters)} m</h2>
    <p>Per bundle · ${fmt(trips)} trips per shift</p>
    <p>${fmt(base.travel)} → ${fmt(trial.travel)} loaded meters per shift</p>`;
  const saved = base.travel - trial.travel;
  $("distanceDelta").textContent = saved === 0 ? "No change in shift distance. Try a different layout." :
    fmt(Math.abs(saved)) + " m " + (saved > 0 ? "less" : "more") + " travel per shift (" +
    percent(Math.abs(saved)/base.travel) + "). " + fmt(Math.abs(saved)/value("speed")/60,2) + " min of loaded travel " +
    (saved > 0 ? "avoided." : "added.");
}

function renderFlow(state) {
  const model = flowModel(state);
  const {base, trial, throughput, process} = model;
  drawFloor(model);
  renderCase(model);
  $("signal").textContent = "Order: " + fmt(state.target) + " good pcs → shift plan → cut release. " +
    "Simulated gross flow (good + failed) ÷ 8 h: " + fmt(throughput,3) + " pcs/h. " +
    (throughput > state.line.capacity ? "Above modeled capacity. Verify inputs before using this estimate." : "");
  document.querySelectorAll("#flow article").forEach((node,i) => {
    const peak = trial.wip[i] > 0 && trial.wip[i] === Math.max(...trial.wip);
    node.classList.toggle("longest",peak);
    node.querySelector(".process").textContent = fmt(state.times[i]) + " s · Bay " + (route[i+1] + 1);
    node.querySelector(".queue-time").textContent = throughput ?
      fmt(trial.wip[i]/throughput*60,2) + " min wait" + (peak ? " · longest" : "") : "Wait unknown";
  });
  $("timeline").replaceChildren();
  $("queueHint").textContent = "Queued pieces: " + fmt(sum(base.wip),2) + " → " + fmt(sum(trial.wip),2) +
    ". Operations follow sewing order even when bays move.";
  if (!throughput) {
    $("leadDelta").textContent = "Enter inspected pieces in Hourly output or Failed units to estimate lead time.";
    return;
  }
  const max = Math.max(base.lead,trial.lead);
  for (const [name,plan] of [["Current",base],["Trial",trial]]) {
    const row = document.createElement("div");
    row.innerHTML = `<b>${name} · ${fmt(plan.lead,2)} min per piece</b>
      <div class="strip">${[plan.wait,plan.transport,process].map(n => '<i style="width:'+percent(n/max)+'"></i>').join("")}</div>
      <p>Queue ${fmt(plan.wait,2)} min · Travel ${fmt(plan.transport,2)} min · Process ${fmt(process,2)} min · Processing share ${percent(plan.share)}</p>`;
    $("timeline").append(row);
  }
  const delta = base.lead - trial.lead;
  $("leadDelta").textContent = Math.abs(delta) < 1e-8 ? "Same lead time. Try reducing the queues or changing the layout." :
    "Estimated lead time " + (delta > 0 ? "falls" : "rises") + " by " + fmt(Math.abs(delta),3) +
    " min per piece (" + percent(Math.abs(delta)/base.lead) + ").";
}

function flowSheets(state) {
  const model = flowModel(state);
  const {base,trial,process,pitch,trips,throughput} = model;
  const names = ["Cut input", ...operations, "Finish"];
  return {
    Layout: [
      ["Step","Original bay","Trial bay","Original leg m","Trial leg m"],
      ...names.map((name,i) => [name,base.path[i]+1,route[i]+1,
        i ? distance(base.path[i-1],base.path[i])*pitch : 0, i ? distance(route[i-1],route[i])*pitch : 0]),
      ["Distance", "Original", "Trial"],["Meters per bundle",base.meters,trial.meters],
      ["Loaded meters per shift",base.travel,trial.travel],["Bay pitch (m)",pitch],
      ["Pieces per bundle",value("bundle")],["Trips",trips],["Speed (m/s)",value("speed")]
    ],
    VSM: [
      ["Operation","Current WIP","Trial WIP","Seconds"],
      ...operations.map((name,i) => [name,base.wip[i],trial.wip[i],state.times[i]]),
      ["Metric","Current","Trial"],["Throughput (pcs/h)",throughput,throughput],
      ["Queue (min)",base.wait ?? "N/A",trial.wait ?? "N/A"],["Travel (min)",base.transport,trial.transport],
      ["Process (min)",process,process],["Lead time (min)",base.lead ?? "N/A",trial.lead ?? "N/A"],
      ["Processing share (%)",throughput ? base.share*100 : "N/A",throughput ? trial.share*100 : "N/A"],
      ["Steady flow assumed. Simulation only."],
      ["Case study", ...caseNames],
      ...caseRows(model).map(row => row.map(n => n ?? "N/A"))
    ]
  };
}
