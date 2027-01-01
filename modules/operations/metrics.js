"use strict";
function summarize(cards,asOf){
 const alerts=[],counts=new Map();
 let wip=0,idle=0,ng=0,first=0,passed=0;
 for(const c of cards){
  const open=c.state!=="done";
  const late=open && Date.parse(asOf)-Date.parse(c.changed)>1800000;
  if(open)wip++;
  if(late)idle++;
  if(late||c.state==="held")alerts.push({card:c,late});
  const seen=new Set();
  for(const e of c.events){
   if(!["pass","hold"].includes(e.action))continue;
   if(!seen.has(e.station)){
    seen.add(e.station);first++;
    if(e.action==="pass")passed++;
   }
   if(e.action==="hold"){
    ng++;
    counts.set(e.reason,(counts.get(e.reason)||0)+1);
   }
  }
 }
 let total=0;
 const pareto=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
  .map(([name,n])=>[name,n,((total+=n)*100/ng).toFixed(1)+"%"]);
 return {wip,idle,ng,first,passed,fpy:first?(100*passed/first).toFixed(1)+"%":"—",alerts,pareto};
}
if(typeof module!=="undefined")module.exports=summarize;
