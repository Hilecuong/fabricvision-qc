"use strict";

const Twin = (() => {
  const names = ["Shoulder","Collar","Sleeves","Side seam","Hem"];
  const scenarios = {
    "Original line": {}, "Balanced line": {balanced:true},
    "Machine breakdown": {outage:15}, "Operator absence": {absent:true},
    "Reduced WIP": {buffer:1}, "Urgent order": {demand:800}
  };
  const defaults = () => ({
    cycles:[32,48,36,40,35], shift:480, breaks:0, demand:640, supply:1000,
    buffer:6, outage:0, absent:false, cover:false, skilled:true, tools:true, limit:8
  });
  const sum = xs => xs.reduce((a,b)=>a+b,0);
  const ratio = (a,b) => b ? a/b : null;

  function validate(c) {
    const check = (value,min,max) => Number.isInteger(value) && value>=min && value<=max;
    if (c.cycles.length!==5 || !c.cycles.every(t=>check(t,1,600))) throw Error("Use 1–600 whole seconds per station.");
    for (const [key,min,max] of [["shift",1,1440],["breaks",0,c.shift-1],["demand",0,100000],
      ["supply",0,10000],["outage",0,c.shift-c.breaks],["buffer",0,100],["limit",0,8]]) {
      if (!check(c[key],min,max)) throw Error("Check "+key+" ("+min+"–"+max+", whole numbers).");
    }
  }

  function tasks(c) {
    const prep = Math.min(8,c.cycles[1]-1);
    const jobs = names.map((name,id)=>({
      id,name,seconds:c.cycles[id]-(id===1?prep:0),stations:[id],skill:name,
      equipment:"sewing",after:id?[id-1]:[],movable:false
    }));
    if (prep) {
      jobs[1].after=["prep"];
      jobs.splice(1,0,{id:"prep",name:"Collar preparation",seconds:prep,
        stations:[0,1],skill:"prep",equipment:"jig",after:[0],movable:true});
    }
    return jobs;
  }

  function feasible(jobs,assignment,crew) {
    const done = new Map();
    for (const job of jobs) {
      const i = assignment[job.id];
      if (done.has(job.id) || !job.stations.includes(i) || (!job.movable && i!==job.id)
        || !crew[i]?.skills.includes(job.skill) || !crew[i].tools.includes(job.equipment)
        || job.after.some(id=>!done.has(id) || done.get(id)>i)) return false;
      done.set(job.id,i);
    }
    return true;
  }

  function plan(c, optimize=false) {
    validate(c);
    // B absent: relief F takes Shoulder, A covers Collar at 80% pace.
    const relief = c.absent && c.cover;
    const crew = names.map((name,i)=>({
      operator:relief && i<2 ? ["F","A"][i] : c.absent && i===1 ? "" : "ABCDE"[i],
      skills:i===1 || (i===0 && c.skilled && !relief) ? [name,"prep"] : [name],
      tools:i===1 || (i===0 && c.tools) ? ["sewing","jig"] : ["sewing"],
      pace:relief && i===1 ? 0.8 : 1
    }));
    const jobs = tasks(c);
    const prep = jobs.find(j=>j.movable);
    let best;
    for (const dest of optimize && prep ? [1,0] : [1]) {
      const move = dest===0 ? prep.seconds : 0;
      const assignment = {0:0,1:1,2:2,3:3,4:4,prep:dest};
      if (move>c.limit || !feasible(jobs,assignment,crew)) continue;
      const standard = names.map((_,i)=>sum(jobs.filter(j=>assignment[j.id]===i).map(j=>j.seconds)));
      const times = standard.map((v,i)=>v/crew[i].pace);
      const count = crew.filter(p=>p.operator).length;
      const cycle = count===5 ? Math.max(...times) : null;
      if (!best || (cycle && cycle<best.cycle)) {
        const efficiency = cycle ? 100*sum(times)/(count*cycle) : null;
        best = {crew,count,times,standard,move,cycle,efficiency,capacity:cycle?3600/cycle:0,
          delay:cycle?100-efficiency:null,smv:sum(standard)/60,takt:ratio((c.shift-c.breaks)*60,c.demand)};
      }
    }
    return best;
  }

  class Line {
    constructor(c, optimize=false) {
      this.config = structuredClone(c);
      this.plan = plan(c,optimize);
      this.end = (c.shift-c.breaks)*60;
      this.down = (this.end-c.outage*60)/2;
      this.up = this.down+c.outage*60;
      this.time = this.area = this.output = this.lead = this.wait = 0;
      this.products = [];
      this.series = [];
      this.stations = names.map((name,id)=>({
        id,name,cycle:this.plan.times[id],operator:this.plan.crew[id].operator,
        capacity:id?c.buffer:0,queue:[],item:null,left:0,completed:0,
        Running:0,Idle:0,Blocked:0,Starved:0,Breakdown:0,Absent:0
      }));
      this.settle();
    }
    get wip() {return this.products.length-this.output}
    get finished() {return this.time===this.end}
    disabled(s) {
      if (!s.operator) return "Absent";
      if (s.id===1 && this.time>=this.down && this.time<this.up) return "Breakdown";
    }
    start(s,p) {
      s.item=p;
      s.left=s.cycle;
      p.history.push({station:s.id,entry:p.entry,start:this.time});
    }
    release(s) {
      const p=s.item;
      p.entry=this.time;
      p.history.at(-1).exit=this.time;
      s.item=null;
      return p;
    }
    settle() {
      const t=this.time, stations=this.stations;
      // Finish ties together, then free downstream slots before feeding upstream.
      for (const s of stations) {
        if (s.item && !s.left && s.item.history.at(-1).finish===undefined) {
          s.item.history.at(-1).finish=t;
          s.completed++;
          if (s.id===4) {
            const p=this.release(s);
            p.completion=t;
            this.output++;
            this.lead+=t-p.arrival;
            this.wait+=sum(p.history.map(h=>h.start-h.entry+h.exit-h.finish));
          }
        }
      }
      for (let i=4;i>0;i--) {
        const s=stations[i], prev=stations[i-1];
        const open=()=>!s.item && !this.disabled(s) && !this.finished;
        if (open() && s.queue.length) this.start(s,s.queue.shift());
        if (prev.item && !prev.left) {
          if (open()) this.start(s,this.release(prev));
          else if (s.queue.length<s.capacity) s.queue.push(this.release(prev));
        }
      }
      if (!stations[0].item && this.products.length<this.config.supply && !this.finished) {
        const piece={id:this.products.length+1,arrival:t,entry:t,history:[]};
        this.products.push(piece);
        this.start(stations[0],piece);
      }
      for (const s of stations) {
        s.state=this.disabled(s) || (s.item ? s.left ? "Running":"Blocked" :
          s.id && (this.products.length<this.config.supply || this.wip) ? "Starved":"Idle");
      }
      this.series.push([t,this.output,this.wip]);
    }
    next() {
      let t=this.end;
      for (const edge of [this.down,this.up]) if (this.config.outage && edge>this.time) t=Math.min(t,edge);
      for (const s of this.stations) if (s.state==="Running") t=Math.min(t,this.time+s.left);
      return t;
    }
    advance(target=this.end) {
      target=Math.min(target,this.end);
      while (this.time<target) {
        const event=this.next(), t=Math.min(target,event), dt=t-this.time;
        this.area+=dt*this.wip;
        for (const s of this.stations) {
          s[s.state]+=dt;
          if (s.state==="Running") s.left-=dt;
        }
        this.time=t;
        if (t===event) this.settle();
      }
      return this;
    }
    metrics() {
      const t=this.time, n=this.output, ss=this.stations, lead=ratio(this.lead,n);
      return {output:n,throughput:ratio(n*3600,t),wip:this.wip,average:ratio(this.area,t),
        lead,waiting:ratio(this.wait,n),target:ratio(100*n,this.config.demand),
        productivity:ratio(n*3600,t*this.plan.count),little:lead===null?null:n*lead/t,
        idle:sum(ss.map(s=>s.Idle+s.Starved)),blocked:sum(ss.map(s=>s.Blocked)),
        utilization:ss.map(s=>s.operator?ratio(s.Running*100,t):null)};
    }
  }

  class Trial {
    constructor(config,balanced=false) {
      this.lines=[new Line(config),new Line(config,true)];
      this.apply(balanced);
    }
    apply(on) {this.index=on && this.lines[1].plan.move ? 1:0}
    get current() {return this.lines[this.index]}
    advance(t) {this.lines.forEach(l=>l.advance(t))}
  }
  return {names,scenarios,defaults,plan,feasible,tasks,Line,Trial};
})();
if (typeof module!=="undefined") module.exports=Twin;
