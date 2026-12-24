const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./server.cjs");
serve(async base=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const p=await browser.newPage();
    await p.addInitScript(()=>{
      Object.defineProperty(navigator.mediaDevices,"getUserMedia",{value:async()=>{
        const img=new Image();img.src="/samples/hole.jpg";await img.decode();
        const source=document.createElement("canvas");source.width=960;source.height=540;
        const ctx=source.getContext("2d"),width=540*img.width/img.height;
        const start=performance.now();
        function paint(){
          // Only the central bright mark traverses the band. Outer marks stay on their sides.
          const offset=Math.min(1,(performance.now()-start)/10000)*110-45;
          ctx.fillStyle="#727272";ctx.fillRect(0,0,960,540);
          ctx.drawImage(img,480-width/2+offset,0,width,540);
        }
        paint();setInterval(paint,40);
        return source.captureStream(25);
      }});
    });
    await p.goto(base+"/modules/computer-vision/");
    await p.click("#camera");
    await p.waitForFunction(()=>document.querySelector("#n").textContent!=="0"||document.querySelector("#status").classList.contains("error"),null,{timeout:70000});
    assert.equal(await p.locator("#status.error").count(),0,await p.innerText("#status"));
    await p.waitForTimeout(11500);
    console.log(await p.evaluate(()=>({status:document.querySelector("#status").textContent,raw:tracker.raw,
      count:tracker.count,events:tracker.events,updates:session.samples.length,p95:Vision.percentile(session.samples,.95)})));
    await p.click("#stop");
  }finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
