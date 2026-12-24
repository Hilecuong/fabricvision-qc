const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const serve=require("./server.cjs");
const {percentile}=require("../../modules/computer-vision/tracking");
const frames=Number(process.env.SAMPLES||30);
async function benchmark(browser,url,modern){
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  try{
    await p.addInitScript(newMode=>{
      window.samples=[];
      window.historyBoxes=[];
      window.gaps=[];
      let prev=0,start=0;
      function poll(now){
        if(prev && samples.length>0)gaps.push(now-prev);
        prev=now;
        requestAnimationFrame(poll);
      }
      requestAnimationFrame(poll);
      const context=CanvasRenderingContext2D.prototype;
      const draw=context.drawImage;
      if(newMode){
        const original=window.createImageBitmap;
        window.createImageBitmap=function(...args){
          start=performance.now();
          return original.apply(this,args);
        };
      }else{
        context.drawImage=function(...args){
          if(args[0] instanceof HTMLVideoElement)start=performance.now();
          return draw.apply(this,args);
        };
      }
      const clear=context.clearRect;
      context.clearRect=function(...args){
        if(start && this.canvas.id===(newMode?"overlay":"view")){
          const saved=start;start=0;
          queueMicrotask(()=>{
            samples.push(performance.now()-saved);
            historyBoxes.push(newMode?tracker.raw:document.querySelector("#status").innerText);
          });
        }
        return clear.apply(this,args);
      };
      Object.defineProperty(navigator.mediaDevices,"getUserMedia",{value:async()=>{
        const img=new Image();img.src="/samples/hole.jpg";await img.decode();
        const source=document.createElement("canvas");
        source.width=960;source.height=540;
        const ctx=source.getContext("2d");
        const paint=()=>{
          ctx.fillStyle="#727272";ctx.fillRect(0,0,960,540);
          const w=540*img.width/img.height;
          ctx.drawImage(img,(960-w)/2,0,w,540);
        };
        paint();window.paintTimer=setInterval(paint,1000/30);
        return window.cameraStream=source.captureStream(30);
      }});
    },modern);
    await p.goto(url,{timeout:90000});
    await p.click(modern?"#camera":"#start");
    await p.waitForFunction(n=>samples.length>=n||/Could not|unable|denied|timed out|Failed|Try Sample/i.test(document.querySelector("#status").innerText),frames+3,{timeout:120000});
    const data=await p.evaluate(()=>({samples,gaps,status:document.querySelector("#status").innerText,boxes:historyBoxes.at(-1),
      count:document.querySelector("#count")?.innerText,cores:navigator.hardwareConcurrency}));
    assert.ok(data.samples.length>=frames+3,data.status);
    await p.click("#stop");
    assert.equal(await p.evaluate(()=>cameraStream.getTracks()[0].readyState),"ended");
    if(modern)assert.equal(data.count,"0");
    const times=data.samples.slice(3,frames+3);
    return {mode:modern?"worker":"live.html",cores:data.cores,frames,p50:percentile(times,.5),p95:percentile(times,.95),
      paintGapP95:percentile(data.gaps,.95),over50ms:data.gaps.filter(v=>v>50).length,status:data.status,boxes:data.boxes,count:data.count};
  }finally{await p.close()}
}
serve(async base=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    console.log("Headless Chrome",browser.version());
    for(const modern of process.env.REVERSE?[true,false]:[false,true]){
      console.log(await benchmark(browser,base+(modern?"/modules/computer-vision/":"/live.html"),modern));
    }
  }finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
