const test=require("node:test");
const assert=require("node:assert/strict");
const {lots,center,limits,priority,cost,canConfirm,canVerify}=require("../../modules/quality-engineering/quality.js");
test("weighted reference",()=>assert.equal(center([[10,1],[90,1]]),.02));
test("L08 alone signals",()=>{
  assert.deepEqual(lots.filter(x=>limits(...x).signal),[[300,24]]);
  assert.equal(limits(300,24).rate,.08);
  assert.equal(limits(300,24).high.toFixed(4),"0.0595");
});
test("variable sample limits",()=>assert.ok(limits(200,5).high>limits(420,15).high));
test("clip limits",()=>assert.deepEqual(limits(1,0,.5),{low:0,high:1,rate:0,signal:false}));
for(const pair of [[0,0],[5,6],[3,-1],[5,2.1]]) test("bad lot "+pair,()=>assert.throws(()=>limits(...pair)));
const risk={s:8,o:5,d:4,afterO:5,afterD:2};
test("severity survives improvement",()=>assert.deepEqual(priority(risk),{before:160,after:80,severe:true}));
for(const n of [0,11,1.2,NaN]) test("invalid score "+n,()=>assert.throws(()=>priority({...risk,d:n})));
const money={repair:18,scrap:6,minutes:5,hourly:6,loss:4};
test("separate charges",()=>assert.deepEqual(cost(money),{labor:9,waste:24,total:33,pending:0}));
test("over-allocation",()=>assert.throws(()=>cost({...money,scrap:7})));
test("pending pieces",()=>assert.equal(cost({...money,repair:0}).pending,18));
test("negative cost",()=>assert.throws(()=>cost({...money,hourly:-1})));
const r={confirmed:true,whys:["lamp drift"],evidence:"measured",hold:"hold",action:"replace",owner:"QC",due:"2027-01-05",criterion:"no misses",result:"none missed"};
test("one supported Why suffices",()=>assert.ok(canConfirm(r)&&canVerify(r)));
test("cannot verify incomplete evidence",()=>{
  for(const key of ["hold","action","owner","due","criterion","result","evidence"]) assert.equal(canVerify({...r,[key]:" "}),false);
  assert.equal(canVerify({...r,confirmed:false}),false);
  assert.equal(canVerify({...r,whys:[]}),false);
});
