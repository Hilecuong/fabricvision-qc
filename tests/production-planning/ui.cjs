const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const http=require("node:http");
const root=path.resolve(__dirname,"../..");
const server=http.createServer((req,res)=>{
  let file=new URL(req.url,"http://localhost").pathname;
  if(file.endsWith("/"))file+="index.html";
  const full=path.resolve(root,"."+file);
  if(!full.startsWith(root+path.sep)||!fs.existsSync(full)||!fs.statSync(full).isFile())return res.writeHead(404).end();
  res.setHeader("Content-Type",({".html":"text/html",".css":"text/css",".js":"text/javascript"})[path.extname(full)]||"application/octet-stream");
  fs.createReadStream(full).pipe(res);
});
async function verify(){
  const dir=process.env.FV_SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),"fv-orders-"));
  fs.mkdirSync(dir,{recursive:true});
  console.log(dir);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const url="http://127.0.0.1:"+server.address().port+"/modules/production-planning/";
    const errors=[];
    for(const zone of ["Asia/Ho_Chi_Minh","America/New_York"]){
      const page=await browser.newPage({timezoneId:zone});
      page.on("pageerror",e=>errors.push(e.message));
      page.on("response",r=>{if(r.status()>=400) errors.push(r.url())});
      page.setDefaultTimeout(4000);
      await page.goto(url);
      const click=s=>page.click(s);
      const fill=(k,v)=>page.fill('[name="'+k+'"]',v);
      const text=s=>page.innerText(s);
      const save=()=>click("#form .primary");
      assert.equal(await page.getAttribute("nav a","href"),"../../index.html#dashboard");
      assert.match(await text("#metrics"),/2 \/ 4/);
      await page.focus("#rule-due");await page.keyboard.press("Enter");
      assert.match(await text("#metrics"),/3 \/ 4/);
      await click("#ot");
      assert.match(await text("#metrics"),/4 \/ 4/);
      assert.match(await text("#metrics"),/112,500/);
      await click(".block.ot");
      assert.match(await text("#detail"),/D1 17:30/);
      if(zone==="America/New_York"){await page.close();continue}
      for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[768,1024],[390,844],[320,640]]){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>scrollTo(0,0));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow at "+width);
        if([1440,390].includes(width))await page.screenshot({path:path.join(dir,"orders-"+width+".png"),fullPage:true});
      }
      await page.setViewportSize({width:1440,height:900});
      for(const id of ["csv","excel"]){
        const pending=page.waitForEvent("download");await click("#"+id);
        const data=fs.readFileSync(await (await pending).path());
        if(id==="csv")assert.match(data.toString(),/D1 17:30.*112500/);
        else assert.equal(data.toString("ascii",0,2),"PK");
      }
      await page.pdf({path:path.join(dir,"delivery.pdf"),format:"A4",landscape:true,printBackground:true});
      await click("#undo");assert.match(await text("#metrics"),/3 \/ 4/);
      await click("#next");assert.match(await text("#daily"),/PO-101/);
      assert.equal(await page.locator('.block[aria-label^="PO-101"]').count(),1);
      await click("#prev");await click("#rule-group");await click("#reset");
      await click("#settings");await fill("rateA","0");await save();
      assert.match(await text("#error"),/rate/);
      await fill("rateA","70");await save();assert.match(await text("#metrics"),/2 \/ 4/);
      await click("#add");await fill("id","po-101");await save();assert.match(await text("#error"),/Duplicate/);
      await fill("id","custom");await page.selectOption("[name=eligible]","");await save();
      assert.match(await text("#detail"),/No eligible/);
      await click('[aria-label="Edit CUSTOM"]');await page.selectOption("[name=eligible]","AB");await save();
      assert.doesNotMatch(await text("#detail"),/No eligible/);
      await click('[aria-label="Delete CUSTOM"]');assert.doesNotMatch(await text("#orders"),/CUSTOM/);
      await click("#undo");assert.match(await text("#orders"),/CUSTOM/);
      await click("#reset");
      for(let i=1;i<=4;i++)await click('[aria-label="Delete PO-10'+i+'"]');
      assert.match(await text("#detail"),/No orders/);
      await click("#reset");await click("#add");await click("#cancel");
      assert.equal(await page.locator("#orders tbody tr").count(),4);
      assert.doesNotMatch(await text("body"),/NaN|Infinity/);
      await page.close();
    }
    assert.deepEqual(errors,[]);
    console.log("PASS scheduling, time zones, CRUD, validation, Gantt, OT, undo, export, responsive");
  }finally{await browser.close()}
}
server.listen(0,"127.0.0.1",()=>verify().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()));
