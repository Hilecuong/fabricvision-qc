"use strict";
const liveId=id=>document.getElementById(id);
const bilingual=(en,vi)=>document.documentElement.lang==="vi"?vi:en;
const localMode=()=>liveId("engine").value!=="YOLO";
const bundle=new URLSearchParams(location.search).get("bundle");
const embedded=parent!==window && /^B\d{3}$/.test(bundle);
const reviewButton=liveId("useFrame");
let evidence=null;

function clearEvidence(){
  evidence=null;
  reviewButton.disabled=true;
  liveId("summary").textContent="";
}
function regionText(count){
  return count+bilingual(count===1?" suggested region":" suggested regions"," vùng nghi lỗ");
}
function recordFrame(count,threshold,engine){
  evidence={engine,count,threshold,at:Date.now()};
  reviewButton.disabled=false;
  liveId("summary").textContent=engine+" · "+regionText(count);
}
if(embedded){
  liveId("handoff").hidden=false;
  liveId("code").textContent=bundle;
  reviewButton.onclick=()=>{
    if(evidence && Date.now()-evidence.at<10000)
      parent.postMessage({type:"fv-hole",bundle,evidence},location.origin);
    else clearEvidence();
  };
}
function controls(running){
  liveId("engine").disabled=running;
  for(const id of ["zoom","pattern","cut"])liveId(id).disabled=localMode();
  liveId("v80Help").hidden=liveId("engine").value!=="V80";
  liveId("v46Help").hidden=liveId("engine").value!=="V46";
}
if(new URLSearchParams(location.search).get("engine")==="V80")liveId("engine").value="V80";
liveId("engine").onchange=()=>{controls(false);clearEvidence()};
controls(false);

function sequenceCamera(){
  const canvas=document.createElement("canvas");
  const square=liveId("engine").value==="V46";
  const w=square?256:800,h=square?256:640;
  canvas.width=w;canvas.height=h;
  const context=canvas.getContext("2d",{willReadFrequently:true});
  const clip=crypto.randomUUID().replaceAll("-","");
  const frames=new Map();
  let index=0;
  return async function(video,view,active){
    const width=Math.min(video.videoWidth,video.videoHeight*w/h),height=width*h/w;
    context.drawImage(video,(video.videoWidth-width)/2,(video.videoHeight-height)/2,width,height,0,0,w,h);
    const frame=context.getImageData(0,0,w,h),gray=new Uint8Array(w*h);
    for(let i=0;i<gray.length;i++){
      const j=i*4;
      gray[i]=Math.round(.299*frame.data[j]+.587*frame.data[j+1]+.114*frame.data[j+2]);
    }
    if(!square)frames.set(++index,frame);
    if(frames.size>16)throw Error("V80 sync");
    const response=await fetch("http://127.0.0.1:8765/"+(square?"pattern/":"hole/")+clip,{
      method:"POST",headers:{"Content-Type":"application/octet-stream"},body:gray,
      credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal:AbortSignal.timeout(5000)
    });
    if(!response.ok)throw Error("V80 "+response.status);
    const result=await response.json();
    if(!active())return;
    if(square && result.boxes===null){
      view.width=w;
      clearEvidence();
      liveId("status").textContent=bilingual("Unsupported pattern · Check manually","Họa tiết chưa hỗ trợ · Kiểm thủ công");
      return;
    }
    const rows=square?[result]:result;
    if(!rows.length)return;
    // Present the strongest evidence in this batch on its own source frame.
    const row=rows.reduce((a,b)=>a.boxes.length>b.boxes.length?a:b);
    view.width=w;view.height=h;
    const ctx=view.getContext("2d");
    ctx.putImageData(square?frame:frames.get(row.id),0,0);
    for(const r of rows)frames.delete(r.id);
    ctx.strokeStyle="#caff66";ctx.lineWidth=3;
    for(const [x,y,r,b] of row.boxes)ctx.strokeRect(x,y,r-x,b-y);
    const mode=square?"V46":"V80";
    recordFrame(row.boxes.length,null,mode);
    liveId("status").textContent=mode+" · "+regionText(row.boxes.length);
  };
}
