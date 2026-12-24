const test=require("node:test");
const assert=require("node:assert/strict");
const T=require("../../modules/digital-twin/simulation");
const R=require("../../modules/digital-twin/report");
const cfg=extra=>({...T.defaults(),...extra});
const line=(extra,b=false)=>new T.Line(cfg(extra),b);
const p=T.plan(cfg()), opt=T.plan(cfg(),true);
const old=line().advance(),newLine=line({},true).advance();
const equal=assert.deepEqual;
const crew=p.crew;
const assignment={0:0,1:1,2:2,3:3,4:4,prep:0};
test("capacity",()=>equal([p.capacity,opt.capacity],[75,90]));
test("constraints including ties",()=>equal([R.bottleneck(old),R.bottleneck(newLine)],["Collar","Shoulder, Collar, Side seam"]));
test("net takt",()=>equal(T.plan(cfg({breaks:32})).takt,42));
test("balance efficiency",()=>equal(p.efficiency.toFixed(2),"79.58"));
test("delay",()=>equal(opt.delay,4.5));
test("labor productivity",()=>equal(old.metrics().productivity,597/40));
test("inventory",()=>equal(old.wip,10));
test("integrated WIP",()=>equal(line().advance(40).metrics().average,48/40));
test("first lead",()=>equal(old.products[0].completion,191));
test("second piece waits 16s",()=>equal(line().advance(239).metrics().waiting,8));
test("operator utilization",()=>equal(line().advance(32).metrics().utilization,[100,0,0,0,0]));
test("transfer conserves work",()=>{equal(opt.times,[40,40,36,40,35]);equal(opt.smv,191/60);equal(T.plan(cfg({limit:7}),true).move,0)});
test("precedence",()=>{const jobs=T.tasks(cfg());jobs[1].after=[4];equal(T.feasible(jobs,assignment,crew),false)});
test("skills",()=>equal(T.plan(cfg({skilled:false}),true).move,0));
test("equipment",()=>equal(T.plan(cfg({tools:false}),true).move,0));
test("conservation, uniqueness, station clocks across configurations",()=>{
  for(const buffer of [0,1,6,100])for(const outage of [0,15,60]){
    const l=line({buffer,outage,shift:60});
    while(!l.finished){
      l.advance(l.next());
      const ids=l.stations.flatMap(s=>[...s.queue,s.item].filter(Boolean).map(x=>x.id));
      equal(new Set(ids).size,ids.length);
      equal(l.products.length,l.output+ids.length);
      for(const s of l.stations){
        assert.ok(s.queue.length<=s.capacity);
        equal(s.Running+s.Idle+s.Blocked+s.Starved+s.Breakdown+s.Absent,l.time);
      }
    }
    equal(l.products.filter(p=>p.completion).map(p=>p.id),Array.from({length:l.output},(_,i)=>i+1));
  }
});
test("empty input",()=>equal(line({supply:0}).advance().metrics().lead,null));
test("zero demand",()=>equal(line({demand:0}).plan.takt,null));
test("invalid seconds",()=>assert.throws(()=>line({cycles:[0,1,1,1,1]})));
test("outage at 60s preserves work",()=>equal(line({shift:3,outage:1}).advance(100).stations[1].left,20));
test("recovery resumes at 120",()=>equal(line({shift:3,outage:1}).advance(140).stations[1].completed,1));
test("full buffer blocks",()=>equal(line({buffer:0}).advance(65).stations[0].state,"Blocked"));
test("empty buffer starves",()=>equal(line().advance(3).stations[1].state,"Starved"));
test("closure includes exact completion",()=>equal(line({shift:1,cycles:[12,12,12,12,12]}).advance().output,1));
test("partial advances agree with fast forward",()=>{const l=line();for(let t=0;t<400;t+=0.25)l.advance(t);equal(l.advance().series,old.series)});
test("deterministic replay, no random draws",()=>equal(line().advance().metrics(),old.metrics()));
test("undo returns original state",()=>{const t=new T.Trial(cfg());t.advance(500);t.apply(true);equal(t.index,1);t.apply(false);equal(t.current,line().advance(500))});
test("fresh reset",()=>equal(line().time,0));
test("CSV quoting",()=>equal(R.csv([['a,b','a"b']]),'\ufeff"a,b","a""b"'));
test("shift comparison",()=>{const t=new T.Trial(cfg());t.advance();equal(R.comparison(t).find(r=>r[0]==="Output (pcs)"),["Output (pcs)",597,716])});
test("uncovered absence stops output",()=>equal(line({absent:true}).advance().output,0));
test("trained relief",()=>equal(line({absent:true,cover:true}).plan.capacity,60));
test("area includes unfinished material",()=>equal(old.area,old.lead+old.products.slice(old.output).reduce((s,x)=>s+old.end-x.arrival,0)));
test("balanced waits",()=>equal(newLine.metrics().waiting,0));
test("break cannot swallow whole shift",()=>assert.throws(()=>line({breaks:480})));
test("tied station never moves for no benefit",()=>equal(T.plan(cfg({cycles:[32,48,60,40,35]}),true).move,0));
