const {chromium}=require("playwright");
const assert=require("node:assert/strict");
async function test(base){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const width of [390,768]){
   const p=await browser.newPage({viewport:{width,height:900},hasTouch:true,isMobile:true});
   const errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   await p.goto(base+"/",{timeout:60000});
   if(!process.env.FV_PAGES)await p.evaluate(()=>navigator.serviceWorker.register("./dashboard-sw.js"));
   await p.evaluate(()=>navigator.serviceWorker.ready.then(r=>r.scope));
   await p.waitForFunction(async()=>{
    const name=(await caches.keys()).find(k=>k.startsWith('fabricvision-home-'));
    return name && (await (await caches.open(name)).keys()).length===4;
   },null,{timeout:15000});
   const urls=await p.evaluate(async()=>{
    const cache=await caches.open((await caches.keys()).find(k=>k.startsWith("fabricvision-home-")));
    return (await cache.keys()).map(r=>r.url);
   });
   assert.equal(urls.length,4);
   assert.ok(urls.every(u=>u.startsWith(base+"/samples/")||u===base+"/index.html"));
   for(const mode of ["return","offline"]){
    await p.context().setOffline(mode==="offline");
    await p.goto("about:blank");
    const res=await p.goto(base+"/?lang=vi#dashboard",{waitUntil:"domcontentloaded"});
    assert.ok(res.fromServiceWorker());
    const elapsed=await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(Math.round(performance.now()))))));
    assert.equal(await p.getAttribute("html","lang"),"vi");
    await p.locator(".hub-go").first().tap();
    await p.tap("#start-tour");
    await p.waitForSelector("#tour:not([hidden])");
    console.log(width,mode,elapsed,"ms");
   }
   assert.deepEqual(errors,[]);
   await p.close();
  }
 }finally{await browser.close()}
}
const run=process.env.FV_PAGES?test("https://hilecuong.github.io/fabricvision-qc"):require("./computer-vision/server.cjs")(test);
run.catch(e=>{console.error(e);process.exitCode=1});
