const test=require("node:test"),assert=require("node:assert/strict");
const {Tracker,replay,geometry,decode,iou,percentile}=require("../../modules/computer-vision/tracking");
const eq=assert.deepEqual;
const box=(x,y=.5)=>({x:x-.03,y:y-.03,w:.06,h:.06,score:.9});
const run=(xs,step=150,d=1)=>{
  const t=new Tracker(d);
  xs.forEach((x,i)=>t.update(x===null?[]:[box(x)],i*step));
  return t;
};
for(const d of [1,-1])test("two crossings with a gap and flash, direction "+d,()=>{
  const t=new Tracker(d);
  for(let i=0;i<=66;i++)t.update(replay(i,d),i*100);
  eq([t.raw,t.count,t.events.length],[104,2,2]);
});
test("stationary",()=>eq(run(Array(70).fill(.53)).count,0));
test("jitter inside guard band",()=>eq(run([.46,.48,.51,.52,.49]).count,0));
test("one track counted once",()=>eq(run([.45,.49,.54,.49,.44,.5,.56]).count,1));
test("wrong direction",()=>eq(run([.56,.5,.44]).count,0));
test("no assumed crossing on start",()=>eq(run([.48,.51,.55,.59]).count,0));
test("two sightings insufficient",()=>eq(run([.46,.54]).count,0));
test("dropout",()=>eq(run([.4,.44,null,null,.56]).count,1));
test("expired IDs",()=>eq(run([.42,.46,null,null,null,.55,.58],300).count,0));
test("new pass after expiration",()=>eq(run([.4,.46,.54,null,null,null,.4,.46,.54],300).count,2));
test("close duplicate boxes",()=>{
  const t=new Tracker();
  [.42,.46,.54].forEach((x,i)=>t.update([box(x),box(x+.004)],i*200));
  eq([t.raw,t.count],[6,1]);
});
test("parallel holes survive order swap",()=>{
  const t=new Tracker();
  [.42,.46,.54].forEach((x,i)=>{
    const a=[box(x,.33),box(x,.45)];
    t.update(i===1?a.reverse():a,i*200);
  });
  eq(t.count,2);
});
test("timestamps cannot repeat or rewind",()=>{
  const t=new Tracker();for(const time of [100,100,70])t.update([box(.5)],time);
  eq(t.raw,1);
});
test("percentiles",()=>{eq(percentile([], .95),null);eq(percentile([8,1,4,5],.5),4)});
test("IoU",()=>{eq(iou(box(.1),box(.9)),0);assert.ok(iou(box(.2),box(.2))>.99)});
function output(...rows){
  return {dims:[1,8,rows.length],data:rows[0].flatMap((_,i)=>rows.map(r=>r[i]))};
}
const hit=(x,y,score=.8)=>[x,y,64,64,0,score,0,0];
test("letterbox landscape",()=>{
  const [b]=decode(output(hit(320,320)),geometry(1280,720),.08);
  eq([b.x,b.y],[.45,148/360]);
});
test("portrait with center zoom",()=>{
  const [b]=decode(output(hit(320,320)),geometry(720,1280,2),.08);
  eq([b.x,b.y],[.25+74/360,.475]);
});
test("discard padding",()=>eq(decode(output(hit(300,30)),geometry(960,540),.08),[]));
test("top class and cutoff",()=>eq(decode(output([320,320,64,64,0,.7,.8,0],hit(20,20,.04)),geometry(640,640),.08),[]));
test("NMS and max three",()=>eq(decode(output(hit(60,60),hit(61,61),hit(160,160),hit(230,230),hit(430,430)),geometry(640,640),.08).length,3));
test("wrong model",()=>assert.throws(()=>decode({dims:[1,5,1],data:[]},geometry(640,640),.08)));
