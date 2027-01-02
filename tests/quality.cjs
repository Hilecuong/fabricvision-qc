const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

async function test(page) {
  const errors = [];
  page.on("pageerror", e => {errors.push(e.message); console.error(e.message);});
  page.setDefaultTimeout(7000);
  const home = process.argv[2] || pathToFileURL(path.resolve(__dirname, "../index.html")).href;
  await page.goto(home);
  await page.click('a[href="quality.html"]:visible');
  await page.waitForURL("**/quality.html",{waitUntil:"load"});
  const read = id => page.textContent("#"+id);
  assert.equal(await read("signals"),"1");
  assert.match(await read("reading"),/L08.*24\/300.*8.00%.*5.95%/);
  if(process.env.CAPTURE) await page.screenshot({path:process.env.CAPTURE,fullPage:true});
  await page.click('#chart [data-lot="2"]');
  assert.match(await read("reading"),/L03/);
  await page.click("#next");
  await page.click("#investigate");
  await page.click("#example");
  await page.click("#create");
  assert.ok(await page.isDisabled("#size"));
  await page.click("#examplePlan");
  for(const repeat of [1,0]) {
    await page.click("#actionForm button:first-child");
    await page.fill("#checked","100");
    await page.fill("#repeat",String(repeat));
    await page.fill("#evidence","Sample follow-up on line 1");
    await page.click("#verifyForm button");
    assert.ok((await read("status")).endsWith(repeat ? "Revise":"Closed"));
  }
  await page.reload();
  assert.equal(await read("closed"),"1 closed");
  assert.equal(await page.locator("#history article").count(),5);
  const ready = page.waitForEvent("download");
  await page.click("#export");
  const file = await ready;
  assert.ok((await require("node:fs/promises").stat(await file.path())).size > 2000);
  if (process.env.REPORT) await file.saveAs(process.env.REPORT);
  await page.click("#addLot");
  await page.fill("#failed","301");
  await page.click("#saveLot");
  assert.equal(await read("lotCount"),"12 lots");
  await page.fill("#failed","0");
  await page.click("#saveLot");
  assert.ok(await page.isDisabled("#investigate"));
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:820});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow "+width);
  }
  page.once("dialog", d=>d.accept());
  await page.click("#reset");
  assert.equal(await read("closed"),"0 closed");
  await page.goto(new URL("production.html",home).href);
  await page.click("#sendQuality");
  await page.waitForURL("**/quality.html",{waitUntil:"load"});
  assert.match(await read("reading"),/L13.*18\/574/);
  assert.deepEqual(errors,[]);
  console.log("SPC, lot validation, NCR, CAPA revision and closure, export, mobile and Production transfer passed.");
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try { await test(await browser.newPage()); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
