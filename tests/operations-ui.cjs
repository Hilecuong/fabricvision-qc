const {chromium}=require("playwright");
const {PGlite}=require("@electric-sql/pglite");
const {setup,rpc,shift,card}=require("./operations-db.cjs");
const serve=require("./computer-vision/server.cjs");
const assert=require("node:assert/strict");
async function test(base){
 const db=new PGlite(),browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 const errors=[],channels=[];
 try{
  await setup(db);
  await db.exec(`reset role;insert into fv2.cards(shift,lot,code) values ('${shift}','LOT2','B002');set role authenticated`);
  async function device(user,width,hash=""){
   const page=await browser.newPage({viewport:{width,height:800},isMobile:width<500,hasTouch:width<500});
   page.setDefaultTimeout(9000);
   page.on("pageerror",e=>errors.push(e.message));
   await page.route("**/*",async r=>{
    const url=new URL(r.request().url());
    if(url.pathname.endsWith("staff-config.js"))return r.fulfill({contentType:"application/javascript",body:'window.FV_STAFF={url:"https://fixture.invalid",key:"fixture"}'});
    if(url.origin===base)return r.continue();
    if(url.host!=="fixture.invalid")return r.abort();
    if(url.pathname.startsWith("/auth/"))return r.fulfill({json:{access_token:"fixture"}});
    const {op,args}=r.request().postDataJSON();
    try{await r.fulfill({json:await rpc(db,user,op,args)})}
    catch{await r.fulfill({status:400,json:{}}).catch(()=>{})}
   });
   await page.routeWebSocket("**/*",ws=>ws.onMessage(raw=>{
    const msg=JSON.parse(raw);
    if(msg.event==="phx_join"){
     channels.push(ws);
     ws.send(JSON.stringify({event:"system",payload:{extension:"postgres_changes",status:"ok"}}));
    }
   }));
   await page.goto(base+"/modules/operations/"+hash);
   if(await page.locator("html").getAttribute("lang")==="vi")await page.click("#lang");
   await page.fill("#email","test@example.invalid");await page.fill("#password","fixture");
   await page.click("#login button");
   await page.waitForSelector(user===1?"#out":"#panel");
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   return page;
  }
  const desk=await device(4,1280),phone=await device(2,360);
  await desk.selectOption("#lot","LOT1");
  await desk.click("#alerts button");
  await desk.waitForSelector("#qr svg");
  const denied=await device(1,390);
  await denied.getByText("No assigned shifts").waitFor();
  assert.equal(await denied.isVisible("#panel"),false);
  await denied.close();
  assert.match(await desk.innerText("#scope"),/Demo/);
  await phone.click("#lang");
  await phone.selectOption("#lot","LOT1");
  await phone.selectOption("#bundle",card);
  assert.equal(await phone.innerText(".pass"),"Đạt");
  assert.ok((await phone.locator(".hold").boundingBox()).height>=64);
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await phone.selectOption("#reason","Hole");await phone.click(".hold");
  await phone.waitForSelector(".recheck");
  assert.ok(channels.length>=2);
  channels[0].send(JSON.stringify({event:"postgres_changes",payload:{}}));
  await desk.waitForFunction(()=>document.querySelector("#events").textContent.includes("Hole"),null,{timeout:3000});
  assert.match(await desk.innerText("#pareto"),/100.0%/);
  const pending=desk.waitForEvent("download");await desk.click("#excel");
  const file=await pending;
  const bytes=require("node:fs").readFileSync(await file.path());
  assert.equal(bytes.toString("ascii",0,2),"PK");
  assert.ok(bytes.includes("LOT1")&&!bytes.includes("LOT2")&&bytes.includes("Hole"));
  const pdf=await desk.pdf({format:"A4"});assert.equal(pdf.toString("ascii",0,4),"%PDF");
  await phone.click(".recheck");
  await desk.waitForFunction(()=>document.querySelector("#events").textContent.includes("recheck"));
  const scan=await device(4,390,"#shift="+shift+"&card="+card);
  await scan.waitForSelector("#detail");
  assert.match(await scan.innerText("#title"),/B001/);
  assert.equal(await scan.locator("#actions button").count(),0);
  await scan.close();
  await phone.click(".release");await phone.waitForSelector("#detail",{state:"hidden"});
  assert.match(await phone.locator("#bundle").innerText(),/Không có dữ liệu/);
  await desk.click("#out");assert.equal(await desk.isVisible("#panel"),false);
  assert.deepEqual(errors,[]);
  console.log("PASS Chrome 1280/360, EN/VI, Andon QR history, action, socket signal, polling, lot XLSX and print PDF");
 }finally{await browser.close();await db.close()}
}
serve(test).catch(e=>{console.error(e.message);process.exitCode=1});
