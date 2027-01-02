const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {resolve}=require("node:path");

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for (const [width,lang] of [[390,"vi"],[1280,"en"]]) {
      const page=await browser.newPage({viewport:{width,height:840},reducedMotion:"reduce"});
      page.setDefaultTimeout(5000);
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      const url=process.argv[2]||pathToFileURL(resolve("index.html")).href;
      await page.goto(url+"?lang="+lang+"#inspection");
      const rows=page.locator("#pareto-rows tr");
      const samples=page.locator(".sample");
      assert.equal(await samples.count(),9);
      await page.click("#preview-pareto");
      assert.deepEqual(await rows.locator("td:nth-child(2)").allTextContents(),["3","2","1","1"]);
      assert.match(await rows.last().locator("td:last-child").textContent(),/100/);
      assert.equal(await page.textContent("#ng-count"),"0");
      console.log(lang,await rows.locator("td:first-child").allTextContents(),await page.locator("#defect-type option").allTextContents());
      if(lang==="vi")assert.match(await rows.first().textContent(),/Vết bẩn/);
      const ready=page.waitForEvent("download");
      await page.click("#pareto-excel");
      const download=await ready;
      assert.match(download.suggestedFilename(),/Example-Pareto/);
      assert.equal(await download.failure(),null);
      for(const [i,kind] of [[3,"Stain"],[6,"Missing yarn"],[8,"Needle mark"],[0,"Hole"]]){
        await samples.nth(i).click();
        await page.locator("#sample-image").evaluate(img=>img.decode());
        if(i===3) assert.match(await page.textContent("#detections"),/98/);
        if(i===6){
          await page.click("#reference summary");
          await page.waitForSelector("#ref-box div");
          assert.equal(await page.locator("#boxes .box").count(),0);
        }
        await page.selectOption("#defect-type",kind);
        await page.click("#ng");
      }
      assert.equal(await rows.count(),4);
      assert.equal(await page.textContent("#ng-count"),"4");
      await page.click("#ok");
      assert.equal(await rows.count(),3);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
