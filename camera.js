"use strict";
const byId = id => document.getElementById(id);
const video = byId("camera"), view = byId("view"), ctx = view.getContext("2d");
const input = document.createElement("canvas");
input.width = input.height = 640;
const prep = input.getContext("2d", {willReadFrequently:true});
const names = ["Needle mark","Hole","Missing yarn","Stain"];
if(embedded)document.body.classList.add("embedded");
let generation = 0, model, stream;
byId("cut").oninput = () => byId("value").value = byId("cut").value;
function stop(message = "Camera stopped") {
  generation++;clearEvidence();controls(false);
  if (stream) stream.getTracks().forEach(track => track.stop());
  stream = null;
  byId("timing").textContent="";
  video.srcObject = null;
  ctx.clearRect(0,0,view.width,view.height);
  byId("start").disabled = false;
  byId("stop").disabled = true;
  byId("status").textContent = message;
}
function overlap(a,b) {
  const w = Math.max(0, Math.min(a.right,b.right)-Math.max(a.x,b.x));
  const h = Math.max(0, Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));
  return w*h / (a.area+b.area-w*h || 1);
}
const plane=640*640;
let rgb=new Float32Array(3*plane);
async function frame(session, token) {
  const started=performance.now();
  const zoom=byId("zoom").checked ? 2 : 1;
  const width = video.videoWidth, height = video.videoHeight;
  if (!width || !height) throw Error("No camera frame available");
  const sw=width/zoom, sh=height/zoom, left=(width-sw)/2, top=(height-sh)/2;
  if (view.width !== width || view.height !== height) { view.width=width; view.height=height; }
  const scale=Math.min(640/width,640/height), w=Math.round(width*scale), h=Math.round(height*scale);
  const dx=Math.floor((640-w)/2), dy=Math.floor((640-h)/2);
  prep.fillStyle="#727272"; prep.fillRect(0,0,640,640); prep.drawImage(video,left,top,sw,sh,dx,dy,w,h);
  const pixels=prep.getImageData(0,0,640,640).data;
  if(!rgb.byteLength) rgb=new Float32Array(3*plane);
  for(let i=0;i<plane;i++){const offset=4*i; rgb[i]=pixels[offset]/255; rgb[plane+i]=pixels[offset+1]/255; rgb[2*plane+i]=pixels[offset+2]/255;}
  const result=await session.run({[session.inputNames[0]]:new ort.Tensor("float32",rgb,[1,3,640,640])});
  if(token!==generation) return;
  const output=result[session.outputNames[0]], n=output.dims[2], data=output.data, boxes=[];
  const threshold=Math.max(Number(byId("cut").value),byId("pattern").checked ? .15 : 0);
  for(let i=0;i<n;i++) {
    let cls=0;
    for(let c=1;c<4;c++) if(data[(4+c)*n+i]>data[(4+cls)*n+i]) cls=c;
    const score=data[(4+cls)*n+i]; if(cls!==1 || score<threshold) continue;
    const bw=data[2*n+i], bh=data[3*n+i], x=data[i]-bw/2,y=data[n+i]-bh/2;
    boxes.push({cls,score,x,y,right:x+bw,bottom:y+bh,area:bw*bh});
  }
  const kept=[];
  for(const b of boxes.sort((a,b)=>b.score-a.score)) {
    if(!kept.some(a=>a.cls===b.cls && overlap(a,b)>.70)) kept.push(b);
    if(kept.length===3) break;
  }
  ctx.clearRect(0,0,width,height);
  if(zoom===2){ctx.strokeStyle="white";ctx.lineWidth=2;ctx.strokeRect(left,top,sw,sh);}
  ctx.strokeStyle="#caff66";ctx.fillStyle="#caff66";ctx.lineWidth=3;ctx.font="bold 16px sans-serif";
  for(const b of kept) {
    const x=left+(b.x-dx)*sw/w,y=top+(b.y-dy)*sh/h;
    ctx.strokeRect(x,y,(b.right-b.x)*sw/w,(b.bottom-b.y)*sh/h);
    ctx.fillText(window.FVText(names[b.cls])+" "+Math.round(100*b.score)+"%",Math.max(0,x),Math.max(18,y-3));
  }
  recordFrame(kept.length,threshold,"YOLO");
  byId("timing").textContent=Math.round(performance.now()-started)+" ms per detection update";
  byId("status").textContent="Live · "+kept.length+(kept.length===1?" suggested hole region":" suggested hole regions");
}
let runtime;
function loadRuntime(){
  if(window.ort)return Promise.resolve();
  if(!runtime)runtime=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js";
    script.onload=resolve;
    script.onerror=()=>{runtime=null;reject(Error("ONNX Runtime"))};
    document.head.append(script);
  });
  return runtime;
}
byId("start").disabled=false;
byId("start").onclick=async()=>{
  const token=++generation;
  controls(true);
  view.parentElement.classList.toggle("sequence",byId("engine").value==="V80");
  view.parentElement.classList.toggle("square",byId("engine").value==="V46");
  byId("start").disabled=true;byId("stop").disabled=false;
  try {
    byId("status").textContent="Waiting for camera permission…";
    const opened=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:960}},audio:false});
    if(token!==generation){opened.getTracks().forEach(t=>t.stop());return;}
    stream=opened;video.srcObject=opened;await video.play();
    if(localMode()){
      const next=sequenceCamera();
      byId("status").textContent=byId("engine").value+" …";
      while(token===generation){
        await next(video,view,()=>token===generation);
        await new Promise(requestAnimationFrame);
      }
      return;
    }
    byId("status").textContent="Loading YOLO…";
    await loadRuntime();
    if(token!==generation)return;
    ort.env.wasm.numThreads=1;
    ort.env.wasm.proxy=true;
    model ??= ort.InferenceSession.create("fabricvision.onnx",{executionProviders:["wasm"]}).catch(e=>{model=null;throw e;});
    const session=await model;
    while(token===generation){await frame(session,token);await new Promise(requestAnimationFrame);}
  } catch(e){if(token===generation)stop(localMode()?bilingual("Check camera permission and start V80 / V46 on this PC, or choose YOLO.","Kiểm tra quyền camera và bật V80 / V46 trên máy này, hoặc chọn YOLO."):"Could not start inspection: "+e.message);}
};
byId("stop").onclick=()=>stop();
addEventListener("pagehide",()=>stop());
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});


