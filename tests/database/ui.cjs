const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const serve=require("./server.cjs");
serve(async base=>{
  const url=base+"/modules/database/";
  const out=process.env.FV_SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),"fv-db-"));
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const context=await browser.newContext({viewport:{width:1440,height:900}});
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(5000);
    p.on("pageerror",e=>errors.push(e.message));
    p.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
    const click=id=>p.click("#"+id);
    const text=id=>p.innerText("#"+id);
    const field=(key,value)=>p.fill(`#editor [name="${key}"]`,value);
    const save=async()=>{await click("save");await p.waitForSelector("#editor",{state:"hidden"})};
    async function download(id){
      const ready=p.waitForEvent("download");await click(id);
      return fs.readFileSync(await (await ready).path());
    }
    async function upload(name,buffer){
      await p.setInputFiles(name.endsWith(".json")?"#json":"#file",{name,buffer,mimeType:"application/octet-stream"});
      await p.waitForFunction(()=>!document.querySelector("#import").disabled);
    }
    async function ready(page){await page.waitForSelector("#workspace")}
    await p.goto(base+"/index.html");
    await p.selectOption("#defect-type","Hole");
    await click("ng");
    await p.locator(".sample").last().click();await click("ok");
    const original=await download("download");
    await p.goto(url);await ready(p);
    assert.equal(await p.getAttribute("nav a","href"),"../../index.html#dashboard");
    await p.evaluate(()=>localStorage.setItem("outside","untouched"));
    fs.writeFileSync(path.join(out,"QC-template.xlsx"),await download("template"));
    await click("demo");
    assert.match(await text("body"),/8 ready/);
    await save();
    await p.reload();await ready(p);
    assert.match(await text("total"),/8 of 8/);
    await p.click("#chips button:first-child");
    assert.match(await text("metrics"),/60.0%/);
    await p.getByText("Correct decision",{exact:true}).click();
    await p.selectOption("[name=qc]","NG");await field("defect","Hole");await click("save");
    assert.match(await text("error"),/Reason/);
    await field("reason","Checked under a lamp");await save();
    assert.match(await text("metrics"),/80.0%/);
    await p.getByText("Undo change",{exact:true}).click();await save();
    assert.match(await text("detail"),/Checked under a lamp/);
    assert.match(await text("metrics"),/60.0%/);
    for(const [width,height] of [[1440,900],[1366,768],[768,1024],[390,844],[320,640]]){
      await p.setViewportSize({width,height});
      await p.evaluate(()=>scrollTo(0,0));
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow "+width);
      if(width===1440||width===390)await p.screenshot({path:path.join(out,"qc-"+width+".png"),fullPage:true});
    }
    await p.setViewportSize({width:1440,height:900});
    const csv=await download("csv"),excel=await download("excel"),backup=await download("backup");
    fs.writeFileSync(path.join(out,"filtered.csv"),csv);
    fs.writeFileSync(path.join(out,"demo-backup.json"),backup);
    assert.equal(await p.locator("#pareto rect").count(),2);
    fs.writeFileSync(path.join(out,"filtered.xlsx"),excel);
    assert.equal(csv.toString().split("\r\n").length,6);
    assert.equal(JSON.parse(backup).records.length,8);
    await p.selectOption("#shift","A");await p.selectOption("#qc","NG");
    await p.fill("#date","2026-06-01");await p.fill("#sample","002");
    assert.match(await text("total"),/1 of 8/);await click("reset");
    await upload("test.xlsx",excel);
    assert.match(await text("body"),/5 duplicates/);assert.ok(await p.isDisabled("#save"));await click("cancel");
    await click("clear");await save();
    assert.equal(await p.evaluate(()=>localStorage.getItem("outside")),"untouched");
    await upload("test.xlsx",excel);await save();assert.match(await text("total"),/5 of 5/);
    await upload("test.csv",csv);assert.match(await text("body"),/5 duplicates/);await click("cancel");
    await upload("copy.json",backup);await save();await p.reload();await ready(p);
    assert.match(await text("detail"),/Undo previous change/);
    await upload("old.csv",original);
    assert.ok(await p.isDisabled("#save"));
    await field("lot","LOT-9");await field("shift","N");await save();
    await p.fill("#lot","LOT-9");assert.match(await text("total"),/2 of 10/);
    assert.match(await text("register"),/Sample C/);
    await click("reset");
    await upload("bad.csv",Buffer.from('Sample,QC decision,Lot,Shift\n"<img src=x onerror=alert()>",OK,Test,A\nSample,Wrong,Test,A'));
    assert.equal(await p.locator("#body img").count(),0);
    assert.match(await text("body"),/1 error/);
    assert.ok(await p.isDisabled("#save"));await click("cancel");
    await upload("large.csv",Buffer.alloc(4194305));assert.match(await text("notice"),/too large/);
    await upload("invalid.json",Buffer.from('{"schemaVersion":7}'));assert.match(await text("notice"),/version/);
    if(process.env.FV_EXCEL_TEST){
      for(const name of ["shared","inline"]){
        await upload(name+".xlsx",fs.readFileSync(path.join(out,name+".xlsx")));
        assert.match(await text("body"),/2026-06-02/);await save();
      }
      await p.fill("#lot","L12");assert.match(await text("register"),/0007/);
      await p.fill("#lot","L13");assert.match(await text("register"),/0008/);
      await click("reset");
      await upload("formula.xlsx",fs.readFileSync(path.join(out,"formula.xlsx")));
      await p.waitForFunction(()=>document.querySelector("#notice").innerText.includes("formula"));
      console.log("PASS external XLSX compressed inline + shared strings, serial dates, formula rejection");
    }
    const rollback=await p.evaluate(async()=>{
      const r=await openRecords(),before=await r.read(),x=before.records[0];
      const fresh={...x,sample:"rollback",id:crypto.randomUUID()};
      try{await r.write(before.revision,[fresh,{...fresh,id:crypto.randomUUID()}]);return false}
      catch{const after=await r.read();return before.revision===after.revision&&before.records.length===after.records.length}
    });
    assert.ok(rollback);
    const other=await context.newPage();await other.goto(url);await ready(other);
    await click("new");await field("lot","X");await field("shift","Z");await field("sample","T01");await save();
    assert.match(await text("detail"),/T01/);
    await other.click("#clear");await other.click("#save");
    await other.waitForFunction(()=>document.querySelector("#error").textContent.includes("another tab"));
    await other.close();
    const memory=await context.newPage();
    await memory.addInitScript(()=>Object.defineProperty(window,"indexedDB",{value:undefined}));
    await memory.goto(url);await ready(memory);
    assert.match(await memory.innerText("#storage"),/Temporary/);
    await memory.click("#demo");await memory.click("#save");
    await memory.waitForSelector("#editor",{state:"hidden"});
    assert.match(await memory.innerText("#total"),/8 of 8/);
    assert.deepEqual(errors,[]);
    console.log("PASS demo, real review CSV, reload, correction, undo, filters, backup, XLSX, rollback, conflicts, memory fallback, responsive",out);
  }finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1});
