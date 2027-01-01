"use strict";
const Bundles = (() => {
  const stages = ["Fabric QC","Cutting","Printing","Sewing","Final QC","Packing"];
  const order = "WO-2027-001";
  const size = 25;
  const deadline = 16*60;
  const qc = b => b.stage === 0 || b.stage === 4;
  const last = b => b.events.at(-1);
  const waiting = (b,time) => b.status === "Waiting" ? time-last(b).time : 0;
  const delayLimit = 30;
  const late = (b,time) => waiting(b,time)>=delayLimit;
  const id = n => "B"+String(n).padStart(3,"0");
  function start(n,time) {
    return {id:id(n),stage:0,status:"Processing",events:[{time,stage:0,action:"Received",note:"Lot L01"}]};
  }
  function allowed(b) {
    switch(b.status) {
      case "Waiting": return ["Receive"];
      case "Processing": return qc(b)?["Pass","Hold"]:["Finish"];
      case "Quality hold": return ["Rework"];
      case "Recheck": return ["Release","Fail again"];
      case "Ready": return ["Send"];
      default: return [];
    }
  }
  function step(b,time,action,note="") {
    if(!allowed(b).includes(action)||!Number.isInteger(time)||time<last(b).time) throw Error("Invalid transition");
    if(["Hold","Rework","Fail again"].includes(action)&&!note.trim()) throw Error("Select a reason");
    const event={time,stage:b.stage,action,note};
    if(action==="Hold") b.ncr="NCR-"+b.id+"-"+(1+b.events.filter(e=>e.action==="Hold").length);
    if(b.ncr) event.ncr=b.ncr;
    switch(action){
      case "Receive": b.status="Processing";break;
      case "Hold": case "Fail again": b.status="Quality hold";break;
      case "Rework": b.status="Recheck";break;
      case "Release": delete b.ncr; b.status="Ready";break;
      case "Pass": b.status="Ready";break;
      case "Finish": b.status=b.stage===5?"Completed":"Ready";break;
      case "Send": b.stage++; b.status="Waiting"; event.note=stages[b.stage];break;
    }
    b.events.push(event);
  }
  // Replay the same transitions for the example history and later operator actions.
  function example(){
    const time=630;
    const rows=Array.from({length:40},(_,i)=>{
      const n=i+1, target=[3,2,0,6,4,5,1,3,6,2][i%10];
      const wait=i%10===1||i%10===6;
      let t=time-(wait?(i%10===1?45:12):5+i)-Math.min(5,target)*22-(target===6?15:0);
      if(wait)t+=5; // The receiving step has not happened yet.
      const b=start(n,t);
      for(let j=0;j<Math.min(target,5);j++){
        step(b,t+=15,qc(b)?"Pass":"Finish");
        step(b,t+=2,"Send");
        t+=5;
        if(j+1<target||!wait)step(b,t,"Receive");
      }
      if(target===6)step(b,t+15,"Finish");
      return b;
    });
    return {time,rows};
  }
  function totals({rows,time}){
    const done=rows.filter(b=>b.status==="Completed");
    const first=rows.map(b=>b.events.find(e=>e.action==="Pass"||e.action==="Hold")).filter(Boolean);
    const elapsed=time-Math.min(...rows.map(b=>b.events[0].time));
    return {wip:(rows.length-done.length)*size, done:done.length*size,
      held:rows.filter(b=>b.ncr).length, delayed:rows.filter(b=>late(b,time)).length,
      yield:first.length?100*first.filter(e=>e.action==="Pass").length/first.length:null,
      rate:elapsed?done.length*size*60/elapsed:null,
      lead:done.length?done.reduce((s,b)=>s+last(b).time-b.events[0].time,0)/done.length:null,
      onTime:done.length?100*done.filter(b=>last(b).time<=deadline).length/done.length:null};
  }
  function transfers({rows,time}){
    const trips=[];
    for(const b of rows){
      // Waiting permits only Receive, so the next event closes this transfer.
      b.events.forEach((event,i)=>{
        if(event.action!=="Send")return;
        const received=b.events[i+1]?.time;
        const minutes=(received??time)-event.time;
        trips.push({id:b.id,from:event.stage,to:event.stage+1,sent:event.time,
          received,minutes,delayed:minutes>=delayLimit});
      });
    }
    return trips;
  }
  function queues(trips){
    return stages.slice(1).map((name,i)=>{
      const incoming=trips.filter(t=>t.to===i+1);
      const open=incoming.filter(t=>t.received==null).sort((a,b)=>a.sent-b.sent||a.id.localeCompare(b.id));
      const closed=incoming.filter(t=>t.received!=null);
      return {name,open,delayed:open.filter(t=>t.delayed).length,
        count:closed.length,lateReceipts:closed.filter(t=>t.delayed).length,
        mean:closed.length?closed.reduce((sum,t)=>sum+t.minutes,0)/closed.length:null};
    });
  }
  return {order,size,stages,allowed,step,example,totals,late,waiting,last,deadline,transfers,queues};
})();
if(typeof module!=="undefined") module.exports=Bundles;
