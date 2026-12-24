"use strict";
// Keep the same WASM runtime as live.html. Only compact box results go back.
const dist="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
let session;
const plane=640*640, rgb=new Float32Array(plane*3);
const canvas=new OffscreenCanvas(640,640);
const ctx=canvas.getContext("2d",{willReadFrequently:true});
async function init(){
  importScripts("tracking.js",dist+"ort.min.js");
  ort.env.wasm.wasmPaths=dist;
  ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||1):1;
  ort.env.wasm.proxy=false;
  session=await ort.InferenceSession.create(new URL("../../fabricvision.onnx",self.location.href).href,{executionProviders:["wasm"]});
  postMessage({type:"ready",threads:ort.env.wasm.numThreads});
}
async function detect({bitmap,zoom,cut}){
  try{
    const {width,height}=bitmap;
    const g=Vision.geometry(width,height,zoom);
    const sw=width/zoom,sh=height/zoom;
    ctx.fillStyle="#727272";
    ctx.fillRect(0,0,640,640);
    ctx.drawImage(bitmap,(width-sw)/2,(height-sh)/2,sw,sh,g.dx,g.dy,g.w,g.h);
    const bytes=ctx.getImageData(0,0,640,640).data;
    for(let i=0;i<plane;i++){
      rgb[i]=bytes[4*i]/255;
      rgb[i+plane]=bytes[4*i+1]/255;
      rgb[i+2*plane]=bytes[4*i+2]/255;
    }
    const input=new ort.Tensor("float32",rgb,[1,3,640,640]);
    const result=await session.run({[session.inputNames[0]]:input});
    const output=result[session.outputNames[0]];
    const boxes=Vision.decode(output,g,cut);
    postMessage({type:"result",boxes,dims:output.dims});
  }finally{bitmap.close()}
}
onmessage=async({data})=>{
  try{
    if(data.type==="init")await init();
    else await detect(data);
  }catch(e){postMessage({type:"error",message:e.message})}
};
