const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

async function test(page) {
  const errors = [];
  page.on("pageerror", e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(process.argv[2] || pathToFileURL(path.resolve(__dirname,"../production.html")).href);
  await page.click('a[href="#coverage"]');
  const impact = () => page.textContent("#staffImpact");
  const selected = () => page.locator("#skills .assigned").count();
  assert.match(await impact(),/480 gross.*120 fewer/);
  assert.equal(await selected(),5);
  if (process.env.CAPTURE) await page.locator("#coverage").screenshot({path:process.env.CAPTURE});
  for(const preset of ["fullTeam","trained"]) {
    await page.click("#"+preset);
    assert.match(await impact(),/600 gross/);
    assert.equal(await selected(),5);
    assert.equal(await page.textContent("#output"),"556");
  }
  await page.selectOption("#skill5-1","90");
  assert.match(await impact(),/540 gross/);
  await page.click("#absence");
  await page.selectOption("#available5","0");
  assert.match(await impact(),/No complete/);
  assert.equal(await selected(),0);
  await page.click("#absence");
  await page.selectOption("#skill5-0","0");
  assert.match(await impact(),/same operator/);
  await page.selectOption("#skill0-1","0");
  assert.match(await impact(),/No qualified cover for Collar/);
  await page.click("#reset");
  assert.match(await impact(),/480 gross/);
  await page.fill("#cycle1","40");
  assert.match(await impact(),/576 gross/);
  await page.fill("#cycle1","");
  assert.ok(await page.isDisabled("#staffExport"));
  await page.click("#reset");
  const ready = page.waitForEvent("download");
  await page.click("#staffExport");
  const file = await ready;
  if(process.env.REPORT) await file.saveAs(process.env.REPORT);
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:820});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow "+width);
  }
  assert.deepEqual(errors,[]);
  console.log("Staffing scenarios, skill conflicts, station changes, reset, export and mobile passed.");
}
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try { await test(await browser.newPage()); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
