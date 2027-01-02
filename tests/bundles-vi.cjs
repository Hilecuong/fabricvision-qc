const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");
async function check(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({viewport:{width:390,height:850}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(15000);
    const click=name=>page.getByRole("button",{name,exact:true}).click();
    await page.goto(base+"/modules/bundles/?lang=vi#B003");
    assert.ok(await page.isVisible("#staffCard"));
    assert.equal(await page.getAttribute("#staffCard","href"),"staff.html?lang=vi#B003");
    await page.goto(base+"/modules/bundles/?lang=vi");
    assert.equal(await page.innerText("h1"),"Theo dõi bó hàng");
    for(const width of [1366,768,390,320]){
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
      if(process.env.FV_SHOTS)await page.screenshot({path:process.env.FV_SHOTS+"/vi"+width+".png",fullPage:true});
    }
    await click("Nhập mã bó");
    await page.keyboard.type("B002");
    await page.keyboard.press("Enter");
    assert.match(await page.innerText("#selected"),/B002/);
    await page.selectOption("#filter","Delayed");
    assert.equal(await page.locator("#rows button").count(),4);
    await click("Mở B003 →");
    await page.selectOption("#action select","Stain");
    await page.selectOption("#locale","en");
    assert.equal(await page.inputValue("#action select"),"Stain");
    await page.selectOption("#locale","vi");
    await click("NG · Tạm giữ");
    await page.reload();
    assert.match(await page.innerText("#history"),/Vết bẩn/);
    await click("Ghi nhận đã xử lý");
    await click("Kiểm lại đạt · Bỏ giữ");
    await click("Chuyển sang Cắt");
    await click("+15 phút");
    await click("+15 phút");
    await click("Xác nhận đã nhận");
    assert.match(await page.innerText("#history"),/31 phút · Nhận trễ/);
    await page.click("#qr");
    const buffer=await page.locator("#big svg").screenshot();
    await click("Đóng");
    await page.goto(base+"/modules/bundles/#B001");
    await click("Quét tem QR");
    await page.setInputFiles("#image",{name:"label.png",mimeType:"image/png",buffer});
    await page.waitForSelector("#reader",{state:"hidden"});
    assert.match(await page.innerText("#selected"),/B003 · 25 chiếc/);
    for(const id of ["excel","trips","csv"]){
      const [file]=await Promise.all([page.waitForEvent("download"),page.click("#"+id)]);
      assert.equal(await file.failure(),null);
      if(process.env.FV_SHOTS)await file.saveAs(process.env.FV_SHOTS+"/vi-"+file.suggestedFilename());
    }
    await page.selectOption("#locale","en");
    assert.match(await page.innerText("#history"),/Replaced affected pieces/);
    assert.deepEqual(errors,[]);
    console.log("PASS VI handoff, filters, recheck, QR, bilingual history, exports, four widths",base);
  }finally{await browser.close()}
}
(process.argv[2]?check(process.argv[2]):serve(check)).catch(e=>{console.error(e);process.exitCode=1});
