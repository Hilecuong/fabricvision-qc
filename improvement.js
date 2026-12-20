"use strict";

const get = id => document.getElementById(id);
const number = id => get(id).valueAsNumber;
const put = (id,value) => get(id).textContent = value;
const format = n => n.toLocaleString("en-US",{maximumFractionDigits:1});
const percent = n => n==null ? "N/A" : format(n*100)+"%";
const cash = n => Math.round(n).toLocaleString("en-US")+" VND";
const tasks = [
  ["Collect thread and trims",8,true],
  ["Prepare tools and guides",7,true],
  ["Stage the next bundle",5,true],
  ["Fit guides and adjust tension",8,false],
  ["Approve first piece",4,false]
];
const reasons = [["Machine fault",12],["Material wait",9],["Quality hold",5],["Other",2]];

get("lossInputs").innerHTML = reasons.map(([name,min],i)=>
  `<label>${name} (min)<input type="number" min="0" max="480" value="${min}" id="loss${i}"></label>`).join("");
get("tasks").innerHTML = tasks.map(([name,min,canMove],i)=>
  `<div><label>${name}<input type="number" id="minutes${i}" min="0" max="480" value="${min}"></label>
    <label class="tick"><input type="checkbox" id="move${i}" ${canMove?"":"disabled"}>${canMove?"Prepare offline":"On line only"}</label></div>`).join("");

const due = new Date();
due.setDate(due.getDate()+7);
get("date").defaultValue = [due.getFullYear(),String(due.getMonth()+1).padStart(2,"0"),String(due.getDate()).padStart(2,"0")].join("-");
const query = new URLSearchParams(location.search);
const shiftFields = ["good","failed","target"];
if (shiftFields.every(k=>/^\d+$/.test(query.get(k)) && +query.get(k)<=80000) && +query.get("target")>0) {
  for (const key of shiftFields) get(key).defaultValue = query.get(key);
  put("source","Counts and target from Production. Cycle, stops and costs are sample assumptions. Export before leaving.");
}
for (const input of document.querySelectorAll('input:not([type=checkbox]), #owner, #cause, #check')) input.required = true;

function calculateTrial() {
  const planned = 480-number("breaks");
  const good = number("good"), failed = number("failed"), target = number("target");
  const total = good+failed;
  const steps = tasks.map(([name,,allowed],i)=>[name,number("minutes"+i),allowed && get("move"+i).checked]);
  const sumMinutes = rows=>rows.reduce((sum,row)=>sum+row[1],0);
  const setup = sumMinutes(steps);
  const saved = sumMinutes(steps.filter(row=>row[2]));
  const stops = [["Changeover",setup],...reasons.map(([name],i)=>[name,number("loss"+i)])].sort((a,b)=>b[1]-a[1]);
  const lost = sumMinutes(stops), run = planned-lost;
  if (run<0 || (!run && total)) return {error:"Stop minutes exceed available time for this output. Check breaks, downtime and setup tasks."};
  const ideal = number("cycle");
  if (Math.round(ideal*10)*total>run*600)
    return {error:"Performance exceeds 100%. Check ideal cycle, counts and stop minutes."};
  const availability = run/planned;
  const performance = run ? ideal*total/(run*60) : null;
  const quality = total ? good/total : null;
  const oee = ideal*good/(planned*60);
  const trialOee = run ? oee*(run+saved)/run : null;
  const output = run ? Math.floor(good*(run+saved)/run) : null;
  const hours = saved*number("shifts")/60;
  const benefit = hours*number("cost")*number("share")/100;
  const support = hours*number("support");
  const net = benefit-support;
  const investment = number("investment");
  const roi = investment && saved ? (12*net-investment)/investment : null;
  const payback = investment && net>0 ? format(investment/net)+" months" : "N/A";
  return {planned,good,failed,target,total,steps,setup,saved,stops,lost,run,ideal,
    availability,performance,quality,oee,trialOee,output,hours,benefit,support,net,investment,roi,payback};
}

function bar(name,ratio,label) {
  return `<div class="meter"><span>${name}</span><div><i style="width:${100*(ratio||0)}%"></i></div><b>${label}</b></div>`;
}
function reportLines(s) {
  const moved = s.steps.filter(row=>row[2] && row[1]).map(row=>row[0]);
  const text = id=>get(id).value.trim();
  return [
    ["Current condition",s.good+" good pieces against a target of "+s.target+". Recorded OEE "+percent(s.oee)+". Stops total "+s.lost+" min."],
    ["Trial objective","Cut setup from "+s.setup+" to "+(s.setup-s.saved)+" min while maintaining first-pass quality ("+percent(s.quality)+")."],
    ["Cause to verify",text("cause")],
    ["Action",moved.length ? "Prepare before the stop. "+moved.join(", ")+".":"Baseline only. Select preparation tasks in SMED."],
    ["Expected impact",(s.output==null?"Output unavailable":s.output+" good pieces per shift")+". Net monthly savings "+cash(s.net)+". First-year ROI "+percent(s.roi)+"."],
    ["Verification",text("check")],
    ["Observed results",text("evidence")||"No trial results recorded."],
    ["Responsibility",text("owner")+" · Review "+text("date")+" · "+text("stage")]
  ];
}
function render() {
  const invalid = get("scenario").querySelector(":invalid");
  const s = invalid ? {error:"Complete the highlighted field within its allowed range."} : calculateTrial();
  const missing = ["owner","cause","check"].some(key=>!get(key).value.trim()) ||
    (get("stage").value==="Reviewed" && !get("evidence").value.trim());
  const message = s.error || (missing ? "Enter the owner, cause and verification plan. A reviewed trial also needs observed results." : "");
  put("warning",message);
  get("export").disabled = get("print").disabled = !!message;
  get("base").setAttribute("aria-pressed",String(tasks.every((_,i)=>!get("move"+i).checked)));
  get("trial").setAttribute("aria-pressed",String(tasks.every((task,i)=>get("move"+i).checked===task[2])));
  get("sheet").replaceChildren();
  if (s.error) {
    for(const id of ["output","goal","oeeNow","run","saved","forecast","gap","compare","decision","factors","rank","priority","setupNote","money","economics"])
      put(id,"—");
    return;
  }
  put("output",format(s.good));
  put("goal","Target "+format(s.target)+" · "+percent(s.good/s.target));
  put("oeeNow",percent(s.oee));
  put("run",s.run+" / "+s.planned+" min running");
  put("saved",s.saved+" min");
  put("forecast",s.output==null?"N/A":format(s.output));
  put("gap",s.output==null?"No run time":s.output>=s.target?"Target met in trial":format(s.target-s.output)+" short of target");
  get("compare").innerHTML = bar("Recorded OEE",s.oee,percent(s.oee))+bar("Trial OEE",s.trialOee,percent(s.trialOee));
  put("decision",!s.saved ? "Try offline preparation to compare output and costs." :
    s.output==null ? "No running time to estimate production speed." :
    "Estimated gain of "+(s.output-s.good)+" good pieces per shift. "+(s.net>0?"Check support availability and confirm actual costs.":"No net cash savings under these assumptions."));
  get("factors").innerHTML = [["Availability",s.availability],["Performance",s.performance],["Quality",s.quality]]
    .map(([n,r])=>bar(n,r,percent(r))).join("");
  get("rank").innerHTML = s.stops.map(([name,min])=>bar(name,s.lost?min/s.lost:0,min+" min")).join("");
  put("priority",s.lost ? s.stops[0][0]+" accounts for "+percent(s.stops[0][1]/s.lost)+" of "+s.lost+" stopped minutes. Trial stops total "+(s.lost-s.saved)+" min." : "No recorded stops.");
  put("setupNote","Changeover: "+s.setup+" → "+(s.setup-s.saved)+" min. "+s.saved+" minutes of work move to a support operator.");
  get("money").innerHTML = [["Avoided / month",cash(s.benefit)],["Support / month",cash(s.support)],["Net / month",cash(s.net)],["First-year ROI",percent(s.roi)],["Payback",s.payback]]
    .map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join("");
  put("economics", !s.saved ? "Select a task in SMED to estimate the return on this investment." :
    format(s.hours)+" support hours per month. "+(!s.investment ? "With no initial investment, ROI and payback are undefined." : s.net<=0?"The trial does not recover its initial cost.":"Validate the estimated savings against payroll and downtime records."));
  if (missing) return;
  const title = document.createElement("h2");
  title.textContent = "FabricVision · Style change trial / Line 01 (simulation)";
  get("sheet").append(title);
  const comparison = document.createElement("div");
  comparison.className = "a3Summary";
  comparison.innerHTML = get("compare").innerHTML +
    bar("Recorded output",Math.min(s.good/s.target,1),format(s.good)) +
    bar("Trial output",Math.min(s.output/s.target,1),s.output==null?"N/A":format(s.output)) +
    `<p>Output bars show progress toward ${format(s.target)} good pieces. Trial assumes unchanged speed and yield.</p>
    <p>Cost basis: ${number("shifts")} shifts/month · ${number("share")}% avoidable at ${cash(number("cost"))}/h · support ${cash(number("support"))}/h · investment ${cash(s.investment)}.</p>`;
  get("sheet").append(comparison);
  for (const [label,value] of reportLines(s)) {
    const block = document.createElement("article");
    const heading = document.createElement("h3");
    heading.textContent = label;
    const p = document.createElement("p");
    p.textContent = value;
    block.append(heading,p);
    get("sheet").append(block);
  }
}

function exportTrial() {
  const s = calculateTrial();
  const sheets = {
    Management:[["Line 01 simulation","Recorded","Projected"],["Good pieces",s.good,s.output??"N/A"],["Target",s.target,s.target],
      ["OEE (%)",100*s.oee,s.trialOee==null?"N/A":100*s.trialOee],["Stopped minutes",s.lost,s.lost-s.saved]],
    OEE:[["Metric","Value"],["Shift minutes",480],["Breaks",number("breaks")],["Run minutes",s.run],["Ideal cycle (s)",s.ideal],
      ["Good",s.good],["Failed",s.failed],["Availability (%)",100*s.availability],
      ["Performance (%)",s.performance==null?"N/A":100*s.performance],["Quality (%)",s.quality==null?"N/A":100*s.quality]],
    Downtime:[["Reason","Minutes","Share (%)","Trial minutes"],...s.stops.map(([name,min])=>[name,min,s.lost?100*min/s.lost:"N/A",name==="Changeover"?min-s.saved:min])],
    SMED:[["Task","Minutes","Trial timing"],...s.steps.map(([name,min,move])=>[name,min,move?"Offline":"On line"])],
    ROI:[["Assumption / estimate","Value"],["Shifts / month",number("shifts")],["Avoidable (%)",number("share")],["Line cost VND/h",number("cost")],
      ["Support VND/h",number("support")],["Support hours / month",s.hours],["Investment VND",s.investment],["Monthly avoided VND",s.benefit],
      ["Monthly support VND",s.support],["Monthly net VND",s.net],["Year 1 ROI (%)",s.roi==null?"N/A":s.roi*100],["Payback",s.payback]],
    A3:[["Kaizen trial","Simulation"],...reportLines(s)]
  };
  const a=document.createElement("a");
  a.href=URL.createObjectURL(snapshot(sheets));
  a.download="FabricVision-Kaizen.xlsx";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
get("scenario").oninput=render;
get("scenario").onsubmit=e=>e.preventDefault();
for (const id of ["base","trial"]) get(id).onclick=()=>{
  tasks.forEach((task,i)=>get("move"+i).checked=id==="trial" && task[2]);
  render();
};
get("reset").onclick=()=>{get("scenario").reset();render();};
get("export").onclick=exportTrial;
get("print").onclick=()=>window.print();
render();
