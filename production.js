"use strict";

const $ = id => document.getElementById(id);
const fmt = (n, digits = 1) => n.toLocaleString("en-US", {maximumFractionDigits: digits});
const percent = n => fmt(n * 100) + "%";
const sum = values => values.reduce((a, b) => a + b, 0);
const operations = ["Shoulder", "Collar", "Sleeves", "Side seam", "Hem"];
const initialCycles = [32, 48, 36, 40, 35];
const hours = [66, 71, 74, 69, 61, 73, 72, 70];
const historyStack = [];
const inputs = (id, values, min, max, step) => values.map((value, i) =>
  '<input type="number" id="' + id + i + '" value="' + value + '" min="' + min +
  '" max="' + max + '" step="' + step + '">');

$("hours").innerHTML = inputs("hour", hours, 0, 10000, 1).map((input, i) =>
  '<label><span class="column"><i></i></span>Hour ' + (i + 1) + '<br>' + input + '</label>').join("");
$("stations").innerHTML = inputs("cycle", initialCycles, 0.1, 600, 0.1).map((input, i) =>
  '<label class="station">' + operations[i] + '<span class="track"><i></i></span>' + input + '<b></b></label>').join("");
$("observations").innerHTML = inputs("obs", [40,42,41,43,44], 0.1, 600, 0.1).map((input, i) =>
  '<label>Sec ' + (i + 1) + input + '</label>').join("");
for (const name of ["from","to","operation"]) {
  operations.forEach((operation, i) => $(name).add(new Option(operation, i)));
}
$("from").value = $("operation").value = "1";

const value = id => $(id).valueAsNumber;
const read = (prefix, count) => Array.from({length:count}, (_, i) => value(prefix + i));
function balance(times) {
  const longest = Math.max(...times);
  const bottlenecks = operations.filter((_, i) => times[i] === longest);
  return {longest, bottlenecks, capacity:3600 / longest, efficiency:sum(times) / (times.length * longest)};
}

function calculate() {
  const counts = read("hour", 8);
  const good = sum(counts);
  const target = value("target");
  const times = read("cycle", 5);
  const line = balance(times);
  const takt = 8 * 3600 / target;
  const obs = read("obs", 5);
  const mean = sum(obs) / obs.length;
  const normal = mean * value("rating") / 100;
  const standard = normal * (1 + value("allowance") / 100);
  const failed = value("failed");
  const volume = good + failed;
  const current = failed * value("price");
  const proposed = volume * value("newRate") / 100 * value("price");
  return {counts, good, target, times, line, takt, obs, mean, normal, standard,
    volume, failed, current, proposed, monthly:(current - proposed) * value("shifts")};
}

function transfer(times) {
  const from = Number($("from").value), to = Number($("to").value);
  const seconds = value("move");
  if (from === to || seconds >= times[from] || times[to] + seconds > 600) return null;
  const next = times.slice();
  next[from] = +(times[from] - seconds).toFixed(1);
  next[to] = +(times[to] + seconds).toFixed(1);
  return next;
}

function dashboard({good, target, counts, line, times, takt}) {
  $("output").textContent = fmt(good);
  $("gap").textContent = good === target ? "Target met" : fmt(Math.abs(good - target)) + (good < target ? " below target" : " above target");
  $("attain").textContent = percent(good / target);
  $("capacity").textContent = fmt(line.capacity) + " pcs/h";
  $("constraint").textContent = line.bottlenecks.join(" & ") + " · " + fmt(line.longest) + " s";
  $("efficiency").textContent = percent(line.efficiency);
  const hourly = target / 8;
  const max = Math.max(hourly, ...counts) * 1.08;
  $("hours").style.setProperty("--target", percent(hourly / max));
  document.querySelectorAll(".column i").forEach((bar, i) => {
    bar.style.height = percent(counts[i] / max);
    bar.title = counts[i] + " of " + fmt(hourly, 3) + " pcs";
  });
  const achievable = line.capacity >= hourly;
  $("targetNote").textContent = "Target: " + fmt(hourly, 3) + " pcs/h. " +
    (achievable ? "Theoretical capacity covers the target before losses." :
    "Capacity falls short by " + fmt(hourly - line.capacity, 2) + " pcs/h before losses.") +
    (counts.some(n => n > line.capacity + 1e-8) ? " Some entries exceed modeled capacity. Check cycle times and carryover." : "");
  const scale = Math.max(takt, line.longest) * 1.04;
  $("stations").style.setProperty("--target", percent(takt / scale));
  document.querySelectorAll(".station").forEach((row, i) => {
    const slow = times[i] === line.longest;
    row.classList.toggle("slow", slow);
    row.querySelector("i").style.width = percent(times[i] / scale);
    row.querySelector("b").textContent = slow ? "Bottleneck" : times[i] > takt ? "Over takt" : "";
  });
  $("limits").textContent = "Takt: " + fmt(takt, 2) + " s/pc · Total work: " + fmt(sum(times)) +
    " s/pc · " + times.filter(n => n > takt).length + " of 5 stations over takt.";
  const next = transfer(times);
  const justApplied = $("apply").dataset.applied === "yes";
  $("apply").disabled = !next || justApplied;
  $("preview").textContent = justApplied ? "Change a transfer setting to try another move, or select Undo." :
    next ? "Preview: " + compare(line, balance(next)) :
    "Choose different stations and keep each cycle between 0.1 and 600 seconds.";
}

function compare(before, after) {
  return fmt(before.capacity) + " → " + fmt(after.capacity) + " pcs/h (" +
    percent(after.capacity / before.capacity - 1) + " change). Balance: " +
    percent(before.efficiency) + " → " + percent(after.efficiency) + ".";
}

function studies({mean, normal, standard, current, proposed, monthly, failed, volume}) {
  $("normal").textContent = "Mean " + fmt(mean, 2) + " s · Normal time " + fmt(normal, 2) + " s";
  $("standard").textContent = "Standard time: " + fmt(standard, 2) + " s · SMV " + fmt(standard / 60, 4) + " min";
  $("useTime").disabled = standard > 600 || standard < 0.1;
  if ($("useTime").disabled) $("standard").textContent += " (outside station range)";
  $("quality").textContent = fmt(volume) + " inspected · NG rate " + (volume ? percent(failed / volume) : "unavailable");
  $("costBars").replaceChildren();
  for (const [name, cost] of [["Current",current],["Proposed",proposed]]) {
    const row = document.createElement("div");
    row.textContent = name + ": " + fmt(cost, 0) + " VND/shift";
    const bar = document.createElement("i");
    bar.style.width = percent(cost / Math.max(current, proposed, 1));
    row.append(bar);
    $("costBars").append(row);
  }
  $("savings").textContent = "Estimated monthly " + (monthly < 0 ? "increase: " : "savings: ") + fmt(Math.abs(monthly), 0) + " VND";
}

function render() {
  const bad = document.querySelector("input:invalid, input:out-of-range");
  $("error").textContent = bad ? "Check the highlighted input. Figures are paused until all entries are valid." : "";
  $("export").disabled = !!bad;
  $("flowExport").disabled = !!bad;
  $("caseGrid").hidden = !!bad;
  if (bad) $("caseResult").textContent = "Correct the highlighted input to compare scenarios.";
  document.querySelectorAll("#caseSteps button, #caseColumns button").forEach(button => button.disabled = !!bad);
  $("staffExport").disabled = !!bad;
  renderStaffing(bad ? null : read("cycle",5));
  $("sendQuality").disabled = !!bad;
  $("sendOee").disabled = !!bad;
  for (const id of ["original","uLine","shortest","matchQueues","reduceQueues"]) $(id).disabled = !!bad;
  $("undo").disabled = !!bad || !historyStack.length;
  if (bad) {
    $("backMove").disabled = $("undoCase").disabled = true;
    $("moveHint").textContent = "Correct the highlighted input to refresh the flow diagram.";
    $("tryMove").disabled = true;
    $("recommend").textContent = "Check inputs before comparing options.";
    $("options").replaceChildren();
    $("assumptions").textContent = "";
    $("apply").disabled = $("useTime").disabled = true;
    return;
  }
  const state = calculate();
  dashboard(state);
  studies(state);
  renderPlans(state);
  renderFlow(state);
}

initFlow();
initStaffing();

$("sendOee").onclick = () => {
  const {good, failed, target} = calculate();
  location.href = "improvement.html?" + new URLSearchParams({good, failed, target});
};
$("sendQuality").onclick = () => {
  const {volume, failed} = calculate();
  if (!volume) {
    $("handoff").textContent = "Enter at least one inspected unit first.";
    return;
  }
  try {
    sessionStorage.setItem("fv-pending-shift", JSON.stringify([volume, failed]));
    location.href = "quality.html";
  } catch {
    $("handoff").textContent = "Enable session storage or enter the two counts manually on the SPC page.";
  }
};

function setCycles(times, action) {
  const previous = read("cycle", 5);
  if (action !== "Undo") historyStack.push(previous);
  times.forEach((t, i) => $("cycle" + i).value = t);
  $("apply").dataset.applied = action === "Transfer applied" ? "yes" : "no";
  $("change").textContent = action + ": " + compare(balance(previous), balance(times));
  render();
}

for (const input of document.querySelectorAll("input, select:not(#locale)")) {
  input.required = true;
  input.addEventListener("input", () => {
    if (["move","from","to"].includes(input.id) || input.id.startsWith("cycle")) {
      $("apply").dataset.applied = "no";
    }
    if (input.id.startsWith("cycle")) {
      historyStack.length = 0;
      $("change").textContent = "";
    }
    render();
  });
}
$("apply").onclick = () => setCycles(transfer(read("cycle", 5)), "Transfer applied");
$("undo").onclick = () => setCycles(historyStack.pop(), "Undo");
$("useTime").onclick = () => {
  const times = read("cycle", 5);
  const i = Number($("operation").value);
  times[i] = +calculate().standard.toFixed(1);
  setCycles(times, operations[i] + " updated");
  $("balance").scrollIntoView();
};
$("reset").onclick = () => {
  resetFlow();
  loadTeam("absence");
  document.querySelectorAll("input").forEach(input => input.value = input.defaultValue);
  $("from").value = $("operation").value = "1";
  $("to").value = "0";
  $("apply").dataset.applied = "no";
  historyStack.length = 0;
  $("change").textContent = "";
  render();
};

function report(s) {
  return {
    NextShift: planRows(s),
    Staffing: staffingRows(s.times),
    ...flowSheets(s),
    Shift: [
      ["FabricVision simulation", "First-pass pcs", "Target pcs"],
      ...s.counts.map((n, i) => ["Hour " + (i + 1), n, s.target / 8]),
      ["Shift total", s.good, s.target], ["Attainment (%)", 100 * s.good / s.target]
    ],
    Balance: [
      ["Station", "Seconds per piece", "Bottleneck", "Over takt"],
      ...operations.map((op, i) => [op, s.times[i], s.times[i] === s.line.longest ? "Yes" : "No", s.times[i] > s.takt ? "Yes" : "No"]),
      ["Takt (s)", s.takt], ["Capacity (pcs/h)", s.line.capacity],
      ["Balance efficiency (%)", 100 * s.line.efficiency],
      ["Last change", $("change").textContent || "None"]
    ],
    Study: [
      ["Operation", operations[$("operation").value]],
      ...s.obs.map((n,i) => ["Observation " + (i+1) + " (s)", n]),
      ["Rating (%)",value("rating")], ["Allowance on normal time (%)",value("allowance")],
      ["Mean (s)",s.mean], ["Normal (s)",s.normal], ["Standard (s)",s.standard], ["SMV (min)",s.standard/60]
    ],
    Rework: [
      ["Inspected units",s.volume], ["Failed units",s.failed],
      ["NG (%)",s.volume ? 100*s.failed/s.volume : "N/A"], ["VND per repair",value("price")],
      ["Proposed NG (%)",value("newRate")], ["Shifts per month",value("shifts")],
      ["Current VND per shift",s.current], ["Proposed VND per shift",s.proposed],
      ["Projected savings VND/month",s.monthly]
    ]
  };
}

$("staffExport").onclick = $("flowExport").onclick = $("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(snapshot(report(calculate())));
  link.download = "FabricVision-shift-simulation.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};
render();
