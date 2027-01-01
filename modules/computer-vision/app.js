"use strict";
const $=id=>document.getElementById(id);
const video=$("video"),canvas=$("overlay"),ctx=canvas.getContext("2d");
const length=66, interval=100;
let session,tracker,visible=[],frame=0,timer,revision=0;
const direction=()=>Number($("direction").value);
const stamp=ms=>(ms/1000).toFixed(1)+" s";
function message(text,error=false){
  $("status").textContent=text;
  $("status").classList.toggle("error",error);
}

function counters(){
  $("count").textContent=tracker.count;
  $("boxes").textContent=tracker.raw;
  $("active").textContent=visible.filter(t=>t.hits>=3).length;
  $("elapsed").textContent=stamp(Math.max(0,tracker.time));
  $("events").hidden=!tracker.count;
  $("empty").hidden=!!tracker.count;
  const body=$("events").tBodies[0];
  body.replaceChildren();
  for(const e of tracker.events){
    const row=body.insertRow();
    for(const value of ["#"+e.id,stamp(e.time),Math.round(e.score*100)+"%"])row.insertCell().textContent=value;
  }
}
function metrics(samples=[]){
  $("n").textContent=samples.length;
  const p95=Vision.percentile(samples,.95);
  $("median").textContent=samples.length?Math.round(Vision.percentile(samples,.5))+" ms":"—";
  $("tail").textContent=samples.length?Math.round(p95)+" ms":"—";
  $("target").textContent=!samples.length?"No measured inference yet.":samples.length<20?"Collecting at least 20 updates for a latency check.":
    p95<500?"P95 is below the 500 ms target on this run.":"P95 is at or above 500 ms on this run.";
}
function fresh(){
  revision++;
  tracker=new Vision.Tracker(direction());
  visible=[];
  counters();
  metrics();
  $("fps").textContent=$("rate").textContent="—";
  if(session){
    session.samples=[];
    session.frames=[];
    session.updates=[];
  }
}

const tile=document.createElement("canvas");
tile.width=tile.height=64;
const weave=tile.getContext("2d");
weave.fillStyle="#b49f7f";
weave.fillRect(0,0,64,64);
for(let i=0;i<64;i+=4){
  weave.fillStyle=i%8?"#907959":"#977f60";
  weave.fillRect(i,0,1,64);
  weave.fillStyle="#d3c3a6";
  weave.fillRect(0,i,64,1);
  weave.fillStyle="#e3d3b5";
  for(let j=i%8;j<64;j+=8)weave.fillRect(j,i,3,2);
}
const fabric=ctx.createPattern(tile,"repeat");
function draw(){
  const w=canvas.width,h=canvas.height,unit=Math.max(w/900,Math.min(w/420,w/Math.max(1,canvas.clientWidth)*.66));
  ctx.clearRect(0,0,w,h);
  if(session.kind==="demo"){
    ctx.save();
    ctx.translate(frame*15*direction()%64,0);
    ctx.fillStyle=fabric;
    ctx.fillRect(-64,0,w+128,h);
    ctx.restore();
    for(const box of Vision.replay(frame,direction(),true)){
      const x=w*(box.x+box.w/2),y=h*(box.y+box.h/2);
      ctx.beginPath();
      for(let i=0;i<40;i++){
        const angle=i*Math.PI/20,r=17+3*Math.sin(i*13);
        ctx.lineTo(x+r*Math.cos(angle),y+r*.79*Math.sin(angle));
      }
      ctx.closePath();ctx.strokeStyle="#ebdbb9";ctx.lineWidth=5;ctx.stroke();
      ctx.fillStyle="#332e24";ctx.fill();
    }
  }
  ctx.fillStyle="#092b2870";ctx.fillRect(.475*w,0,.05*w,h);
  ctx.strokeStyle="white";ctx.lineWidth=2*unit;
  ctx.setLineDash([9*unit,5*unit]);
  ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,h);ctx.stroke();ctx.setLineDash([]);
  if(session.kind!=="demo" && $("zoom").checked)ctx.strokeRect(w/4,h/4,w/2,h/2);
  ctx.font=`bold ${19*unit}px Segoe UI, sans-serif`;
  function tag(text,x,y,color){
    const width=ctx.measureText(text).width+14*unit;
    x=Math.max(0,Math.min(x,w-width));y=Math.max(0,y);
    ctx.fillStyle=color;ctx.fillRect(x,y,width,28*unit);
    ctx.fillStyle="#102d27";ctx.fillText(text,x+7*unit,y+21*unit);
  }
  tag(window.FVText(direction()>0?"COUNT →":"← COUNT"),w/2-52*unit,12*unit,"#ffffff");
  for(const t of visible){
    const {x,y,w:bw,h:bh,score}=t.box,color=t.counted?"#ccff77":t.hits<3?"#ffe4ac":"#ffffff";
    ctx.strokeStyle=color;ctx.lineWidth=3*unit;
    if(t.hits<3)ctx.setLineDash([6*unit,4*unit]);
    ctx.strokeRect(x*w,y*h,bw*w,bh*h);
    ctx.setLineDash([]);
    tag(`#${t.id} · ${Math.round(score*100)}%${t.counted?" ✓":""}`,x*w,y*h-29*unit,color);
  }
}
function dispose(){
  const s=session;
  session=null;
  clearInterval(timer);timer=null;
  if(s){
    clearTimeout(s.timeout);clearTimeout(s.expiry);
    if(s.callback!=null){
      if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(s.callback);
      else cancelAnimationFrame(s.callback);
    }
    s.worker?.terminate();
    s.stream?.getTracks().forEach(track=>track.stop());
    if(s.url)URL.revokeObjectURL(s.url);
  }
  video.onended=video.onerror=null;
  video.pause();video.srcObject=null;video.removeAttribute("src");video.load();
  ctx.clearRect(0,0,canvas.width,canvas.height);
}
function buttons(kind){
  for(const id of ["demo","camera","browse"])$(id).setAttribute("aria-pressed",id===kind);
  $("stop").disabled=!kind;
  $("play").hidden=$("step").hidden=kind!=="demo";
  $("options").hidden=!kind||kind==="demo";
  $("reset").disabled=!kind;
  $("reset").textContent=kind==="demo"?"Reset":"Reset count";
}
function stop(text="Stopped. Last totals retained.",error=false){
  dispose();buttons(null);
  $("mode").textContent="Stopped";
  $("active").textContent="0";
  message(text,error);
}
function sample(){
  dispose();
  session={kind:"demo"};
  buttons("demo");
  fresh();
  frame=0;
  canvas.width=960;canvas.height=540;
  $("mode").textContent="Simulated tracking";
  $("play").textContent="Play";$("step").disabled=false;
  message("Simulated tracking · no live inference. Press Play to follow two holes.");
  replay();
}
function replay(){
  visible=tracker.update(Vision.replay(frame,direction()),frame*interval);
  draw();counters();
  if(frame===length){
    clearInterval(timer);timer=null;
    $("play").textContent="Replay";$("step").disabled=true;
    message(`Replay complete · ${tracker.raw} boxes across ${length+1} frames → ${tracker.count} crossings. One flash was ignored.`);
  }
}
$("play").onclick=()=>{
  if(timer){
    clearInterval(timer);timer=null;
    $("play").textContent="Resume";$("step").disabled=false;
    return;
  }
  if(frame===length)sample();
  $("play").textContent="Pause";$("step").disabled=true;
  timer=setInterval(()=>{frame++;replay()},interval);
};
$("step").onclick=()=>{frame++;replay()};
$("demo").onclick=sample;
$("stop").onclick=()=>stop();
function restart(){
  if(!session)return;
  if(session.kind==="demo")return sample();
  fresh();draw();
}
$("direction").onchange=$("reset").onclick=$("zoom").onchange=restart;
$("cut").oninput=()=>{$("threshold").textContent=Number($("cut").value).toFixed(2);restart()};

function frequency(times,id){
  const now=performance.now();
  times.push(now);
  while(times.length>2 && times[0]<now-3000)times.shift();
  if(times.length>1 && now>times[0])$(id).textContent=((times.length-1)*1000/(now-times[0])).toFixed(1);
}
function guard(s,ms,text){
  clearTimeout(s.timeout);
  s.timeout=setTimeout(()=>{if(session===s)stop(text,true)},ms);
}
function failure(s,err){
  if(session!==s)return;
  stop((err.name==="NotAllowedError"?"Camera access denied. Check site permissions.":err.message||"Unable to open source.")+" Try Sample replay.",true);
}
function receive(s,result){
  if(session!==s)return;
  if(result.type==="error")return failure(s,Error(result.message));
  if(result.type==="ready"){
    s.threads=result.threads;
    startVideo(s).catch(e=>failure(s,e));
    return;
  }
  clearTimeout(s.timeout);
  s.busy=false;
  if(s.rev===revision){
    visible=tracker.update(result.boxes,s.media);
    draw();
    s.samples.push(performance.now()-s.started);
    if(s.samples.length>120)s.samples.shift();
    frequency(s.updates,"rate");
    counters();metrics(s.samples);
    message("YOLO · Hole only · "+(s.kind==="camera"?"Live camera":"Local video")+" · "+s.threads+" CPU thread(s) · "+result.boxes.length+" boxes in last update.");
    clearTimeout(s.expiry);
    s.expiry=setTimeout(()=>{
      if(session===s){visible=[];draw();counters()}
    },900);
  }
  if(s.ended)stop("Video complete. Last totals retained. Open a video to start again.");
  else guard(s,12000,"No new frames. Try Sample replay.");
}
async function submit(s,media){
  s.busy=true;s.rev=revision;
  s.media=media;s.started=performance.now();
  guard(s,12000,"Inference timed out. Try Sample replay.");
  const bitmap=await createImageBitmap(video);
  if(session!==s){bitmap.close();return}
  try{
    s.worker.postMessage({type:"frame",bitmap,zoom:$("zoom").checked?2:1,cut:Number($("cut").value)},[bitmap]);
  }catch(e){bitmap.close();throw e}
}
function watch(s){
  const next=(_,meta)=>{
    if(session!==s || s.ended)return;
    watch(s);
    const media=(meta?.mediaTime??video.currentTime)*1000;
    if(media<=s.last || video.readyState<2)return;
    s.last=media;
    frequency(s.frames,"fps");
    if(s.busy)return;
    if(canvas.width!==video.videoWidth || canvas.height!==video.videoHeight){
      canvas.width=video.videoWidth;canvas.height=video.videoHeight;
      fresh();draw();
    }
    submit(s,media).catch(e=>failure(s,e));
  };
  s.callback=video.requestVideoFrameCallback?video.requestVideoFrameCallback(next):requestAnimationFrame(next);
}
async function startVideo(s){
  guard(s,30000,"Camera or video unavailable. Try Sample replay.");
  if(s.kind==="camera"){
    message("Waiting for camera permission…");
    const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:960},facingMode:{ideal:"environment"}},audio:false});
    if(session!==s){stream.getTracks().forEach(t=>t.stop());return}
    s.stream=stream;
    video.srcObject=stream;
    stream.getVideoTracks()[0].onended=()=>{if(session===s)stop("Camera disconnected.",true)};
  }else{
    s.url=URL.createObjectURL(s.file);
    video.src=s.url;
  }
  video.onerror=()=>failure(s,Error(video.error?.message||"Video unavailable or unsupported."));
  video.onended=()=>{
    if(session!==s)return;
    s.ended=true;
    if(!s.busy)stop("Video complete. Last totals retained.");
  };
  await video.play();
  if(session!==s)return;
  message("Waiting for the first detection…");
  watch(s);
}
function openSource(file){
  dispose();
  const kind=file?"browse":"camera";
  const s=session={kind,file,busy:false,last:-1};
  buttons(kind);fresh();
  $("mode").textContent=file?"Local video":"Live camera";
  message("Loading YOLO and the browser runtime…");
  try{
    if(location.protocol==="file:")throw Error("Open Camera Lab via localhost or HTTPS for live tracking.");
    if(!file && !navigator.mediaDevices?.getUserMedia)throw Error("Camera unavailable. Use HTTPS or localhost.");
    s.worker=new Worker("detector.js");
    s.worker.onerror=()=>failure(s,Error("Unable to load the detector. Check browser support and network."));
    s.worker.onmessage=e=>receive(s,e.data);
    guard(s,60000,"Model load timed out. Check the connection or try Sample replay.");
    s.worker.postMessage({type:"init"});
  }catch(e){failure(s,e)}
}
$("camera").onclick=()=>openSource(null);
$("browse").onclick=()=>$("file").click();
$("file").onchange=e=>{
  const file=e.target.files[0];
  e.target.value="";
  if(file)openSource(file);
};
document.getElementById("locale").addEventListener("change",draw);
addEventListener("pagehide",()=>stop());
document.addEventListener("visibilitychange",()=>{
  if(document.hidden && session)stop("Tab hidden. Inspection stopped.");
});
sample();
