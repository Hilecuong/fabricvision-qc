const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");

async function verify(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page=await browser.newPage();
    const resources=[];
    page.on("request",r=>resources.push(new URL(r.url()).pathname.split("/").pop()));
    await page.goto(base+"/");
    for(const name of ["hole.jpg","clean-thumb.jpg","false-review-thumb.jpg"])
      assert.equal(resources.filter(r=>r===name).length,1,name);
    for(const name of ["clean.jpg","false-review.jpg","xlsx.js","pareto-workbook.js"])
      assert.ok(!resources.includes(name),name);
    await page.locator(".sample").nth(1).click();
    await page.locator("#sample-image").evaluate(img=>img.decode());
    assert.match(await page.getAttribute("#sample-image","src"),/clean\.jpg$/);
    await page.click("#start-tour");
    await page.selectOption("#defect-type","Hole");
    await page.click("#ng");
    await page.route("**/pareto-workbook.js",route=>route.abort(),{times:1});
    await page.click("#pareto-excel");
    await page.getByText("Excel unavailable · Retry").waitFor();
    for(let i=0;i<2;i++){
      const download=page.waitForEvent("download");
      await page.click("#pareto-excel");
      assert.equal((await download).suggestedFilename(),"FabricVision-QC-Pareto.xlsx");
    }
    assert.equal(resources.filter(r=>r==="xlsx.js").length,1);
    assert.equal(resources.filter(r=>r==="pareto-workbook.js").length,2);
    console.log("PASS initial resources, original inspection image, failed Excel load, retry and repeated export");
  } finally {await browser.close()}
}
(process.argv[2]?verify(process.argv[2]):serve(verify)).catch(e=>{console.error(e);process.exitCode=1});
