const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

async function test(page) {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  const home = pathToFileURL(path.resolve(__dirname, "../index.html")).href;
  await page.goto(process.argv[2] || home);
  await page.click('a[href="production.html"]');
  await page.waitForURL("**/production.html", {waitUntil:"load"});
  const text = id => page.textContent("#" + id);
  assert.equal(await text("capacity"), "75 pcs/h");
  assert.equal(await text("efficiency"), "79.6%");
  assert.equal(await text("output"), "556");
  const winner = () => page.textContent(".plan.best h3");
  assert.equal(await winner(), "Rebalance");
  assert.deepEqual(await page.locator(".plan strong").allTextContents(), ["556", "668", "668"]);
  assert.match(await text("options"), /11 short after OT limit/);
  await page.fill("#maxMove","0");
  assert.equal(await winner(), "Parallel station");
  await page.fill("#otLimit","70");
  assert.equal(await winner(), "Current line");
  await page.fill("#downtime","480");
  assert.equal(await page.locator(".best").count(), 0);
  assert.match(await text("recommend"), /No option/);
  await page.click("#reset");
  await page.fill("#move", "3");
  await page.click("#tryMove");
  assert.equal(await page.inputValue("#move"), "8");
  assert.equal(await page.inputValue("#cycle1"), "48");
  if (process.env.CAPTURE) await page.screenshot({path:process.env.CAPTURE,fullPage:true});
  await page.click("#apply");
  assert.equal(await text("capacity"), "90 pcs/h");
  assert.equal(await text("efficiency"), "95.5%");
  assert.equal(await winner(), "Current line");
  assert.ok(await page.isDisabled("#tryMove"));
  assert.equal(await page.locator(".slow").count(), 3);
  assert.equal(await text("output"), "556");
  await page.click("#undo");
  assert.equal(await text("capacity"), "75 pcs/h");
  await page.fill("#move","48");
  assert.ok(await page.isDisabled("#apply"));
  await page.fill("#move","8");
  await page.fill("#rating","110");
  assert.match(await text("standard"), /53.13/);
  await page.click("#useTime");
  assert.equal(await page.inputValue("#cycle1"), "53.1");
  await page.click("#undo");
  await page.fill("#target","0");
  assert.ok(await page.isDisabled("#export"));
  await page.fill("#target","500");
  await page.fill("#hour0","10");
  assert.equal(await text("attain"), "100%");
  await page.fill("#newRate","10");
  assert.match(await text("savings"), /increase/);
  for (let i=0; i<8; i++) await page.fill("#hour"+i, "0");
  await page.fill("#failed","0");
  assert.match(await text("quality"), /unavailable/);
  assert.equal(await page.locator(".plan").count(), 0);
  assert.doesNotMatch(await page.innerText("main"), /NaN|Infinity/);
  await page.click("#reset");
  assert.equal(await text("output"), "556");
  const ready = page.waitForEvent("download");
  await page.click("#export");
  const file = await ready;
  assert.ok((await require("node:fs/promises").stat(await file.path())).size > 2000);
  if (process.env.REPORT) await file.saveAs(process.env.REPORT);
  for (const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:820});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow "+width);
  }
  assert.deepEqual(errors, []);
  console.log("Dashboard, transfers, time study, rework, validation, export and responsive layout passed.");
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try { await test(await browser.newPage()); }
  finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1;});
