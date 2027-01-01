"use strict";
const el = id => document.getElementById(id);
const write = (id,text) => el(id).textContent = text;
const percent = n => (100*n).toFixed(2)+"%";
const groups = ["People","Machine","Method","Material","Measurement","Environment"];
const checks = [
  "Is training consistent? Compare sign-offs and observe two operators on the same task.",
  "Has a setting drifted? Compare setup logs with a controlled trial after adjustment.",
  "Was a step skipped? Compare the actual sequence with the work instruction.",
  "Did the input change? Compare retained swatches across rolls under the same light.",
  "Do inspectors agree? Repeat a blind inspection of the same marked pieces.",
  "Could lighting vary? Measure illumination across the inspection table."
];
const ratings = {s:"Severity",o:"Occurrence",d:"Detection difficulty",afterO:"Planned O",afterD:"Planned D"};
const costs = {repair:"Units repaired",scrap:"Units scrapped",minutes:"Minutes / repair",hourly:"USD / hour",loss:"USD / scrap unit"};
const fields = {hold:"Containment",action:"Corrective action",owner:"Owner role",due:"Due date",criterion:"Acceptance criterion",result:"Follow-up evidence"};
function risk(name,s,o,d,group,why,action) {
  return {name,s,o,d,afterO:o,afterD:d,group,whys:[why,"","","",""],evidence:"",
    hold:"Hold L08 for review",action,owner:"QC supervisor",due:"",criterion:"",result:"",
    confirmed:false,verified:false};
}
function initial() {
  return {money:{repair:18,scrap:6,minutes:5,hourly:6,loss:4},items:[
    risk("Missed hole",8,5,4,4,"Low contrast may hide a small hole.","Standardize lighting and repeat blind checks"),
    risk("Oil transfer",6,6,5,1,"A seal may be leaking.","Inspect seals and check the next run"),
    risk("Open seam",9,2,2,2,"The setup check may be incomplete.","Add a first-piece seam check")
  ]};
}
let state = initial(), selected = 0;
const historyStack = [];
const current = () => state.items[selected];
function commit(change) {
  historyStack.push(structuredClone({state,selected,lot:el("lot").value}));
  if (historyStack.length > 100) historyStack.shift();
  change();
  render();
}
function draw() {
  const svg = el("chart");
  const values = lots.map(pair => limits(...pair));
  const x = i => 29+i*49, y = p => 150-1500*p;
  function add(tag,attrs) {
    const node = document.createElementNS(svg.namespaceURI,tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    svg.append(node);
    return node;
  }
  for (const key of ["high","low","average","rate"]) {
    const points = values.map((v,i)=>[x(i),y(key==="average"?center([[10000,300]]):v[key])].join(","));
    add("polyline",{points:points.join(" "),stroke:key==="rate"?"#145d4b":key==="average"?"#225c98":"#b76726",
      "stroke-width":2,fill:"none","stroke-dasharray":["low","high"].includes(key)?"7 5":"none"});
  }
  values.forEach((v,i)=>{
    const name = "L"+String(i+1).padStart(2,"0");
    el("lot").add(new Option(name+" · "+lots[i][1]+" / "+lots[i][0]+" NG",i));
    add("circle",{cx:x(i),cy:y(v.rate),r:v.signal?8:5,fill:v.signal?"#ac4813":"#145d4b"});
    add("text",{x:x(i),y:176,"text-anchor":"middle","font-size":19}).textContent=name;
    if(v.signal) add("text",{x:x(i),y:y(v.rate)-12,"text-anchor":"middle","font-size":19}).textContent=percent(v.rate);
  });
  el("lot").onchange = () => {
    const v = values[el("lot").value];
    write("rate",percent(v.rate));
    write("reading",(v.signal?"Investigate":"Within limits")+" · LCL "+percent(v.low)+" / UCL "+percent(v.high));
  };
  el("lot").value="7";
  el("lot").onchange();
}
function buttons(id,names,choose) {
  names.forEach((name,i)=>{
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => choose(i);
    el(id).append(button);
  });
}
function invalidate(r,cause) {
  r.verified = false;
  if(cause) r.confirmed = false;
}
function build(container,labels,numeric=false) {
  for (const [id,title] of Object.entries(labels)) {
    const label = document.createElement("label");
    label.textContent = title;
    const input = document.createElement("input");
    input.id = id;
    if (numeric) {
      input.type = "number";
      input.min = container==="ratings"?1:0;
      input.max = container==="ratings"?10:1000000;
      input.step = ["minutes","hourly","loss"].includes(id)?"any":1;
    } else {
      input.type = id==="due"?"date":"text";
      input.maxLength = 150;
    }
    label.append(input);
    el(container).append(label);
  }
}
function save(event) {
  const input = event.target, key = input.id;
  if (!input.matches("input,textarea")) return;
  const numeric = input.type==="number";
  const value = numeric?input.valueAsNumber:input.value;
  try {
    if (!input.validity.valid) throw Error("Check the range and units for this field.");
    if (key in costs) cost({...state.money,[key]:value});
    if (key in ratings) priority({...current(),[key]:value});
  } catch(error) {
    render();
    write("notice",error.message+" Previous value restored.");
    return;
  }
  commit(()=>{
    const r=current();
    if (key in costs) state.money[key]=value;
    else {
      if (key.startsWith("why")) r.whys[Number(key.slice(3))]=value;
      else r[key]=value;
      invalidate(r,key.startsWith("why") || key==="evidence");
    }
  });
}
function render() {
  const r=current(), score=priority(r);
  write("notice","");
  el("undo").disabled=!historyStack.length;
  state.items.forEach((item,i)=>{
    const btn=el("risks").children[i], p=priority(item);
    btn.setAttribute("aria-pressed",i===selected);
    btn.querySelector("span").textContent="RPN "+p.before+" → "+p.after+(p.severe?" · High severity":"");
  });
  for(const key of [...Object.keys(fields),...Object.keys(ratings),"evidence"]) window.FVExample(el(key),r[key]);
  for(const key in costs) el(key).value=state.money[key];
  r.whys.forEach((why,i)=>window.FVExample(el("why"+i),why));
  write("rpn","Current RPN "+score.before+" → Projected "+score.after);
  write("warning",score.severe?"High severity (S ≥ 8). Escalate even when RPN is low.":"");
  write("subject",r.name+" · Explore possible causes");
  Array.from(el("fish").children).forEach((b,i)=>b.setAttribute("aria-pressed",i===r.group));
  write("clue",checks[r.group]);
  write("cause",r.confirmed?"Cause confirmed by reviewer":"Hypothesis only");
  write("status",r.verified?"Verified by reviewer":"Pending verification");
  el("confirm").disabled=r.confirmed;
  el("verify").disabled=r.verified;
  const c=cost(state.money);
  write("total","Labor $"+c.labor.toFixed(2)+" · Scrap $"+c.waste.toFixed(2)+" · Total $"+c.total.toFixed(2)+" · "+c.pending+" unassigned");
}
function report() {
  if (document.activeElement.matches("input,textarea")) document.activeElement.blur();
  const r=current();
  const heading=document.createElement("h1"), body=document.createElement("div");
  heading.textContent="L08 / "+r.name+" · Simulated A3 review";
  el("report").replaceChildren(heading,body);
  function line(title,text) {
    const p=document.createElement("p"), b=document.createElement("strong");
    b.textContent=title;
    p.append(b,document.createElement("br"),text || "Not recorded");
    body.append(p);
  }
  line("Signal","24 / 300 NG · 8.00% · UCL "+percent(limits(...lots[7]).high)+" · Prior 300 / 10,000");
  line("Scenario scores",Array.from(el("risks").children,b=>b.firstChild.textContent+" · "+b.lastChild.textContent).join("\n"));
  line("S × O × D · current → planned",[r.s,r.o,r.d].join(" × ")+" → "+[r.s,r.afterO,r.afterD].join(" × "));
  line(groups[r.group]+" · "+el("cause").textContent,r.whys.filter(Boolean).join("\n"));
  line("Cause evidence",r.evidence);
  for(const [key,label] of Object.entries(fields)) line(label,r[key]);
  line("Disposition",el("status").textContent);
  line("Lot cost · estimate",el("total").textContent);
}
draw();
buttons("risks",state.items.map(r=>r.name),i=>{selected=i;render()});
for(const b of el("risks").children) b.append(document.createElement("span"));
buttons("fish",groups,i=>{
  if(current().group!==i) commit(()=>{current().group=i;invalidate(current(),true)});
});
build("ratings",ratings,true);
build("why",Object.fromEntries(current().whys.map((_,i)=>["why"+i,"Why "+(i+1)])));
build("actions",fields);
build("costs",costs,true);
document.addEventListener("change",save);
el("try").onclick=()=>{if(current().afterD!==2) commit(()=>{current().afterD=2;invalidate(current(),false)})};
el("undo").onclick=()=>{
  if(!historyStack.length) return;
  const prior=historyStack.pop();
  ({state,selected}=prior);
  el("lot").value=prior.lot;
  el("lot").onchange();
  render();
};
el("reset").onclick=()=>commit(()=>{
  state=initial();
  selected=0;
  el("lot").value="7";
  el("lot").onchange();
});
el("confirm").onclick=()=>{
  if(!canConfirm(current())) return write("notice","Enter at least one Why and supporting evidence.");
  commit(()=>current().confirmed=true);
};
el("verify").onclick=()=>{
  if(!canVerify(current())) return write("notice","Confirm the cause and complete all action fields, including follow-up evidence.");
  commit(()=>current().verified=true);
};
window.onbeforeprint=report;
el("print").onclick=()=>{report();window.print()};
render();
