"use strict";

const data = window.FABRICVISION;
const el = id => document.getElementById(id);
const pct = value => (100 * value).toFixed(1) + "%";
const label = name => name.replace("Needle Mark", "Needle mark").replace(/\s+defect$/i, "").replace(/^./, letter => letter.toUpperCase());
const number = new Intl.NumberFormat("en", {maximumFractionDigits: 1, minimumFractionDigits: 1});
const reviews = new Map();
const sampleNames = new Map(data.samples.map((item, index) => [item.id, "Sample " + String.fromCharCode(65 + index)]));
const defectType = el("defect-type");
const inspectionButtons = new Map();
let sample = data.samples[0];

const thresholdInput = el("threshold");
thresholdInput.value = Math.round(data.threshold * 100);
const threshold = () => Number(thresholdInput.value) / 100;
const visibleBoxes = () => sample.boxes.filter(box => box.score >= threshold()).slice(0, 3);

function boxNode({box, score, class: kind}) {
  const [x1, y1, x2, y2] = box.map(value => value * 100);
  const node = document.createElement("div");
  node.className = y1 < 7 ? "box top" : "box";
  Object.assign(node.style, {left: x1 + "%", top: y1 + "%", width: (x2 - x1) + "%", height: (y2 - y1) + "%"});
  const text = document.createElement("span");
  text.textContent = label(data.labels[kind]) + " " + Math.round(score * 100) + "%";
  node.append(text);
  return node;
}

function renderInspection() {
  const boxes = visibleBoxes();
  const value = threshold().toFixed(2);
  el("threshold-value").value = value;
  el("box-count").textContent = boxes.length + (boxes.length === 1 ? " detection" : " detections");
  el("boxes").replaceChildren(...boxes.map(boxNode));
  el("boxes").hidden = !el("overlay").checked;
  el("decision").textContent = boxes.length ? "Flag for review" : "No defect flagged";
  el("decision").classList.toggle("flagged", boxes.length > 0);
  const highestByClass = new Map();
  for (const box of boxes) {
    highestByClass.set(box.class, Math.max(box.score, highestByClass.get(box.class) || 0));
  }
  const kinds = [...highestByClass].sort((a, b) => b[1] - a[1]);
  el("detections").replaceChildren(...kinds.map(([kind, score]) => {
    const item = document.createElement("li");
    item.textContent = label(data.labels[kind]) + " · peak confidence " + pct(score);
    return item;
  }));
  const review = reviews.get(sample.id);
  el("ok").setAttribute("aria-pressed", String(review?.decision === "OK"));
  el("ng").setAttribute("aria-pressed", String(review?.decision === "NG"));
  el("review").textContent = review ? "Saved " + review.decision + " at threshold " + review.threshold + "." : "Awaiting your QC decision.";
  el("bundle-link").hidden = !review;
}

function showDefectError(show) {
  el("defect-error").hidden = !show;
  defectType.setAttribute("aria-invalid", String(show));
}

function selectSample(selected) {
  sample = selected;
  const image = el("sample-image");
  image.width = sample.width;
  image.height = sample.height;
  image.parentElement.style.setProperty("--aspect", sample.width / sample.height);
  image.src = sample.image;
  image.alt = "Fabric inspection " + sampleNames.get(sample.id);
  el("sample-name").textContent = sampleNames.get(sample.id);
  el("truth").textContent = sample.truth === "OK" ? "OK · Labeled clean" :
    "NG · " + sample.truthClasses.map(label).join(", ");
  el("reference").open = false;
  el("ref-hint").hidden = !sample.referenceBox;
  el("ref-box").hidden = true;
  el("ref-box").replaceChildren();
  if (sample.referenceBox) {
    const [x,y,r,b] = sample.referenceBox;
    const frame = document.createElement("div");
    Object.assign(frame.style, {position:"absolute", outline:"3px dashed #36baff", left:pct(x), top:pct(y), width:pct(r-x), height:pct(b-y)});
    el("ref-box").append(frame);
  }
  defectType.value = reviews.get(sample.id)?.defect || "";
  showDefectError(false);
  for (const [id, {button}] of inspectionButtons) {
    button.setAttribute("aria-pressed", String(id === sample.id));
  }
  renderInspection();
}

function saveReview(decision) {
  const defect = decision === "NG" ? defectType.value : "";
  if (decision === "NG" && !defect) {
    showDefectError(true);
    defectType.focus();
    return;
  }
  showDefectError(false);
  setPreview(false);
  defectType.value = defect;
  reviews.set(sample.id, {
    decision, defect, threshold: threshold().toFixed(2), flagged: visibleBoxes().length > 0,
    types: visibleBoxes().map(box => label(data.labels[box.class]).toLowerCase()),
  });
  renderInspection();
  renderShift();
  document.dispatchEvent(new Event("review-saved"));
}

function comparison(review) {
  if (review.decision === "NG" && !review.flagged) return "Unflagged NG";
  if (review.decision === "OK" && review.flagged) return "Flagged OK";
  if (review.decision === "NG" && !review.types.includes(review.defect.toLowerCase())) return "Different defect";
  return "Agreement";
}

function renderRechecks() {
  const list = el("rechecks");
  list.replaceChildren();
  if (!reviews.size) return;
  for (const item of data.samples) {
    const review = reviews.get(item.id);
    if (!review || comparison(review) === "Agreement") continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "export";
    button.textContent = `Recheck ${sampleNames.get(item.id)} · ${comparison(review)} at ${review.threshold}`;
    button.onclick = () => {
      thresholdInput.value = Math.round(Number(review.threshold) * 100);
      el("overlay").checked = true;
      selectSample(item);
      thresholdInput.focus({preventScroll: true});
      el("inspection").scrollIntoView();
    };
    list.append(button);
  }
  el("comparison").textContent = list.childElementCount
    ? `${list.childElementCount} of ${reviews.size} decisions differ. Reopen a sample at its saved threshold.`
    : "All saved decisions agree with the model flags.";
}

function renderShift() {
  renderRechecks();
  const log = el("review-log");
  log.replaceChildren();
  let passed = 0;
  const defects = new Map();
  for (const [id, {state}] of inspectionButtons) {
    const review = reviews.get(id);
    state.textContent = review?.decision || "Pending";
    state.dataset.decision = review?.decision || "";
    if (!review) continue;

    const row = log.insertRow();
    const fields = [sampleNames.get(id), review.decision, review.defect || "—",
      review.flagged ? "Yes" : "No", review.threshold];
    for (const field of fields) row.insertCell().textContent = field;
    if (review.decision === "OK") passed += 1;
    else defects.set(review.defect, (defects.get(review.defect) || 0) + 1);
  }
  if (!reviews.size) {
    const cell = log.insertRow().insertCell();
    cell.colSpan = 5;
    cell.textContent = "No QC decisions recorded.";
  }
  const failed = reviews.size - passed;
  el("reviewed-count").textContent = reviews.size + " / " + data.samples.length;
  el("ok-count").textContent = passed;
  el("ng-count").textContent = failed;
  el("download").disabled = reviews.size === 0;
  el("to-register").disabled = reviews.size === 0;
  if (previewLabels) {
    const counts = new Map();
    let rejected = 0;
    for (const item of data.samples) {
      if (item.truth !== "NG") continue;
      const kind = label(item.truthClasses[0]);
      counts.set(kind, (counts.get(kind) || 0) + 1);
      rejected++;
    }
    renderPareto(counts, rejected);
  } else renderPareto(defects, failed);
}

function showPareto(rows,total) {
  const svg=el("pareto-plot");
  svg.replaceChildren();
  if (!rows.length) return;
  function draw(tag,attrs,label) {
    const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    if(label!==undefined)node.textContent=label;
    svg.append(node);
  }
  const x0=42,x1=433,top=28,bottom=206,height=bottom-top,max=rows[0][1];
  const text=(x,y,label,anchor="middle",color="#253b35")=>draw("text",{x,y,"text-anchor":anchor,fill:color,"font-size":13},label);
  text(10,15,"NG count","start");text(478,15,"Cumulative","end");
  for(let i=0;i<=max;i++){
    const y=bottom-height*i/max;
    draw("line",{x1:x0,x2:x1,y1:y,y2:y,stroke:"#d7e1db"});text(x0-7,y+4,i,"end");
  }
  for(let i=0;i<=5;i++)text(x1+6,bottom-height*i/5+4,(i*20)+"%","start");
  const step=(x1-x0)/rows.length,points=[];
  let cumulative=0;
  rows.forEach(([name,count],i)=>{
    const x=x0+(i+.5)*step,y=bottom-height*count/max,w=Math.min(55,step*.5);
    draw("rect",{x:x-w/2,y,width:w,height:bottom-y,fill:"#4472c4"});
    text(x,bottom+22,name);
    cumulative+=count;points.push([x,bottom-height*cumulative/total,Math.round(100*cumulative/total)]);
  });
  draw("line",{x1:x0,x2:x1,y1:bottom-height*.8,y2:bottom-height*.8,stroke:"#67736c","stroke-dasharray":"5 4"});
  draw("polyline",{points:points.map(p=>p.slice(0,2).join(",")).join(" "),fill:"none",stroke:"#d87120","stroke-width":3});
  for(const [x,y,p] of points){draw("circle",{cx:x,cy:y,r:4,fill:"#d87120"});text(x,y-7,p+"%","middle","#8c4510");}
  el("pareto-excel").onclick = () => downloadPareto(rows);
}

// Keep the workbook templates off the initial inspection path. Retry only failed scripts.
const exportsLoaded = new Map();
function loadExportScript(src) {
  if (!exportsLoaded.has(src)) {
    exportsLoaded.set(src, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () => {
        exportsLoaded.delete(src);
        script.remove();
        reject(new Error("Export unavailable"));
      };
      document.head.append(script);
    }));
  }
  return exportsLoaded.get(src);
}
async function downloadPareto(rows) {
  const button = el("pareto-excel");
  const example = previewLabels;
  button.disabled = true;
  button.textContent = "Preparing Excel…";
  try {
    await Promise.all(["xlsx.js","pareto-workbook.js"].map(loadExportScript));
    const url = URL.createObjectURL(workbookBytes(rows.map(([name,n])=>[window.FVText(name),n])));
    const a = document.createElement("a");
    a.href = url;
    a.download = example ? "FabricVision-Example-Pareto.xlsx" : "FabricVision-QC-Pareto.xlsx";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
    button.textContent = "Download Pareto Excel (.xlsx)";
  } catch {
    button.textContent = "Excel unavailable · Retry";
  } finally {
    button.disabled = false;
  }
}

function renderPareto(defects, failed) {
  el("pareto-chart").hidden = failed === 0;
  el("pareto-empty").hidden = failed > 0;
  const table = el("pareto-rows");
  table.replaceChildren();
  const ordered = [...defects].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  showPareto(ordered, failed);
  let running = 0;
  for (const [name, count] of ordered) {
    running += count;
    const row = table.insertRow();
    row.insertCell().textContent = name;
    row.insertCell().textContent = count;
    const share = count / failed;
    const cumulative = running / failed;
    for (const [value, kind] of [[share, "share"], [cumulative, "cumulative"]]) {
      const cell = row.insertCell();
      cell.textContent = pct(value);
      const bar = document.createElement("div");
      bar.className = "pareto-bar " + kind;
      bar.style.setProperty("--value", pct(value));
      bar.setAttribute("aria-hidden", "true");
      cell.append(bar);
    }
  }
}

function reviewRows() {
  const rows = [["Sample", "Dataset image", "QC decision", "QC defect type", "Confidence threshold", "Model decision", "Dataset label", "Model vs QC"]];
  for (const item of data.samples) {
    const review = reviews.get(item.id);
    if (!review) continue;
    rows.push([sampleNames.get(item.id), item.sourceName, review.decision, review.defect, review.threshold,
      review.flagged ? "Flag for review" : "No defect flagged", item.truth, comparison(review)]);
  }
  return rows;
}
el("to-register").onclick = () => {
  try {
    sessionStorage.setItem("fv:inspection:preview", JSON.stringify(reviewRows()));
    location.assign("modules/database/index.html#from-inspection");
  } catch {
    el("transfer-error").hidden = false;
    el("transfer-error").textContent = "Session storage unavailable. Download the review CSV and import it in QC records.";
  }
};
function downloadReviews() {
  const rows = reviewRows();
  const escape = value => '"' + String(value).replaceAll('"', '""') + '"';
  const url = URL.createObjectURL(new Blob(
    ["\uFEFF" + window.FVRows(rows).map(row => row.map(escape).join(",")).join("\r\n")], {type: "text/csv;charset=utf-8"}
  ));
  const link = document.createElement("a");
  link.href = url;
  link.download = "fabricvision-review.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const shiftInputs = ["volume", "rate", "seconds", "budget"].map(el);

function renderCapacity() {
  const table = el("projections");
  const summary = el("budget-result");
  table.replaceChildren();
  if (shiftInputs.some(input => !input.value || !input.validity.valid)) {
    summary.textContent = "Enter valid shift values to see an estimate.";
    return;
  }
  const [volume, rate, seconds, budget] = shiftInputs.map(input => input.valueAsNumber);
  const defects = volume * rate / 100;
  const estimates = data.validation.map(({threshold, recall, falseReview}) => {
    const caught = defects * recall;
    const checks = caught + (volume - defects) * falseReview;
    return {threshold, checks, minutes: checks * seconds / 60, missed: defects - caught};
  });
  const best = estimates.filter(e => e.minutes <= budget)
    .sort((a, b) => a.missed - b.missed || a.minutes - b.minutes)[0];
  summary.textContent = best
    ? `Fewest estimated misses within ${budget} min: threshold ${best.threshold.toFixed(2)}. ` +
      `${number.format(best.minutes)} min of review, ${number.format(best.missed)} defective units may pass.`
    : "No tested threshold fits this time budget. Increase review time or reduce the shift volume.";
  for (const [index, estimate] of estimates.entries()) {
    const row = table.insertRow();
    if (estimate === best) row.className = "within-budget";
    const fields = [estimate.threshold.toFixed(2) + (index === 0 ? " baseline" : ""),
      number.format(estimate.checks), number.format(estimate.minutes), number.format(estimate.missed)];
    for (const field of fields) row.insertCell().textContent = field;
  }
}

for (const item of data.samples) {
  const button = document.createElement("button");
  button.className = "sample";
  button.type = "button";
  const thumbnail = document.createElement("img");
  thumbnail.src = item.thumbnail || item.image;
  if (item.thumbnail) {
    const prepare = () => {new Image().src = item.image};
    button.addEventListener("pointerenter",prepare,{once:true});
    button.addEventListener("focus",prepare,{once:true});
  }
  thumbnail.alt = "";
  const caption = document.createElement("span");
  caption.className = "sample-caption";
  const name = document.createElement("span");
  name.textContent = sampleNames.get(item.id);
  const state = document.createElement("span");
  state.className = "sample-state";
  state.textContent = "Pending";
  caption.append(name, state);
  button.append(thumbnail, caption);
  button.addEventListener("click", () => selectSample(item));
  inspectionButtons.set(item.id, {button, state});
  el("samples").append(button);
}
for (const name of ["Hole", "Stain", "Missing yarn", "Needle mark"]) {
  const option = document.createElement("option");
  option.value = name;
  option.textContent = name;
  defectType.append(option);
}
const baseline = data.baseline;
el("recall-value").textContent = pct(baseline.defect_flags / baseline.defective);
el("false-value").textContent = pct(baseline.clean_flags / baseline.clean);
el("miss-value").textContent = baseline.defective - baseline.defect_flags;
el("recall-count").textContent = baseline.defect_flags + " of " + baseline.defective;
el("false-count").textContent = baseline.clean_flags + " of " + baseline.clean;
el("bundle-link").onclick = event => {
  try {
    sessionStorage.setItem("fv.review.bundle", JSON.stringify({
      ...reviews.get(sample.id), sample: sampleNames.get(sample.id)
    }));
  } catch {
    event.preventDefault();
    el("review").textContent = "Storage unavailable. Open Track bundles and record the decision manually.";
  }
};
let previewLabels = false;
function setPreview(on) {
  previewLabels = on;
  el("preview-pareto").textContent = on ? "Back to my QC decisions" : "Preview Pareto · 9 labeled samples";
  el("preview-pareto").setAttribute("aria-pressed", String(on));
  el("example-note").hidden = !on;
}
el("preview-pareto").onclick = () => {
  setPreview(!previewLabels);
  renderShift();
};
el("reference").ontoggle = () => {
  el("ref-box").hidden = !sample.referenceBox || !el("reference").open;
};
el("ok").addEventListener("click", () => saveReview("OK"));
el("ng").addEventListener("click", () => saveReview("NG"));
defectType.addEventListener("change", () => showDefectError(false));
el("download").addEventListener("click", downloadReviews);
el("overlay").addEventListener("change", renderInspection);
for (const input of shiftInputs) input.addEventListener("input", renderCapacity);
thresholdInput.addEventListener("input", renderInspection);
selectSample(sample);
renderShift();
renderCapacity();
