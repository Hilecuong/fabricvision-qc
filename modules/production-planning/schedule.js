"use strict";

const Planning = (() => {
  const day = 1440, horizon = 30;
  const policies = {input:"Input order", due:"Due date first", group:"Group by style"};
  const styles = ["Tee","Polo"];
  const pad = v => String(v).padStart(2,"0");
  const clock = t => `${pad(Math.floor(t/60)%24)}:${pad(t%60)}`;
  const stamp = t => `D${1+Math.floor(t/day)} ${clock(t)}`;
  const compareId = (a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  const byDue = (a,b) => a.due-b.due || a.ready-b.ready || compareId(a,b);
  function example() {
    return {
      start:480, lunch:720, resume:780, end:1020, cap:60, wage:45000,
      setup:{Tee:20,Polo:30},
      lines:["A","B"].map((id,i)=>({id,style:styles[i],rate:60,fpy:95,staff:5})),
      orders:[
        {id:"PO-101",style:"Polo",qty:285,ready:480,due:1065,eligible:"A"},
        {id:"PO-102",style:"Tee",qty:228,ready:480,due:1020,eligible:"B"},
        {id:"PO-103",style:"Tee",qty:171,ready:480,due:675,eligible:"A"},
        {id:"PO-104",style:"Polo",qty:152,ready:480,due:660,eligible:"B"}
      ]
    };
  }
  function validate(c) {
    function integer(v,min,max,label) {
      if (!Number.isInteger(v) || v<min || v>max) throw Error(`${label} must be a whole number from ${min} to ${max}.`);
    }
    for (const t of [c.start,c.lunch,c.resume,c.end]) integer(t,0,1439,"Clock time");
    if (!(c.start<c.lunch && c.lunch<=c.resume && c.resume<c.end))
      throw Error("Use a day shift with the break inside the shift. Equal break times skip lunch.");
    integer(c.cap,0,Math.min(240,day-c.end),"OT limit");
    integer(c.wage,0,10000000,"Hourly OT pay");
    for (const key of styles) integer(c.setup[key],0,600,"Setup");
    if (c.lines.length!==2 || c.lines[0].id!=="A" || c.lines[1].id!=="B") throw Error("Expected lines A and B.");
    for (const l of c.lines) {
      if (!styles.includes(l.style)) throw Error("Unknown initial style.");
      integer(l.rate,1,10000,"Hourly rate");
      integer(l.staff,1,200,"Crew size");
      integer(l.fpy,1,100,"First-pass yield");
    }
    const ids=new Set();
    integer(c.orders.length,0,50,"Order count");
    for (const o of c.orders) {
      if (!/^[A-Z0-9][A-Z0-9_-]{0,19}$/.test(o.id)) throw Error("Use 1–20 letters, numbers, underscores or hyphens. Start with a letter or number.");
      if (ids.has(o.id)) throw Error(`Duplicate order ${o.id}.`);
      ids.add(o.id);
      integer(o.qty,1,10000000,"Good pieces");
      integer(o.ready,0,day*horizon-1,"Release");
      integer(o.due,0,day*horizon-1,"Deadline");
      if (o.due<o.ready) throw Error(`${o.id} is due before material is available.`);
      if (!styles.includes(o.style) || !["A","B","AB",""].includes(o.eligible)) throw Error("Invalid style or routing.");
    }
  }

  // A reservation is tentative until all setup and sewing fit on the same line.
  function place(c,o,line,state,ot) {
    const gross=Math.ceil(o.qty*100/line.fpy);
    const run=Math.ceil(gross*60/line.rate);
    const setup=state.style===o.style?0:c.setup[o.style];
    const earliest=Math.max(o.ready,state.free);
    let cursor=earliest, remainingSetup=setup, remainingRun=run, overtime=0;
    const parts=[];
    for(let d=Math.floor(earliest/day);d<horizon && remainingRun;d++){
      for(const [from,to,extra] of [[c.start,c.lunch,false],[c.resume,c.end,false],[c.end,c.end+(ot?c.cap:0),true]]){
        const limit=d*day+to;
        if (!remainingRun || limit<=cursor || from===to) continue;
        cursor=Math.max(cursor,d*day+from);
        while (cursor<limit && remainingRun) {
          const preparing=remainingSetup>0;
          const duration=Math.min(remainingSetup||remainingRun,limit-cursor);
          parts.push({start:cursor,end:cursor+duration,kind:preparing?"Setup":"Sew",extra});
          if (preparing) remainingSetup-=duration;
          else remainingRun-=duration;
          if (extra) overtime+=duration;
          cursor+=duration;
        }
      }
    }
    if (remainingRun) return null;
    const late=Math.max(0,cursor-o.due);
    return {order:o,line:line.id,gross,run,setup,parts,overtime,start:parts[0].start,end:cursor,
      prior:state.style,queue:earliest-o.ready,closed:cursor-earliest-run-setup,late,
      cost:Math.round(overtime*line.staff*c.wage/60),status:late?"Late":"On time"};
  }
  function schedule(c,policy="input",ot=false) {
    validate(c);
    if(!Object.hasOwn(policies,policy)) throw Error("Unknown rule.");
    const state=c.lines.map(l=>({style:l.style,free:0}));
    const pending=c.orders.slice(), rows=[];
    if(policy!=="input") pending.sort(byDue);
    while(pending.length){
      let index=0;
      if(policy==="group"){
        const same=pending.findIndex(o=>c.lines.some((l,i)=>o.eligible.includes(l.id)&&o.style===state[i].style));
        if(same>=0) index=same;
      }
      const [o]=pending.splice(index,1);
      const choices=c.lines.flatMap((l,i)=>{
        if(!o.eligible.includes(l.id)) return [];
        const assignment=place(c,o,l,state[i],ot);
        return assignment?[assignment]:[];
      });
      // Input line order breaks remaining ties after earliest finish, OT cost and setup.
      choices.sort((a,b)=>a.end-b.end || a.cost-b.cost || a.setup-b.setup);
      const chosen=choices[0];
      if(!chosen){
        rows.push({order:o,status:"Unscheduled",parts:[],reason:o.eligible?"Beyond the 30-day horizon":"No eligible line"});
        continue;
      }
      state[chosen.line==="A"?0:1]={style:o.style,free:chosen.end};
      rows.push(chosen);
    }
    const sum=key=>rows.reduce((s,r)=>s+(r[key]??0),0);
    return {policy,ot,rows,total:rows.length,onTime:rows.filter(r=>r.status==="On time").length,
      missing:rows.filter(r=>!r.line).length,late:sum("late"),setup:sum("setup"),overtime:sum("overtime"),cost:sum("cost")};
  }
  function sheet(plan){
    return [["Rule","OT allowed","Order","Style","Good pcs","Eligible","Ready","Due","Line","Gross pcs","Setup min","Sew min","Start","Finish","Status","Late min","OT min","OT VND","Reason","Intervals"],
      ...plan.rows.map(r=>{
        const o=r.order;
        return [policies[plan.policy],plan.ot?"Yes":"No",o.id,o.style,o.qty,o.eligible||"None",stamp(o.ready),stamp(o.due),
          r.line??"",r.gross??"",r.setup??"",r.run??"",r.line?stamp(r.start):"",r.line?stamp(r.end):"",r.status,r.late??"",
          r.overtime??"",r.cost??"",r.reason??"",r.parts.map(p=>`${p.kind}${p.extra?" OT":""} ${stamp(p.start)}–${stamp(p.end)}`).join(" | ")];
      })];
  }
  function csv(rows){
    return "\ufeff"+rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(",")).join("\r\n");
  }
  return {day,horizon,clock,stamp,policies,example,validate,schedule,sheet,csv};
})();
if(typeof module!=="undefined") module.exports=Planning;
