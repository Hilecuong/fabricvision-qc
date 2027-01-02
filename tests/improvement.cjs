const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const path = require("node:path");
const {pathToFileURL} = require("node:url");

async function test(page) {
  const home = process.argv[2] || pathToFileURL(path.resolve(__dirname,"../index.html")).href;
  const errors = [];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  page.setDefaultTimeout(7000);
  const read = id=>page.textContent("#"+id);
  await page.goto(home);
  await page.click('a[href="improvement.html"]:visible');
  await page.waitForURL("**/improvement.html",{waitUntil:"load"});
  assert.equal(await read("oeeNow"),"74.1%");
  assert.equal(await read("forecast"),"556");
  assert.match(await read("priority"),/53.3%/);
  await page.click("#trial");
  assert.equal(await read("forecast"),"584");
  assert.equal(await read("gap"),"56 short of target");
  assert.match(await read("money"),/600,000 VND.*300%.*3 months/);
  assert.equal(await page.isDisabled("#move3"),true);
  assert.match(await read("sheet"),/No trial results/);
  if(process.env.CAPTURE) {
    await page.screenshot({fullPage:true,path:"../tmp/improvement.png"});
    await page.pdf({path:"../output/FabricVision-A3.pdf",preferCSSPageSize:true,printBackground:true});
  }
  const download = page.waitForEvent("download");
  await page.click("#export");
  const file = await download;
  assert.ok((await require("node:fs/promises").stat(await file.path())).size>3000);
  if(process.env.CAPTURE) await file.saveAs("../output/FabricVision-Kaizen.xlsx");
  await page.fill("#share","0");
  assert.match(await read("money"),/-360,000 VND.*N\/A/);
  await page.fill("#investment","0");
  assert.match(await read("money"),/ROI.*N\/A/);
  await page.uncheck("#move0");
  assert.equal(await read("saved"),"12 min");
  await page.fill("#loss0","45");
  assert.match(await read("priority"),/^Machine fault/);
  await page.fill("#cycle","90");
  assert.ok(await page.isDisabled("#export"));
  assert.equal(await read("forecast"),"—");
  await page.fill("#loss1","480");
  assert.match(await read("warning"),/Stop minutes/);
  await page.click("#reset");
  await page.fill("#failed","0");
  await page.fill("#good","0");
  assert.match(await read("factors"),/QualityN\/A/);
  await page.fill("#breaks","420");
  assert.equal(await read("forecast"),"N/A");
  await page.click("#reset");
  await page.selectOption("#stage","Reviewed");
  assert.ok(await page.isDisabled("#print"));
  await page.fill("#evidence","<img src=x> trial");
  assert.equal(await page.locator("#sheet img").count(),0);
  assert.ok(await page.isEnabled("#print"));
  for (const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:840});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow "+width);
  }
  await page.goto(new URL("production.html",home).href);
  await page.fill("#target","620");
  await page.fill("#failed","12");
  await page.click("#sendOee");
  await page.waitForURL("**/improvement.html?*",{waitUntil:"load"});
  assert.equal(await page.inputValue("#target"),"620");
  assert.equal(await page.inputValue("#failed"),"12");
  assert.equal(await read("output"),"556");
  assert.deepEqual(errors,[]);
  console.log("Management, OEE, downtime, SMED, ROI, A3, export, validation, mobile and production link passed.");
}
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {await test(await browser.newPage());} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
