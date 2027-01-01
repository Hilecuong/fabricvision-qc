"use strict";

const el = id => document.getElementById(id);
const reference = 300 / 10000;
const pct = n => (100*n).toFixed(2) + "%";
const lotName = i => "L" + String(i+1).padStart(2,"0");
const storageKey = "fabricvision-quality-1";
const timestamp = () => new Date().toISOString();
const text = id => el(id).value.trim();
function sample() {
  return {
    lots:[[240,6],[320,11],[280,7],[400,14],[200,5],[350,10],
          [250,11],[300,24],[420,15],[270,9],[350,7],[300,10]],
    reports:[], selected:7
  };
}
function storageWarning() {
  el("storage").textContent = "Session storage unavailable. Export before leaving this page.";
  el("storage").className = "warn";
}
function load() {
  let data = sample();
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) data = JSON.parse(saved);
    const transfer = sessionStorage.getItem("fv-pending-shift");
    if (transfer) {
      const [n,ng] = JSON.parse(transfer);
      if (Number.isInteger(n) && n > 0 && n <= 160000 && Number.isInteger(ng) && ng >= 0 && ng <= n) {
        data.selected = data.lots.push([n,ng]) - 1;
        el("notice").textContent = "Added " + lotName(data.selected) + " from Production. Compare only shifts with similar inspection conditions.";
      }
      sessionStorage.removeItem("fv-pending-shift");
    }
  } catch { storageWarning(); }
  return data;
}
let state = load();
let active = state.reports.findIndex(r=>r.lot===state.selected);
function save() {
  try { sessionStorage.setItem(storageKey, JSON.stringify(state)); }
  catch { storageWarning(); }
}
function stats([n,ng]) {
  const margin = 3 * Math.sqrt(reference * (1-reference) / n);
  const upper = Math.min(1,reference + margin);
  const lower = Math.max(0,reference - margin);
  const rate = ng / n;
  const signal = rate > upper ? "High" : rate < lower ? "Low" : "Within";
  return {n,ng,rate,upper,lower,signal};
}
function draw(points) {
  const max = Math.max(...points.map(p => Math.max(p.rate,p.upper))) * 1.16;
  const width = Math.max(760, points.length * 76 + 72);
  const step = (width - 72) / points.length;
  const x = i => 54 + (i + .5) * step;
  const y = value => 270 - 245 * value/max;
  const chart = el("chart");
  chart.setAttribute("viewBox", "0 0 " + width + " 314");
  chart.style.minWidth = width + "px";
  const parts = [];
  for (let i=0;i<=4;i++) {
    const level = max*i/4;
    const h = y(level);
    parts.push(`<line x1="54" x2="${width-18}" y1="${h}" y2="${h}" stroke="#d9e5de"/>
      <text x="48" y="${h+5}" text-anchor="end">${(level*100).toFixed(1)}%</text>`);
  }
  for (const key of ["upper","lower","center","rate"]) {
    const limit = key === "upper" || key === "lower";
    const coords = points.map((p,i) => x(i) + "," + y(key === "center" ? reference : p[key])).join(" ");
    const stroke = limit ? "#ae611c" : key === "rate" ? "#176751" : "#527eb8";
    parts.push(`<polyline points="${coords}" stroke="${stroke}" fill="none" stroke-width="${key === "rate" ? 3 : 2}" stroke-dasharray="${limit ? '6 4' : 'none'}"/>`);
  }
  points.forEach((p,i) => {
    const high = p.signal !== "Within";
    const title = lotName(i) + ", " + pct(p.rate) + ", " + p.signal;
    const cy = y(p.rate);
    parts.push(`<g tabindex="0" role="button" data-lot="${i}" aria-label="${title}" aria-pressed="${state.selected===i}">
      <title>${title}</title>
      <rect x="${x(i)-step/2}" y="10" width="${step}" height="296" rx="8" fill="${state.selected===i ? '#549b7426' : 'transparent'}"/>
      ${high ? '<path transform="translate('+x(i)+' '+cy+')" d="M0 -9 L9 0 L0 9 L-9 0 Z" fill="#b43b16"/>' :
      '<circle cx="'+x(i)+'" cy="'+cy+'" r="6" fill="#176751" stroke="white" stroke-width="2"/>'}
      <text x="${x(i)}" y="295" class="${high?'hit':''}" text-anchor="middle">${lotName(i)}</text>
      ${high || state.selected===i ? '<text text-anchor="middle" x="'+x(i)+'" y="'+(cy-15)+'">'+pct(p.rate)+'</text>' : ''}
    </g>`);
  });
  chart.innerHTML = parts.join("");
  const selected = chart.querySelector('[aria-pressed="true"]');
  const box = chart.parentElement;
  box.scrollLeft = Math.max(0,selected.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft - box.clientWidth/2 + step/2);
}

function refresh() {
  save();
  const points = state.lots.map(stats);
  const total = points.reduce((n,p)=>n+p.n,0);
  const failed = points.reduce((n,p)=>n+p.ng,0);
  const alerts = points.filter(p=>p.signal !== "Within").length;
  const closed = state.reports.filter(r=>r.status === "Closed").length;
  el("total").textContent = total.toLocaleString("en-US");
  el("lotCount").textContent = points.length + " lots";
  el("rate").textContent = pct(failed/total);
  el("ng").textContent = failed + " NG units";
  el("signals").textContent = alerts;
  el("next").disabled = !alerts;
  el("open").textContent = state.reports.length - closed;
  el("closed").textContent = closed + " closed";
  el("lot").replaceChildren(...points.map((p,i)=>new Option(lotName(i),i)));
  el("lot").value = state.selected;
  el("lotRows").replaceChildren();
  points.forEach((p,i)=>{
    const row = el("lotRows").insertRow();
    if (p.signal !== "Within") row.className = "signal";
    for (const val of [lotName(i),p.n,p.ng,pct(p.rate),pct(p.lower),pct(p.upper),p.signal]) row.insertCell().textContent = val;
  });
  draw(points);
  const i = state.selected;
  const p = points[i];
  const locked = state.reports.some(r=>r.lot===i);
  el("size").value = p.n;
  el("failed").value = p.ng;
  el("failed").max = p.n;
  el("saveLot").textContent = locked ? "Lot locked" : "Update lot";
  el("size").disabled = el("failed").disabled = el("saveLot").disabled = locked;
  el("reading").textContent = describe(i) + (p.n*reference<5 ? " Small sample. Interpret with caution." : "");
  el("reading").className = p.signal === "Within" ? "" : "signal";
  el("source").textContent = describe(i);
  el("reportForm").hidden = !p.ng || locked;
  el("investigate").disabled = !p.ng && !locked;
  el("investigate").textContent = locked ? "View NCR ↓" : "Draft NCR ↓";
  if (locked) el("source").textContent += " Report recorded. This lot is locked.";
  if (!p.ng) el("source").textContent += " Select a lot with a confirmed NG unit.";
  register();
}
function describe(i) {
  const p = stats(state.lots[i]);
  return lotName(i) + " · " + p.ng + "/" + p.n + " NG (" + pct(p.rate) + ") · LCL " + pct(p.lower) +
    " · UCL " + pct(p.upper) + " · " + p.signal;
}
function selectLot(i) {
  state.selected = i;
  el("notice").textContent = "";
  el("reportForm").reset();
  const existing = state.reports.findIndex(r=>r.lot===i);
  active = existing;
  refresh();
}
el("lot").onchange = () => selectLot(Number(el("lot").value));
el("chart").onclick = e => {
  const point = e.target.closest("[data-lot]");
  if (point) selectLot(Number(point.dataset.lot));
};
el("chart").onkeydown = e => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    selectLot(Number(e.target.dataset.lot));
    el("chart").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
};
el("next").onclick = () => {
  for(let k=1;k<=state.lots.length;k++) {
    const i = (state.selected+k)%state.lots.length;
    if (stats(state.lots[i]).signal !== "Within") return selectLot(i);
  }
};
el("size").oninput = () => el("failed").max = el("size").value;
el("addLot").onclick = () => {
  pendingLot();
  if (el("lot").value !== "-1") el("lot").add(new Option("New", "-1"));
  el("lot").value = "-1";
  el("size").disabled = el("failed").disabled = el("saveLot").disabled = false;
  el("size").value = 300;
  el("failed").max = 300;
  el("failed").value = 0;
  el("saveLot").textContent = "Add to chart";
  el("size").focus();
  el("size").select();
};
el("lotForm").onsubmit = e => {
  e.preventDefault();
  const i = Number(el("lot").value);
  if (state.reports.some(r=>r.lot===i)) return;
  const index = i === -1 ? state.lots.length : i;
  state.lots[index] = [Number(el("size").value),Number(el("failed").value)];
  selectLot(index);
};

function pendingLot() {
  el("investigate").disabled = true;
  el("reportForm").hidden = true;
  el("reading").textContent = "Save the counts to update the chart and start a report.";
  el("source").textContent = "Save the lot above before creating a report.";
}
el("lotForm").addEventListener("input", e => {if(e.target.id !== "lot") pendingLot();});
el("investigate").onclick = () => el("ncr").scrollIntoView();
el("example").onclick = () => {
  el("defect").value = "Hole";
  window.FVExample(el("issue"),"Sample case: holes along the collar seam on inspected pieces.");
  window.FVExample(el("hold"),"Hold affected bundles and check adjacent bundles before release.");
};
function fields(ids) {
  return Object.fromEntries(ids.map(id=>[id,text(id)]));
}
function logEvent(r, event, details) {
  r.history.push({time:timestamp(),event,details});
  save();
}
el("reportForm").onsubmit = e => {
  e.preventDefault();
  if (el("reportForm").hidden || state.reports.some(r=>r.lot===state.selected)) return;
  const r = {id:"NCR-" + String(state.reports.length+1).padStart(3,"0"),lot:state.selected,
    ...fields(["defect","severity","owner","due","issue","hold"]),status:"Open",history:[]};
  active = state.reports.push(r)-1;
  logEvent(r,"Created",r.issue + "\nContainment: " + r.hold);
  refresh();
  el("capa").scrollIntoView();
};
function register() {
  const list = el("register");
  list.replaceChildren();
  if (!state.reports.length) list.textContent = "No reports yet. Try Fill example on lot L08.";
  state.reports.forEach((report,i)=>{
    const button = document.createElement("button");
    button.textContent = report.id + " · " + lotName(report.lot) + " · " + report.status;
    button.setAttribute("aria-pressed",String(i===active));
    const line = document.createElement("span");
    line.textContent = report.defect + " · " + report.owner + " · Due " + report.due;
    button.append(line);
    button.onclick = () => {selectLot(report.lot);el("capa").scrollIntoView();};
    list.append(button);
  });
  const r = state.reports[active];
  el("history").replaceChildren();
  el("actionForm").hidden = !r || !["Open","Revise"].includes(r.status);
  el("verifyForm").hidden = r?.status !== "Verify";
  if (!r) {
    el("status").textContent = "Create a report to assign actions.";
    return;
  }
  if (el("capa").dataset.current !== r.id) {
    el("actionForm").reset();
    el("verifyForm").reset();
    el("capa").dataset.current = r.id;
    for (const key of ["cause","correct","prevent"]) el(key).value = r[key] || "";
  }
  el("status").textContent = [r.id,lotName(r.lot),r.defect,r.severity,r.owner,"Due " + r.due,r.status].join(" · ");
  for (const entry of [...r.history].reverse()) {
    const block = document.createElement("article");
    const title = document.createElement("h3");
    title.textContent = entry.event + " · " + new Date(entry.time).toLocaleString("en-GB");
    const note = document.createElement("p");
    note.textContent = entry.details;
    block.append(title,note);
    el("history").append(block);
  }
}
el("examplePlan").onclick = () => {
  const hole = state.reports[active].defect === "Hole";
  window.FVExample(el("cause"),hole ? "Sample trial: a damaged needle reproduced collar holes on test pieces." :
    "Sample trial: the defect was reproduced using the previous workstation setup.");
  window.FVExample(el("correct"),hole ? "Replace the needle and inspect first-off pieces." : "Restore the approved setup and inspect first-off pieces.");
  window.FVExample(el("prevent"),"Add a start-of-shift check and train operators on the updated checklist.");
};
el("actionForm").onsubmit = e => {
  e.preventDefault();
  if (el("actionForm").hidden) return;
  const r = state.reports[active];
  Object.assign(r,fields(["cause","correct","prevent"]),{status:"Verify"});
  logEvent(r,"Plan saved","Cause: " + r.cause + "\nCorrection: " + r.correct + "\nPrevention: " + r.prevent);
  el("verifyForm").reset();
  el("repeat").removeAttribute("max");
  refresh();
};
el("checked").oninput = () => el("repeat").max = el("checked").value;
el("verifyForm").onsubmit = e => {
  e.preventDefault();
  if (el("verifyForm").hidden) return;
  const r = state.reports[active];
  const n = Number(el("checked").value), repeat = Number(el("repeat").value);
  r.status = n >= 100 && !repeat ? "Closed" : "Revise";
  logEvent(r,r.status === "Closed" ? "Verified and closed" : "Verification failed — revise plan",
    repeat + " repeat defects in " + n + " units. " + text("evidence"));
  refresh();
};
for (const form of document.forms) {
  form.addEventListener("submit", event => {
    for (const input of form.querySelectorAll("textarea, #owner")) {
      if (!input.value.trim()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        input.value = "";
        input.reportValidity();
        return;
      }
    }
  }, true);
}
el("export").onclick = () => {
  const sheets = {
    SPC:[["Lot","Inspected","NG","Rate (%)","LCL (%)","Center (%)","UCL (%)","Signal"],
      ...state.lots.map((counts,i)=>{
        const p = stats(counts);
        return [lotName(i),p.n,p.ng,100*p.rate,100*p.lower,100*reference,100*p.upper,p.signal];
      })],
    NCR:[["Report","Lot","Defect","Severity","Owner","Due","Status","Issue","Containment"],
      ...state.reports.map(r=>[r.id,lotName(r.lot),r.defect,r.severity,r.owner,r.due,r.status,r.issue,r.hold])],
    CAPA:[["Report","UTC","Event","Details"],
      ...state.reports.flatMap(r=>r.history.map(h=>[r.id,h.time,h.event,h.details]))]
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(snapshot(sheets));
  a.download = "FabricVision-quality-demo.xlsx";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
el("reset").onclick = () => {
  if (!confirm(window.FVText("Clear saved lots and reports in this demo tab?"))) return;
  state = sample();
  active = -1;
  el("capa").dataset.current = "";
  selectLot(state.selected);
};
const due = new Date();
due.setDate(due.getDate()+7);
el("due").defaultValue = [due.getFullYear(),String(due.getMonth()+1).padStart(2,"0"),String(due.getDate()).padStart(2,"0")].join("-");
refresh();
if (location.hash === "#from-register") {
  try {
    history.replaceState(null,"",location.pathname);
    const key = "fv:qc:point";
    const [n,ng] = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    if (!Number.isInteger(n) || n < 1 || n > 160000 || !Number.isInteger(ng) || ng < 0 || ng > n) throw Error();
    el("addLot").click();
    el("size").value = el("failed").max = n;
    el("failed").value = ng;
    el("reading").textContent = "QC records preview · "+ng+" / "+n+" NG. Confirm comparable sampling before adding a new point. This chart assigns its own lot number.";
  } catch {
    el("notice").textContent = "No pending counts. Return to QC records to preview a lot.";
  }
}
