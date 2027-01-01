const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const path=require("node:path"),fs=require("node:fs"),os=require("node:os");
const serve=require("./server.cjs");

serve(async base=>{
  const out=process.env.FV_SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),"fv-camera-"));
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const p=await browser.newPage();
    const errors=[];
    p.setDefaultTimeout(5000);
    p.on("pageerror",e=>errors.push(e.message));
    p.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
    await p.addInitScript(()=>{
      window.streams=[];
      window.mode="deny";
      window.inflight=0;
      window.peak=0;
      const c=document.createElement("canvas");c.width=400;c.height=300;
      const ctx=c.getContext("2d");
      setInterval(()=>ctx.fillRect(0,0,400,300),40);
      Object.defineProperty(navigator.mediaDevices,"getUserMedia",{value:async()=>{
        if(mode==="deny")throw new DOMException("No","NotAllowedError");
        const stream=c.captureStream(25);
        streams.push(stream);
        if(mode==="slow")await new Promise(resolve=>setTimeout(resolve,200));
        return stream;
      }});
      window.Worker=class{
        postMessage(msg){
          if(msg.type==="init"){
            setTimeout(()=>this.onmessage({data:mode==="error"?{type:"error",message:"Model offline"}:{type:"ready",threads:1}}),10);
            return;
          }
          msg.bitmap.close();
          peak=Math.max(peak,++inflight);
          setTimeout(()=>{
            inflight--;
            this.onmessage({data:{type:"result",boxes:[{x:.4,y:.3,w:.08,h:.08,score:.9}]}});
          },100);
        }
        terminate(){}
      };
    });
    await p.goto(base+"/modules/computer-vision/");
    const click=id=>p.click("#"+id);
    const value=id=>p.innerText("#"+id);
    const wait=pattern=>p.waitForFunction(text=>document.querySelector("#status").innerText.includes(text),pattern);
    assert.equal(await p.getAttribute("nav a","href"),"../../index.html#dashboard");
    await p.focus("#step");await p.keyboard.press("Enter");
    assert.equal(await value("elapsed"),"0.1 s");
    await click("play");await p.waitForTimeout(240);await click("play");
    const paused=await value("elapsed");await p.waitForTimeout(180);assert.equal(await value("elapsed"),paused);
    await click("reset");
    await p.evaluate(()=>{for(let i=0;i<43;i++)document.querySelector("#step").click()});
    assert.equal(await value("count"),"2");
    for(const [width,height] of [[1440,900],[1366,768],[768,1024],[390,844],[320,640]]){
      await p.setViewportSize({width,height});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width===1440||width===390)await p.screenshot({path:path.join(out,"camera-"+width+".png"),fullPage:true});
    }
    await p.selectOption("#direction","-1");
    assert.equal(await value("count"),"0");
    await p.evaluate(()=>{for(let i=0;i<66;i++)document.querySelector("#step").click()});
    assert.equal(await value("boxes"),"104");
    assert.equal(await value("count"),"2");
    await click("camera");await wait("denied");
    await p.evaluate(()=>window.mode="error");await click("camera");await wait("offline");
    await p.evaluate(()=>window.mode="slow");await click("camera");await wait("permission");
    await click("demo");await p.waitForTimeout(280);
    assert.ok(await p.evaluate(()=>streams.every(s=>!s.active)));
    await p.evaluate(()=>window.mode="allow");
    await click("camera");
    await p.waitForFunction(()=>Number(document.querySelector("#n").textContent)>=4);
    assert.equal(await value("active"),"1");
    assert.equal(await p.evaluate(()=>peak),1);
    assert.equal(await p.evaluate(()=>document.querySelector("#overlay").width),400);
    await click("zoom");
    assert.equal(await value("count"),"0");
    await click("stop");await p.waitForTimeout(160);
    assert.ok(await p.evaluate(()=>streams.every(s=>!s.active)));
    await click("camera");await wait("YOLO");
    await p.evaluate(()=>{
      Object.defineProperty(document,"hidden",{value:true,configurable:true});
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    await wait("Tab hidden");
    assert.ok(await p.evaluate(()=>streams.every(s=>!s.active)));
    await click("demo");
    const data=await require("./video.cjs")(p);
    await p.setInputFiles("#file",{name:"trial.webm",mimeType:"video/webm",buffer:data});
    try{await wait("Video complete")}catch(e){
      console.error(errors,await value("status"),await p.evaluate(()=>[video.currentTime,video.duration,video.readyState,video.ended]));
      throw e;
    }
    assert.ok(Number(await value("n"))>0);
    assert.equal(await p.evaluate(()=>document.querySelector("video").hasAttribute("src")),false);
    assert.deepEqual(errors,[]);
    console.log("PASS scripted replay, 5 widths, mock detector, denial, slow permission, switch, camera stop, visibility, local WebM",out);
  }finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
