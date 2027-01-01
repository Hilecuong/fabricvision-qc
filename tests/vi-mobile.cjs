const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const serve=require("./computer-vision/server.cjs");

async function test(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:800}});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
    const text=id=>page.innerText("#"+id);
    const pages=["index.html","live.html","production.html","quality.html","improvement.html",
      ...["bundles","computer-vision","database","digital-twin","production-planning","quality-engineering"].map(m=>"modules/"+m+"/index.html")];
    for(const path of pages){
      await page.goto(base+"/"+path+"?lang=vi",{waitUntil:"domcontentloaded"});
      await page.waitForSelector("html[lang=vi]");
      await page.evaluate(()=>document.querySelectorAll("details").forEach(d=>d.open=true));
      for(const width of [320,360,390,430]){
        await page.setViewportSize({width,height:800});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),path+" "+width);
      }
      if(path==="index.html")assert.match(await text("budget-result"),/có thể bỏ sót khoảng/);
      if(path==="production.html"){
        await page.locator("#caseSteps button").nth(1).tap();
        assert.match(await text("distanceDelta"),/Mỗi ca giảm/);
        await page.tap("#undoCase");
      }
      if(path==="quality.html"){
        await page.tap("#example");
        await page.tap("#create");
        await page.tap("#examplePlan");
        assert.match(await page.inputValue("#correct"),/kim/);
      }
      if(path.includes("/bundles/"))assert.doesNotMatch(await page.innerText("body"),/tiếng Anh/i);
      if(path.includes("/database/")){
        await page.tap("#demo");
        await page.tap("#save");
        await page.waitForSelector("#editor",{state:"hidden"});
        assert.match(await text("notice"),/Đã lưu 8 lượt kiểm/);
      }
      if(path.includes("/digital-twin/")){
        await page.tap("#finish");
        assert.match(await text("note"),/Hết ca, còn thiếu/);
      }
      if(path.includes("/production-planning/")){
        assert.match(await text("detail"),/ngày 1/);
        assert.doesNotMatch(await text("detail"),/Setup|Sew/);
      }
      assert.doesNotMatch(await page.innerText("body"),/\b(defective|threshold|reviews|pieces|per shift|travel per|short after|below target|may pass)\b/i,path);
      console.log("PASS",path);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
(process.argv[2]?test(process.argv[2]):serve(test)).catch(e=>{console.error(e);process.exitCode=1});
