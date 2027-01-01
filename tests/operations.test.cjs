const test=require("node:test"),assert=require("node:assert/strict");
const summary=require("../modules/operations/metrics");
const now="2026-01-01T10:00:00Z";
test("empty and uninspected have no yield",()=>{
 assert.equal(summary([],now).fpy,"—");
});
test("strict idle cutoff, excludes completed, counts simultaneous alerts once",()=>{
 const cards=["active","held","done"].map((state,i)=>({state,events:[],changed:i?"2026-01-01T09:29:59Z":"2026-01-01T09:30:00Z"}));
 const m=summary(cards,now);
 assert.deepEqual([m.wip,m.idle,m.alerts.length],[2,1,1]);
});
test("first inspection per gate; repeats affect Pareto and NG only",()=>{
 const events=[["hold","Hole"],["hold","Hole"],["release"],["pass",null,4]].map(([action,reason,station=0])=>({action,reason,station}));
 const m=summary([{events},{events:[{action:"hold",station:0,reason:"Other"}]}],now);
 assert.equal(m.fpy,"33.3%");assert.equal(m.ng,3);
 assert.deepEqual(m.pareto,[["Hole",2,"66.7%"],["Other",1,"100.0%"]]);
});
