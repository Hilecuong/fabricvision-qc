"use strict";
const $=id=>document.getElementById(id);
const fmt=v=>typeof v==="number"?String(+v.toFixed(2)):v??"—";
const clock=t=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t%60)].map(v=>String(v).padStart(2,"0")).join(":");
const fields={shift:"Shift (min)",breaks:"Breaks (min)",demand:"Demand (pcs)",supply:"Supply (pcs)",buffer:"Queue limit",outage:"Collar stop (min)",limit:"Transfer cap (s)"};
const checks={absent:"B absent",cover:"Assign F + A relief",skilled:"Shoulder trained for prep",tools:"Prep jig at Shoulder"};
const input=(key,label)=>`<label>${label}<input required type="number" step="1" id="cfg-${key}"></label>`;
$("fields").innerHTML=Object.entries(fields).map(([k,v])=>input(k,v)).join("");
$("cycles").innerHTML=Twin.names.map((v,i)=>input(i,v)).join("");
$("checks").innerHTML=Object.entries(checks).map(([k,v])=>`<label><input type="checkbox" id="cfg-${k}"> ${v}</label>`).join("");
$("scenario").innerHTML=Object.keys(Twin.scenarios).map(v=>`<option>${v}</option>`).join("")+"<option disabled>Custom</option>";
$("legend").innerHTML=["Running","Idle","Blocked","Starved","Breakdown","Absent"].map(v=>`<span class="${v}">● ${v}</span>`).join("")+" ◆ Bottleneck";
const machine=`<svg viewBox="0 0 104 58" aria-hidden="true" fill="currentColor">
<circle cx="13" cy="13" r="8"/><path d="M2 45V32Q3 24 13 24L28 36H40V41H24L18 36V45Z"/>
<rect x="31" y="45" width="70" height="5" rx="2"/><path d="M44 29V12H89V44H73V23H56V29Z"/>
<path stroke="currentColor" stroke-width="2" d="M49 28V42M61 4V12M96 17V29M36 50V57M94 50V57"/>
<rect x="57" y="3" width="8" height="6"/><circle fill="white" cx="81" cy="19" r="4"/>
<path fill="#b98b48" d="M33 42H68L60 48H26Z"/></svg>`;
let trial,config,frame,last,carry,preview,priorIds;
function stop(){
  cancelAnimationFrame(frame);
  frame=0;
}
function reset(c,balanced=false){
  stop();
  config=c;
  trial=new Twin.Trial(c,balanced);
  trial.uninterrupted=c.outage ? new Twin.Trial({...c,outage:0}):null;
  preview=balanced;
  priorIds=[];
  $("settings").hidden=true;
  render();
}
function tick(now){
  carry+=Math.max(0,now-last)*Number($("speed").value)/1000;
  last=now;
  // Advance in quarter seconds so the 80% relief pace stays exact.
  const dt=Math.floor(carry*4)/4;
  if(dt && (now-lastPaint>=85 || trial.current.time+dt>=trial.current.end)){
    lastPaint=now;
    carry-=dt;
    trial.advance(trial.current.time+dt);
    if(trial.current.finished) stop();
    render();
  }
  if(frame) frame=requestAnimationFrame(tick);
}
let lastPaint=0;
$("play").onclick=()=>{
  if(frame) stop();
  else if(!trial.current.finished){
    last=performance.now();
    carry=0;
    frame=requestAnimationFrame(tick);
  }
  render();
};
$("step").onclick=()=>{stop();trial.advance(trial.current.next());render()};
$("finish").onclick=()=>{stop();trial.advance();render()};
$("reset").onclick=()=>reset(config,config.balanced);
$("scenario").onchange=e=>reset({...Twin.defaults(),...Twin.scenarios[e.target.value]},!!Twin.scenarios[e.target.value].balanced);
$("edit").onclick=()=>{
  stop();render();
  $("error").textContent="";
  for(const k in fields) $("cfg-"+k).value=config[k];
  for(const k in checks) $("cfg-"+k).checked=config[k];
  config.cycles.forEach((v,i)=>$("cfg-"+i).value=v);
  $("settings").hidden=false;
  $("cfg-shift").focus();
};
$("cancel").onclick=()=>$("settings").hidden=true;
$("settings").onsubmit=e=>{
  e.preventDefault();
  const c=Twin.defaults();
  for(const k in fields) c[k]=Number($("cfg-"+k).value);
  for(const k in checks) c[k]=$("cfg-"+k).checked;
  c.cycles=Twin.names.map((_,i)=>Number($("cfg-"+i).value));
  try{Twin.plan(c)}catch(err){$("error").textContent=err.message;return}
  $("scenario").value="Custom";
  reset(c);
};
$("optimize").onclick=()=>{stop();preview=true;render()};
$("apply").onclick=()=>{stop();trial.apply(true);render()};
$("undo").onclick=()=>{stop();trial.apply(false);render()};

function plot(key) {
  const l=trial.current;
  const max=Math.max(1,...trial.lines.map(line=>line.series.reduce((a,row)=>Math.max(a,row[key]),0)));
  const scale=460/(l.time||1);
  const paths=trial.lines.map((line,i)=>{
    let d="M40 135",prev=-1;
    for(const row of line.series){
      if(row[key]===prev)continue;
      d+=`H${(40+row[0]*scale).toFixed(1)}V${(135-117*row[key]/max).toFixed(1)}`;
      prev=row[key];
    }
    return `<path d="${d}H500" stroke="${i?"#ac481c":"#19614e"}" fill="none" stroke-width="2" ${i?'stroke-dasharray="5 4"':""}/>`;
  });
  return `<svg viewBox="0 0 520 163" class="chart" role="img" aria-label="Original and proposed trend, scale 0 to ${max}"><path d="M40 18V135H500" stroke="#aabdb5" fill="none"/><g font-size="13"><text x="1" y="21">${max}</text><text x="25" y="149">0</text><text x="504" y="156" text-anchor="end">${fmt(l.time/60)} min</text></g>${paths.join("")}</svg>`;
}
function yamazumi(l){
  const p=l.plan, max=Math.max(...p.times,p.takt||0);
  $("bars").innerHTML=`<div class="plot">${p.times.map((v,i)=>`<div class="bar ${p.takt && v>p.takt?"over":""}" style="height:${v*100/max}%">
    <b>${p.cycle===v?"◆":""}${fmt(v)}</b><i style="height:${i?0:p.move*100/v}%"></i><span>${Twin.names[i]}</span></div>`).join("")}
    ${p.takt?`<div class="takt" style="bottom:${100*p.takt/max}%"></div>`:""}</div>
    Takt ${fmt(p.takt)} s · ${p.move} s moved`;
}
function render(){
  const l=trial.current,m=l.metrics(),p=l.plan, [a,b]=trial.lines;
  $("play").textContent=frame?"Pause":l.time?"Resume":"Start simulation";
  for (const id of ["play","step","finish"]) $(id).disabled=l.finished;
  $("clock").textContent=clock(l.time)+" / "+clock(l.end)+(l.finished?" · Shift closed":"");
  $("title").textContent=trial.index?"Balanced line":"Original line";
  $("kpis").innerHTML=[
    ["Completed",m.output,"Finished pieces"],["Throughput",fmt(m.throughput),"Completed pieces per elapsed hour"],
    ["Capacity",fmt(p.capacity),"Theoretical pieces per hour"],["WIP",l.wip,"Waiting, processing or blocked"],
    ["Target",m.target===null?"—":fmt(m.target)+"%","Output divided by demand"]
  ].map(([k,v,h])=>`<div title="${h}">${k}${["Capacity","Throughput"].includes(k)?" / h":""}<b>${v}</b></div>`).join("");
  $("input").textContent=`Raw material · ${l.products.length} of ${config.supply} released`;
  $("goods").textContent=`Finished goods · ${m.output} / ${config.demand} target`;
  l.stations.forEach((s,i)=>{
    const id=s.item?.id;
    const changed=id && id!==priorIds[i];
    priorIds[i]=id;
    const card=$("line").children[i] || $("line").appendChild(document.createElement("div"));
    card.className=`station ${s.state} ${s.cycle===p.cycle||!s.operator?"hot":""}`;
    card.innerHTML=`
      <strong>${s.name}</strong><small>${fmt(s.cycle)} s · ${s.operator?"Operator "+s.operator:"Unstaffed"}</small>${machine}
      <em>${l.finished?"Closed":s.state} ${id?"· #"+id:""}</em>
      <i><b style="width:${id?100*(1-s.left/s.cycle):0}%"></b></i>
      <small>${i?`Queue ${s.queue.length} / ${s.capacity}`:"Source feed"} · ${s.completed} sewn</small>`;
    if(changed && frame && !matchMedia("(prefers-reduced-motion: reduce)").matches){
      const mobile=innerWidth<=720;
      const distance=mobile?card.offsetHeight:card.offsetWidth;
      const origin=i?distance:30;
      const badge=document.createElement("span");
      badge.className="piece";
      badge.textContent="#"+id;
      document.body.appendChild(badge);
      const rect=card.getBoundingClientRect();
      badge.style.left=rect.left+scrollX+rect.width/2-18+"px";
      badge.style.top=rect.top+scrollY+rect.height/2+"px";
      badge.animate([{transform:mobile?`translateY(-${origin}px)`:`translateX(-${origin}px)`},
        {transform:"translate(0)",opacity:0}],{duration:290}).onfinish=()=>badge.remove();
    }
  });
  const gap=config.demand-m.output;
  const control=trial.uninterrupted?.lines[trial.index].advance(l.time);
  $("note").textContent=`Constraint · ${Report.bottleneck(l)}. `+(!p.cycle?"Line cannot finish pieces without Collar coverage. ":
    p.takt && p.takt<p.cycle?"Required pace exceeds nominal capacity. ":"")+
    (l.finished?(gap===0?"Target met exactly.":`Shift closed with ${Math.abs(gap)} pieces ${gap>0?"below":"above"} target.`):
    config.outage?`Collar stop scheduled from ${clock(l.down)} to ${clock(l.up)}.`:"Watch the queues or run the full shift to see how many pieces ship.");
  const move=b.plan.move;
  if(control) $("note").textContent+=` Lost output vs no stop: ${control.output-l.output} pieces.`;
  const before=a.metrics(),after=b.metrics();
  $("delta").innerHTML=[["Output · pcs",a.output,b.output],["Mean WIP · pcs",before.average,after.average],
    ["Waiting · s",before.waiting,after.waiting],["Balance · %",a.plan.efficiency,b.plan.efficiency]]
    .map(([label,x,y])=>`<div>${label}<b>${fmt(x)} → ${fmt(y)}</b></div>`).join("");
  $("reason").textContent=move?`Move ${move} s of preparation from Collar to Shoulder. The longest cycle falls from ${fmt(a.plan.cycle)} to ${fmt(b.plan.cycle)} s with the same labor content. Capacity rises from ${fmt(a.plan.capacity)} to ${fmt(b.plan.capacity)} pcs/h.`:
    "Keep the original assignment. No permitted prep move shortens the cycle. Check staffing, skill, jig and transfer cap.";
  $("suggestion").hidden=!preview;
  $("apply").disabled=!move||!!trial.index;
  $("undo").disabled=!trial.index;
  $("compare").innerHTML="<table>"+Report.comparison(trial).map((r,i)=>`<tr>${r.map((v,j)=>i&&j?`<td>${fmt(v)}</td>`:`<th>${v}</th>`).join("")}</tr>`).join("")+"</table>";
  yamazumi(l);
  $("outputChart").innerHTML=plot(1);
  $("wipChart").innerHTML=plot(2);
  $("util").innerHTML=m.utilization.map((v,i)=>`<div class="meter">${Twin.names[i]}<div class="track"><b style="width:${v||0}%"></b></div>${v===null?"—":fmt(v)+"%"}</div>`).join("");
  $("assumptions").textContent=Object.entries(fields).map(([k,v])=>v+" "+config[k]).join(" · ")+". Standard seconds "+config.cycles.join(", ")+". "+Object.entries(checks).map(([k,v])=>v+" "+(config[k]?"yes":"no")).join(" · ");
}
for(const [id,key] of Object.entries({summary:"Shift",stations:"Stations",report:"Comparison",excel:"Workbook"})){
  $(id).onclick=()=>{
    stop();render();
    const data=Report.tables(trial), excel=id==="excel";
    const blob=excel?snapshot(data):new Blob([Report.csv(window.FVRows(data[key]))],{type:"text/csv;charset=utf-8"});
    const link=document.createElement("a");
    link.href=URL.createObjectURL(blob);
    link.download="FabricVision-"+key+(excel?".xlsx":".csv");
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  };
}
window.addEventListener("beforeprint",()=>{
  stop();render();
  const details=document.querySelector("details");
  details.dataset.previous=String(details.open);
  details.open=true;
});
window.addEventListener("afterprint",()=>{
  const details=document.querySelector("details");
  details.open=details.dataset.previous==="true";
});
$("print").onclick=()=>window.print();
reset(Twin.defaults());
