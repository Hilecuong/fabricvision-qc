const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");
const path=require("node:path"),fs=require("node:fs");

async function verify(base) {
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const width of [1440,900,768,390,320]){
      const p=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce"});
      const errors=[];
      p.on("pageerror",e=>errors.push(e.message));
      p.setDefaultTimeout(5000);
      async function check(name){
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+" "+name);
        if(process.env.FV_SHOTS){
          fs.mkdirSync(process.env.FV_SHOTS,{recursive:true});
          await p.screenshot({path:path.join(process.env.FV_SHOTS,name+"-"+width+".png")});
        }
      }
      await p.goto(base+"/");
      await check("home");
      await p.click("#start-tour");
      await check("hole");
      assert.equal(await p.locator("#boxes .box").count(),1);
      await p.click("#ng");
      assert.ok(await p.isHidden("#next-tour"));
      await p.selectOption("#defect-type","Hole");
      await p.click("#ng");
      await p.click("#next-tour");
      assert.equal(await p.textContent("#sample-name"),"Sample C");
      await p.click("#ok");
      await p.click("#next-tour");
      assert.ok(await p.isVisible("#outcome"));
      assert.equal(await p.textContent("#reviewed-count"),"2 / 3");
      assert.equal(await p.locator("#rechecks button").count(),1);
      await check("report");
      await p.click("#rechecks button");
      await p.click("#start-tour");
      await p.click("#exit-tour");
      assert.equal(await p.textContent("#reviewed-count"),"2 / 3");
      await p.click('a[href="#tools"]');
      await p.click(".modules summary");
      await check("tools");
      assert.deepEqual(errors,[]);
      await p.close();
      console.log("PASS guided demo",width);
    }
  } finally {await browser.close()}
}
(process.argv[2]?verify(process.argv[2]):serve(verify)).catch(e=>{console.error(e);process.exitCode=1});
