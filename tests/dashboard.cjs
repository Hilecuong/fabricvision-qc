const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");
async function check(base){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  if(!process.env.FV_PAGES)await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
  await page.goto(base+"/?lang=en");
  const hub=page.locator("#dashboard");
  assert.equal(await hub.locator("article").count(),3);
  for(const lang of ["vi","en"]){
   await page.selectOption("#locale",lang);
   await hub.getByText(lang==="vi"?"Thị giác máy tính":"Computer Vision",{exact:true}).waitFor();
   for(const width of [320,390,768,834,1024,1366]){
    await page.setViewportSize({width,height:850});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+width);
    if(process.env.FV_SHOTS && lang==="vi" && [390,1366].includes(width)){
     await page.screenshot({path:process.env.FV_SHOTS+"/hub-"+width+".png"});
    }
   }
   for(const summary of await hub.locator("summary").all())await summary.click();
   assert.equal(await hub.locator(".hub-go").count(),3);
   for(const summary of await hub.locator("summary").all())await summary.click();
  }
  const destinations=await hub.locator("a").evaluateAll(nodes=>nodes.map(a=>a.href));
  assert.equal(destinations.length,17);
  for(const link of destinations){
   const u=new URL(link);
   assert.ok(link.startsWith(base+"/"));
   const res=await page.goto(link,{waitUntil:"domcontentloaded"});
   if(res)assert.equal(res.status(),200,link);
   if(u.hash)await page.locator(u.hash).waitFor({state:"visible"});
   if(!u.pathname.endsWith("/fabricvision-qc/")&&u.pathname!=="/"){
    const back=page.locator('a[href*="#dashboard"]').first();
    assert.ok(await back.isVisible(),link);
   }
  }
  assert.deepEqual(errors,[]);
  console.log("PASS 17 destinations, 3 groups, EN/VI, 6 widths");
 }finally{await browser.close()}
}
if(process.env.FV_PAGES==="1")check("https://hilecuong.github.io/fabricvision-qc").catch(e=>{console.error(e);process.exitCode=1});
else serve(check).catch(e=>{console.error(e);process.exitCode=1});