const {test}=require("node:test");
const assert=require("node:assert/strict");
const {example,schedule,day,stamp,sheet,csv,policies}=require("../../modules/production-planning/schedule");
const eq=assert.deepEqual;
function one(order={},shift={},line={}){
  const c=example();
  c.orders=[{...c.orders[0],style:"Tee",qty:95,...order}];
  Object.assign(c.lines[0],{rate:50},line);
  return schedule(Object.assign(c,shift)).rows[0];
}
test("FPY applied once",()=>{const r=one();eq([r.gross,r.run],[100,120])});
test("round gross and minutes upward",()=>{const r=one({qty:1});eq([r.gross,r.run],[2,3])});
test("same style",()=>eq(one().setup,0));
test("directional setup",()=>eq([one({style:"Polo"}).setup,one({eligible:"B"}).setup],[30,20]));
test("deadline inclusive",()=>eq(one({due:600}).status,"On time"));
test("late by one",()=>eq(one({due:599}).late,1));
test("release at lunch",()=>eq(one({ready:725}).start,780));
test("cross lunch",()=>eq(one({ready:700}).end,880));
test("split setup across break",()=>eq(one({style:"Polo",ready:710}).parts.slice(0,2).map(p=>[p.start,p.end]),[[710,720],[780,800]]));
test("overnight",()=>eq(one({ready:960}).end,day+540));
test("no overnight shift",()=>assert.throws(()=>one({},{end:400})));
test("near midnight OT cap",()=>assert.throws(()=>one({},{end:1430,cap:11})));
test("midnight stamp",()=>eq(stamp(day),"D2 00:00"));
test("line not eligible",()=>eq(one({eligible:""}).status,"Unscheduled"));
test("huge order is bounded",()=>eq(one({qty:10000000}).parts,[]));
test("invalid speed",()=>assert.throws(()=>one({},{},{rate:0})));
test("invalid yield",()=>assert.throws(()=>one({},{},{fpy:0})));
test("duplicate ID",()=>{const c=example();c.orders.push(c.orders[0]);assert.throws(()=>schedule(c))});
test("block spreadsheet formula",()=>assert.throws(()=>one({id:"=1+1"})));
test("time travel",()=>assert.throws(()=>one({due:1})));
test("flexible chooses earliest finish",()=>eq(one({eligible:"AB"},{},{rate:10}).line,"B"));
test("input stays immutable",()=>{const c=example();schedule(c,"group",true);eq(c,example())});
test("default schedules",()=>{
  const c=example();
  const a=schedule(c),b=schedule(c,"due"),d=schedule(c,"due",true);
  eq([a.onTime,b.onTime,d.onTime],[2,3,4]);
  eq([a.setup,b.setup,d.setup],[100,50,50]);
  eq([d.overtime,d.cost,d.late],[30,112500,0]);
});
test("setup uses OT too",()=>{
  const c=example();c.orders=c.orders.slice(0,1);c.orders[0].ready=1010;
  const r=schedule(c,"input",true).rows[0];
  eq(r.parts.filter(p=>p.extra&&p.kind==="Setup").map(p=>p.end-p.start),[20]);
  eq(r.overtime,60);
});
test("no overtime",()=>{const c=example();c.cap=0;eq(schedule(c,"due",true).rows,schedule(c,"due").rows)});
test("style grouping may delay an urgent order",()=>{
  const c=example();c.orders=c.orders.filter(o=>o.eligible==="A");c.orders[0].due=900;c.orders[1].due=day+900;
  const g=schedule(c,"group"),d=schedule(c,"due");
  assert.ok(g.late>d.late&&g.setup<d.setup);
  eq([g.onTime,d.onTime,d.rows[0].end],[1,2,870]);
});
test("misses count in denominator without blocking feasible work",()=>{
  const c=example();c.orders[0].qty=10000000;c.orders[1].eligible="";
  const p=schedule(c);eq([p.total,p.missing,p.onTime],[4,2,2]);
});
test("empty schedule",()=>eq(schedule({...example(),orders:[]}).rows,[]));
test("CSV mirrors intervals",()=>{
  const p=schedule(example(),"due",true),data=sheet(p);
  eq(data[4][13],"D1 17:30");eq(data[4][17],112500);
  assert.match(csv(data),/Sew OT D1 17:00–D1 17:30/);
  eq(csv([['a,"b']]),'\ufeff"a,""b"');
});
test("60 calendars × three rules × two OT modes preserve time, capacity and quantities",()=>{
  for(let i=0;i<60;i++){
    const c=example();c.cap=i*3;c.orders[0].eligible="AB";c.orders[2].ready+=i*3;
    c.orders[3].qty=100+i*27;c.lines[1].rate=15+i;c.lines[0].fpy=70+i%30;
    for(const k in policies) for(const ot of [true,false]){
      const p=schedule(c,k,ot);
      for(const l of c.lines){
        let last=0;const daily={};
        for(const r of p.rows.filter(r=>r.line===l.id)){
          assert.ok(r.start>=r.order.ready);
          assert.ok(r.order.eligible.includes(l.id));
          let run=0,setup=0;
          for(const f of r.parts){
            assert.ok(f.start>=last && f.end>f.start);
            last=f.end;
            const start=f.start%day,end=start+f.end-f.start;
            assert.ok(start>=c.start&&(end<=c.lunch||start>=c.resume));
            assert.ok(end<=c.end+(ot?c.cap:0));
            if(f.extra){
              const d=Math.floor(f.start/day);
              daily[d]=(daily[d]||0)+end-start;
              assert.ok(daily[d]<=c.cap&&start>=c.end);
            }
            if(f.kind==="Setup")setup+=end-start;else run+=end-start;
          }
          eq([setup,run,last],[r.setup,r.run,r.end]);
          assert.ok(r.gross*l.fpy>=100*r.order.qty);
        }
      }
    }
  }
});
