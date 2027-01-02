const {chromium}=require("playwright");
const {PGlite}=require("@electric-sql/pglite");
const {init,call}=require("./shift-db.cjs");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");
async function test(base){
  const db=new PGlite();
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    await init(db);
    const errors=[];
    async function phone(user,link="modules/bundles/staff.html?lang=vi#B007"){
      const p=await browser.newPage({viewport:{width:360,height:820},hasTouch:true,isMobile:true,timezoneId:"America/New_York"});
      p.setDefaultTimeout(12000);
      p.on("pageerror",e=>errors.push(e.message));
      // Substitute only the identity provider and HTTP transport. Execute the real SQL.
      await p.route(/\/staff-config\.js(\?.*)?$/,r=>r.fulfill({contentType:"application/javascript",body:"window.FV_STAFF={url:location.origin,key:'test'}"}));
      await p.route("**/auth/v1/**",r=>r.fulfill({json:{access_token:String(user)}}));
      await p.route("**/rest/v1/rpc/fv_*",async r=>{
        const {op,args}=r.request().postDataJSON();
        try{
          const id=Number(r.request().headers().authorization.split(" ")[1]);
          const json=await call(db,id,r.request().url().endsWith("fv_camera_move")?"camera":op,args);
          await r.fulfill({json});
        }catch(e){errors.push(e.message);await r.fulfill({status:400,json:{message:e.message}}).catch(()=>{})}
      });
      await p.goto(new URL(link,base+'/').href);
      await p.fill("#email","user"+user+"@example.org");
      await p.fill("#password","test-only");
      await p.tap("#login button");
      await p.waitForSelector("#desk");
      return p;
    }
    const a=await phone(1);
    await a.tap("#admin summary");
    await a.fill("#name","TEST-A");
    await a.tap("#create button");
    await a.waitForSelector("#active");
    for(const [id,role] of [[2,"qc"],[3,"operator"],[4,"viewer"]]){
      await a.fill("#employee","user"+id+"@example.org");
      await a.fill("#badgeId","NV"+id);
      await a.selectOption("#role",role);
      await a.tap("#grant button");
      await a.waitForSelector("#grant button:enabled");
    }
    const q=await phone(2),w=await phone(3);
    const link=await q.evaluate(async()=>{
      const img=new Image();
      img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(document.querySelector("#tag svg").outerHTML);
      await img.decode();
      const canvas=document.createElement("canvas");canvas.width=canvas.height=400;
      const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0,400,400);
      const url=new URL(jsQR(ctx.getImageData(0,0,400,400).data,400,400).data);
      return url.pathname+url.search+url.hash;
    });
    assert.match(link,/shift=1#B007/);
    assert.match(await q.innerText("#cardTitle"),/B007/);
    assert.match(await q.evaluate(()=>ShiftClock.format("2026-01-01T17:00:00Z")),/00:00:00/);
    await a.close();
    await q.setViewportSize({width:1366,height:850});
    await q.route("**/ort.min.js",r=>r.fulfill({body:""}));
    await q.locator("#buttons button").filter({hasText:"B007"}).tap();
    const frame=q.frameLocator(".inspection-window iframe");
    await frame.locator("#useFrame").waitFor();
    await q.evaluate(()=>{const now=ShiftClock.now;ShiftClock.now=()=>Math.floor(now())+.75});
    await frame.locator("body").evaluate(()=>recordFrame(1,null,"V80"));
    await frame.locator("#useFrame").tap();
    await q.locator("#buttons p").filter({hasText:"V80"}).waitFor();
    // No retry on ambiguous transport failures. Cancel the legacy fallback without losing evidence.
    const url="**/rest/v1/rpc/fv_camera_move";
    await q.route(url,r=>r.fulfill({status:404,json:{code:"PGRST202"}}),{times:1});
    q.once("dialog",d=>d.dismiss());
    await q.tap("#buttons button.primary");
    await q.waitForSelector("#buttons button.primary:enabled");
    assert.equal((await call(db,4,"read",{shift:1,code:"B007"})).history.length,0);
    await q.route(url,r=>r.abort(),{times:1});
    await q.tap("#buttons button.primary");
    await q.waitForSelector("#notice.error");
    assert.equal((await call(db,4,"read",{shift:1,code:"B007"})).history.length,0);
    await q.waitForSelector("#buttons button.primary:enabled");
    await q.tap("#buttons button.primary");
    await q.locator("#log li").filter({hasText:"V80"}).waitFor();
    await w.tap("#buttons button.primary");
    await q.waitForSelector("#elapsed");
    await q.waitForFunction(prev=>document.querySelector("#elapsed").textContent!==prev,await q.innerText("#elapsed"));
    await w.tap("#buttons button.primary");
    await w.waitForFunction(()=>document.querySelectorAll("#log li").length===3);
    await q.waitForSelector("#elapsed",{state:"hidden"});
    await w.close();
    await call(db,1,"open",{name:"TEST-B"});
    const v=await phone(4,link);
    assert.equal(await v.inputValue("#shift"),"1");
    assert.match(await v.innerText("#log"),/V80.*Đã đồng bộ/);
    assert.equal(await v.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith("fv.camera."))),false);
    assert.equal(await v.locator("#log li").count(),3);
    assert.equal(await v.locator("#buttons button").count(),0);
    assert.match(await v.innerText("#log"),/NV3/);
    assert.match(await v.innerText("#log"),/NV2/);
    assert.equal(await v.isVisible("#admin"),false);
    await v.selectOption("#language","en");
    assert.match(await v.innerText("#cardTitle"),/Cutting/);
    assert.match(await v.innerText("#log"),/V80.*Synced/);
    await v.selectOption("#shift","2");
    await v.waitForFunction(()=>document.querySelector("#log").children.length===0);
    for(const p of [q,v])assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await v.tap("#logout");
    assert.equal(await v.isVisible("#desk"),false);
    assert.deepEqual(errors,[]);
    console.log("PASS admin closed, QC passed, operator sent/received, viewer joined, history and roles intact");
  }finally{await browser.close();await db.close()}
}
(process.argv[2]?test(process.argv[2]):serve(test)).catch(e=>{console.error(e);process.exitCode=1});
