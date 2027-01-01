const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {example,step,totals,waiting,allowed,queues,transfers}=require("../modules/bundles/flow");
const serve=require("./computer-vision/server.cjs");
const data=example(), b=data.rows[2];
assert.equal(waiting(data.rows[1],data.time),45);
assert.equal(totals(data).wip+totals(data).done,1000);
step(b,631,"Hold","Hole");
assert.throws(()=>step(b,632,"Send"));
step(b,632,"Rework","Repaired");
assert.throws(()=>step(b,633,"Send"));
step(b,633,"Fail again","Hole");
step(b,634,"Rework","Replaced");
step(b,635,"Release");
assert.ok(totals(data).yield<100);
while(allowed(b).length)step(b,b.events.at(-1).time+1,allowed(b)[0]);
assert.equal(b.status,"Completed");
assert.equal(totals(data).done,225);
const shift=example();
const printing=()=>queues(transfers(shift))[1];
assert.equal(printing().open.length,4);
assert.equal(printing().delayed,4);
assert.equal(printing().mean,5);
assert.equal(printing().lateReceipts,0);
step(shift.rows[1],++shift.time,"Receive");
assert.equal(printing().open.length,3);
assert.equal(printing().lateReceipts,1);
assert.equal(printing().mean,(28*5+46)/29);
assert.equal(printing().open[0].id,"B012");
assert.equal(queues([])[0].mean,null);

async function check(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:970}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(20000);
    const click=text=>page.getByRole("button",{name:text,exact:true}).click();
    await page.goto(base+"/");
    await page.selectOption("#defect-type",{index:1});
    await page.click("#ng");
    await page.click("#bundle-link");
    await click("Apply NG to B003");
    await page.reload();
    assert.match(await page.innerText("#action"),/NCR-B003-1/);
    assert.match(await page.innerText("#history"),/Sample A/);
    assert.equal(await page.locator("#action").getByText("Send to Cutting").count(),0);
    await click("Record rework");
    await click("Recheck OK · Release");
    await click("Send to Cutting");
    await page.click("#advance");
    await page.click("#advance");
    assert.match(await page.innerText("#badge"),/Delayed/);
    await click("Confirm receipt");
    assert.match(await page.innerText("#history"),/31 min · Late receipt/);
    assert.match(await page.innerText("#queue"),/1\/33 late receipts/);
    await page.click("#qr");
    const png=await page.locator("#big svg").screenshot();
    await click("Close");
    await page.click("#rows button");
    // Select an image before the QR library finishes loading.
    await page.route("**/vendor/jsQR.js",async route=>{
      await new Promise(resolve=>setTimeout(resolve,900));
      await route.continue();
    });
    await page.click("#scan");
    await page.setInputFiles("#image",{name:"qr.png",mimeType:"image/png",buffer:png});
    await page.waitForSelector("#reader",{state:"hidden"});
    assert.match(await page.innerText("#selected"),/B003/);
    await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=480;
      const ctx=canvas.getContext("2d");
      const img=new Image();
      img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(document.querySelector("#big svg").outerHTML);
      navigator.mediaDevices.getUserMedia=async()=>{
        await img.decode();
        window.feed=canvas.captureStream(5);
        ctx.drawImage(img,0,0,480,480);
        return window.feed;
      };
    });
    await page.click("#rows button");
    await page.click("#scan");
    await page.waitForFunction(()=>window.feed&&!window.feed.active);
    assert.match(await page.innerText("#selected"),/B003/);
    for(const type of ["excel","csv","trips"]){
      const [file]=await Promise.all([page.waitForEvent("download"),page.click("#"+type)]);
      assert.equal(await file.failure(),null);
      if(process.env.FV_SHOTS)await file.saveAs(process.env.FV_SHOTS+"/"+file.suggestedFilename());
    }
    page.on("dialog",d=>d.accept());
    await page.click("#reset");
    assert.equal(await page.locator("#history li").count(),1);
    await page.click("#priority button");
    assert.match(await page.innerText("#selected"),/B002/);
    await click("Confirm receipt");
    await page.reload();
    assert.match(await page.innerText("#history"),/46 min · Late receipt/);
    await page.locator("#queue button").nth(1).click();
    assert.match(await page.innerText("#selected"),/B012/);
    await page.click("#reset");
    for(const width of [1366,768,390,320]){
      await page.setViewportSize({width,height:970});
      await page.evaluate(()=>window.scrollTo(0,0));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
      if(process.env.FV_SHOTS)await page.screenshot({path:process.env.FV_SHOTS+"/bundle"+width+".png",fullPage:true});
    }
    assert.deepEqual(errors,[]);
    console.log("PASS bundle workflow, QR round trip, export, reset, four widths",base);
  }finally{await browser.close()}
}
(process.argv[2]?check(process.argv[2]):serve(check)).catch(e=>{console.error(e);process.exitCode=1});
