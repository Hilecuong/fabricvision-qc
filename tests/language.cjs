const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require("playwright");
const serve=require("./computer-vision/server.cjs");

async function verify(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.setDefaultTimeout(12000);
    await p.route("https://cdn.jsdelivr.net/**",r=>r.abort());
    const open=path=>p.goto(base+"/"+path,{waitUntil:"domcontentloaded"});
    const select=async lang=>{
      await p.selectOption("#locale",lang);
      await p.waitForSelector("html[lang="+lang+"]");
    };
    const download=async id=>{
      const event=p.waitForEvent("download");
      await p.click("#"+id);
      return fs.readFileSync(await (await event).path());
    };
    await open("?lang=en");
    await select("vi");
    await p.click("#start-tour");
    await p.selectOption("#defect-type","Hole");
    await p.click("#ng");
    await p.click("#next-tour");
    await p.click("#ok");
    await p.click("#next-tour");
    await select("en");
    assert.equal(await p.innerText("#ng-count"),"1");
    assert.equal(await p.innerText("#ok-count"),"1");
    await select("vi");
    const csv=await download("download");
    assert.match(csv.toString(),/Hole/);
    assert.match(csv.toString(),/Mẫu/i);
    const modules=["bundles","computer-vision","database","digital-twin","production-planning","quality-engineering"];
    for(const path of ["index.html","live.html","production.html","quality.html","improvement.html",...modules.map(m=>"modules/"+m+"/index.html")]){
      await open(path);
      await p.waitForSelector("html[lang=vi]");
      const heading=()=>p.innerText("h1");
      const vi=await heading();
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,path);
      await select("en");
      assert.notEqual(await heading(),vi,path);
      await select("vi");
      assert.equal(await heading(),vi,path);
      console.log(path,vi);
    }
    await open("modules/database/index.html");
    await p.waitForSelector("#workspace");
    const upload=async(name,buffer)=>{
      await p.setInputFiles("#file",{name,buffer,mimeType:"application/octet-stream"});
      await p.waitForSelector("#import:enabled");
      await p.waitForSelector("#editor[open]");
    };
    await upload("qc.csv",csv);
    await p.fill('#editor [name="lot"]',"LOT-9");
    await p.fill('#editor [name="shift"]',"N");
    await p.click("#save");
    await p.waitForSelector("#editor",{state:"hidden"});
    const excel=await download("excel");
    await select("en");
    await upload("qc.xlsx",excel);
    assert.match(await p.innerText("#body"),/2 duplicates/);
    assert.match(await p.innerText("#total"),/2 of 2/);
    assert.deepEqual(errors,[]);
    console.log("Language switching and QC round trip passed");
  }finally{await browser.close()}
}
(process.argv[2]?verify(process.argv[2]):serve(verify)).catch(e=>{console.error(e);process.exitCode=1});
