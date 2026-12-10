"use strict";
const byId = id => document.getElementById(id);
const video = byId("camera"), view = byId("view"), ctx = view.getContext("2d");
const input = document.createElement("canvas");
input.width = input.height = 640;
const prep = input.getContext("2d", {willReadFrequently:true});
const names = ["Needle mark","Hole","Missing yarn","Stain"];
let generation = 0, model, stream;
byId("cut").oninput = () => byId("value").value = byId("cut").value;
function stop(message = "Camera stopped") {
  generation++;
  if (stream) stream.getTracks().forEach(track => track.stop());
  stream = null;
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
async function frame(session, token) {
  const width = video.videoWidth, height = video.videoHeight;
  if (!width || !height) throw Error("No camera frame available");
  if (view.width !== width || view.height !== height) { view.width=width; view.height=height; }
  const scale=Math.min(640/width,640/height), w=Math.round(width*scale), h=Math.round(height*scale);
  const dx=Math.floor((640-w)/2), dy=Math.floor((640-h)/2);
  prep.fillStyle="#727272"; prep.fillRect(0,0,640,640); prep.drawImage(video,dx,dy,w,h);
  const pixels=prep.getImageData(0,0,640,640).data, plane=640*640, rgb=new Float32Array(3*plane);
  for(let i=0;i<plane;i++) for(let c=0;c<3;c++) rgb[c*plane+i]=pixels[4*i+c]/255;
  const result=await session.run({[session.inputNames[0]]:new ort.Tensor("float32",rgb,[1,3,640,640])});
  if(token!==generation) return;
  const output=result[session.outputNames[0]], n=output.dims[2], data=output.data, boxes=[];
  for(let i=0;i<n;i++) {
    let cls=0;
    for(let c=1;c<4;c++) if(data[(4+c)*n+i]>data[(4+cls)*n+i]) cls=c;
    const score=data[(4+cls)*n+i]; if(score<Number(byId("cut").value)) continue;
    const bw=data[2*n+i], bh=data[3*n+i], x=data[i]-bw/2,y=data[n+i]-bh/2;
    boxes.push({cls,score,x,y,right:x+bw,bottom:y+bh,area:bw*bh});
  }
  const kept=[];
  for(const b of boxes.sort((a,b)=>b.score-a.score)) {
    if(!kept.some(a=>a.cls===b.cls && overlap(a,b)>.70)) kept.push(b);
    if(kept.length===300) break;
  }
  ctx.drawImage(input,dx,dy,w,h,0,0,width,height);
  ctx.strokeStyle="#caff66";ctx.fillStyle="#caff66";ctx.lineWidth=3;ctx.font="bold 16px sans-serif";
  for(const b of kept) {
    const x=(b.x-dx)*width/w,y=(b.y-dy)*height/h;
    ctx.strokeRect(x,y,(b.right-b.x)*width/w,(b.bottom-b.y)*height/h);
    ctx.fillText(names[b.cls]+" "+Math.round(100*b.score)+"%",Math.max(0,x),Math.max(18,y-3));
  }
  byId("status").textContent="Live · "+kept.length+" suggested regions";
}
byId("start").onclick=async()=>{
  const token=++generation;
  byId("start").disabled=true;byId("stop").disabled=false;
  try {
    byId("status").textContent="Waiting for camera permission…";
    const opened=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:960}},audio:false});
    if(token!==generation){opened.getTracks().forEach(t=>t.stop());return;}
    stream=opened;video.srcObject=opened;await video.play();
    byId("status").textContent="Loading YOLO…";
    ort.env.wasm.numThreads=1;
    model ??= ort.InferenceSession.create("fabricvision.onnx",{executionProviders:["wasm"]}).catch(e=>{model=null;throw e;});
    const session=await model;
    while(token===generation){await frame(session,token);await new Promise(requestAnimationFrame);}
  } catch(e){if(token===generation)stop("Could not start inspection: "+e.message);}
};
byId("stop").onclick=()=>stop();
addEventListener("pagehide",()=>stop());
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
