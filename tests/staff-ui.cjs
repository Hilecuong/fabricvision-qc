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
    async function phone(user){
      const p=await browser.newPage({viewport:{width:360,height:820},hasTouch:true,isMobile:true,timezoneId:"America/New_York"});
      p.setDefaultTimeout(12000);
      p.on("pageerror",e=>errors.push(e.message));
      // Substitute only the identity provider and HTTP transport. Execute the real SQL.
      await p.route(/\/staff-config\.js(\?.*)?$/,r=>r.fulfill({contentType:"application/javascript",body:"window.FV_STAFF={url:location.origin,key:'test'}"}));
      await p.route("**/auth/v1/**",r=>r.fulfill({json:{access_token:String(user)}}));
      await p.route("**/rest/v1/rpc/fv_shift",async r=>{
        const {op,args}=r.request().postDataJSON();
        try{
          const id=Number(r.request().headers().authorization.split(" ")[1]);
          const json=await call(db,id,op,args);
          await r.fulfill({json});
        }catch(e){await r.fulfill({status:400,json:{message:e.message}}).catch(()=>{})}
      });
      await p.goto(base+"/modules/bundles/staff.html?lang=vi#B007");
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
    assert.match(await q.innerText("#cardTitle"),/B007/);
    assert.match(await q.evaluate(()=>ShiftClock.format("2026-01-01T17:00:00Z")),/00:00:00/);
    await a.close();
    await q.route("**/ort.min.js",r=>r.fulfill({body:""}));
    await q.locator("#buttons button").filter({hasText:"B007"}).tap();
    const frame=q.frameLocator(".inspection-window iframe");
    await frame.locator("#useFrame").waitFor();
    await frame.locator("body").evaluate(()=>recordFrame(1,null,"V80"));
    await frame.locator("#useFrame").tap();
    await q.locator("#buttons p").filter({hasText:"V80"}).waitFor();
    await q.tap("#buttons button.primary");
    await q.locator("#log li").filter({hasText:"V80"}).waitFor();
    await w.tap("#buttons button.primary");
    await q.waitForSelector("#elapsed");
    await q.waitForFunction(prev=>document.querySelector("#elapsed").textContent!==prev,await q.innerText("#elapsed"));
    await w.tap("#buttons button.primary");
    await w.waitForFunction(()=>document.querySelectorAll("#log li").length===3);
    await q.waitForSelector("#elapsed",{state:"hidden"});
    await w.close();
    const v=await phone(4);
    assert.equal(await v.locator("#log li").count(),3);
    assert.equal(await v.locator("#buttons button").count(),0);
    assert.match(await v.innerText("#log"),/NV3/);
    assert.match(await v.innerText("#log"),/NV2/);
    assert.equal(await v.isVisible("#admin"),false);
    await v.selectOption("#language","en");
    assert.match(await v.innerText("#cardTitle"),/Cutting/);
    for(const p of [q,v])assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await v.tap("#logout");
    assert.equal(await v.isVisible("#desk"),false);
    assert.deepEqual(errors,[]);
    console.log("PASS admin closed, QC passed, operator sent/received, viewer joined, history and roles intact");
  }finally{await browser.close();await db.close()}
}
(process.argv[2]?test(process.argv[2]):serve(test)).catch(e=>{console.error(e);process.exitCode=1});
