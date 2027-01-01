const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");
async function test(base){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const [width,lang] of [[320,"vi"],[390,"en"],[768,"vi"],[1366,"en"]]){
   const p=await browser.newPage({viewport:{width,height:820},isMobile:width<500,hasTouch:width<500});
   p.setDefaultTimeout(9000);
   const errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   p.on("request",r=>{if(r.url().includes(".supabase.co"))errors.push("Demo contacted backend")});
   const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
   await p.goto(base+"/?lang="+lang,{waitUntil:"domcontentloaded"});
   await p.locator('a[href="modules/operations/"]').click();
   await p.waitForLoadState("domcontentloaded");
   await p.waitForSelector("#demo");
   assert.equal(await p.getAttribute("html","lang"),lang);
   await fits();
   await p.click("#demo");
   await p.click("#alerts button");
   await fits();
   await p.click(".recheck");
   await p.click(".release");
   assert.match(await p.innerText("#title"),/Cutting|Cắt/);
   assert.match(await p.innerText("#stats"),/87.5%/);
   assert.equal(await p.locator("#alerts button").count(),0);
   await p.click("#refresh");
   await p.waitForSelector("#alerts button");
   await p.click("#lang");
   await fits();
   assert.deepEqual(errors,[]);
   await p.close();
   console.log("PASS demo",width,lang);
  }
 }finally{await browser.close()}
}
if(process.env.FV_PAGES==="1")test("https://hilecuong.github.io/fabricvision-qc").catch(e=>{console.error(e.message);process.exitCode=1});
else serve(test).catch(e=>{console.error(e.message);process.exitCode=1});