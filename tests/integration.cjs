const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");

async function test(base) {
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.goto(base+"/");
    const tools=page.locator(".modules a");
    await page.click(".modules summary");
    assert.equal(await tools.count(),6);
    const links=await tools.evaluateAll(nodes=>nodes.map(a=>a.href));
    for(const url of links){
      assert.ok(url.startsWith(base+"/modules/"));
      assert.equal((await page.goto(url)).status(),200);
      await page.waitForSelector("h1");
      for(const width of [1440,768,390]){
        await page.setViewportSize({width,height:900});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),url+" "+width);
      }
      await page.click('nav a[href="../../index.html#dashboard"]');
      await page.waitForURL(base+"/index.html#dashboard");
      await page.waitForSelector("#dashboard .hub-go");
    }
    await page.click(".modules summary");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click("#ok");
    await page.click("#to-register");
    await page.waitForSelector("#body [name=lot]");
    assert.equal(await page.inputValue("#body [name=lot]"),"DEMO-01");
    await page.click("#save");
    await page.waitForSelector("#send-spc:enabled");
    await page.reload();
    await page.waitForSelector("#send-spc:enabled");
    await page.selectOption("#qc","OK");
    assert.ok(await page.isDisabled("#send-spc"));
    await page.selectOption("#qc","");
    await page.click("#send-spc");
    await page.waitForURL("**/quality.html");
    assert.equal(await page.inputValue("#size"),"1");
    assert.equal(await page.inputValue("#failed"),"0");
    assert.equal(await page.inputValue("#lot"),"-1");
    await page.click("#saveLot");
    assert.match(await page.textContent("#reading"),/L13.*0\/1/);
    await page.selectOption("#lot","7");
    assert.match(await page.textContent("#reading"),/24\/300/);
    await page.click('a[href*="quality-engineering"]');
    await page.click("#try");
    assert.match(await page.textContent("#rpn"),/160.*80/);
    assert.deepEqual(errors,[]);
    console.log("PASS: six tools, responsive pages, review to register to SPC, L08 unchanged, FMEA",base);
  } finally {await browser.close()}
}
(process.argv[2]?test(process.argv[2]):serve(test)).catch(e=>{console.error(e);process.exitCode=1});
