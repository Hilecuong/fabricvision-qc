const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const root=path.resolve(__dirname,"../..");
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1");
  const file=path.resolve(root,"."+url.pathname+(url.pathname.endsWith("/")?"index.html":""));
  if(!file.startsWith(root+path.sep)|| !fs.existsSync(file)||!fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader("Content-Type",({".html":"text/html",".js":"text/javascript",".css":"text/css"})[path.extname(file)]||"application/octet-stream");
  fs.createReadStream(file).pipe(res);
});
async function run(){
  const out=process.env.FV_SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),"fv-twin-"));
  fs.mkdirSync(out,{recursive:true});
  console.log(out);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.setDefaultTimeout(4500);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
    await page.goto("http://127.0.0.1:"+server.address().port+"/modules/digital-twin/");
    const click=id=>page.click("#"+id);
    const text=id=>page.innerText("#"+id);
    assert.equal(await page.getAttribute("nav a","href"),"../../index.html#dashboard");
    await click("step");
    assert.match(await text("clock"),/00:00:32/);
    await click("play");
    await page.waitForFunction(()=>trial.current.time>200);
    await click("play");
    const time=await text("clock");
    await page.waitForTimeout(100);
    assert.equal(await text("clock"),time);
    await click("optimize");await click("apply");
    assert.match(await text("kpis"),/90/);
    await click("undo");
    assert.equal(await text("clock"),time);
    await page.evaluate(()=>{trial.advance(720);render()});
    for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844],[320,640]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo(0,0));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow "+width);
      if(width===1366||width===390)await page.screenshot({path:path.join(out,"line-"+width+".png"),fullPage:true});
    }
    await page.setViewportSize({width:1366,height:768});
    await click("finish");
    assert.match(await text("compare"),/716/);
    assert.match(await text("kpis"),/597/);
    for(const id of ["summary","stations","report","excel"]){
      const ready=page.waitForEvent("download");
      await click(id);
      const buf=fs.readFileSync(await (await ready).path());
      assert.ok(id==="excel"?buf.toString("ascii",0,2)==="PK":buf.toString().includes("Simulated production scenario"));
    }
    await page.pdf({path:path.join(out,"shift.pdf"),format:"A4"});
    for(let i=0;i<6;i++){
      await page.selectOption("#scenario",{index:i});
      await click("finish");
      assert.doesNotMatch(await page.innerText("body"),/NaN|Infinity/);
      if(i===3)assert.equal(await page.evaluate(()=>trial.current.output),0);
    }
    await click("edit");await page.fill("#cfg-demand","0");
    await page.fill("#cfg-breaks","480");await page.click("form .primary");
    assert.ok(await text("error"));
    await page.fill("#cfg-breaks","30");await page.click("form .primary");
    await click("finish");
    assert.doesNotMatch(await page.innerText("body"),/NaN|Infinity/);
    await page.evaluate(()=>{
      for(let i=0;i<50;i++){document.querySelector("#play").click();document.querySelector("#reset").click()}
    });
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(()=>trial.current.time),0);
    assert.equal(await page.locator(".station").count(),5);
    assert.deepEqual(errors,[]);
    console.log("PASS scenarios, clock, undo, validation, exports, reset, 5 viewports");
  }finally{await browser.close()}
}
server.listen(0,"127.0.0.1",()=>run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()));
