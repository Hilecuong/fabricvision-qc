// Run against a disposable shift with dedicated, preassigned test identities.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");
const fs=require("node:fs");
const {shift,accounts}=JSON.parse(fs.readFileSync(process.env.FV_TEST_FILE,"utf8"));
assert.match(shift,/^TEST-[A-Z0-9-]+$/);
async function test(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const errors=[];
    async function phone(role,width){
      const p=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true});
      p.setDefaultTimeout(18000);
      p.on("pageerror",e=>errors.push(e.name));
      p.on("response",r=>{if(r.status()>=400) console.log(role,r.status(),new URL(r.url()).pathname)});
      await p.goto(base+"/modules/bundles/staff.html?lang=vi");
      await p.fill("#email",accounts[role].email);
      await p.fill("#password",accounts[role].password);
      await p.tap("#login button");
      await p.waitForSelector("#desk");
      assert.match(await p.innerText("#identity"),new RegExp(accounts[role].badge));
      assert.equal(await p.locator("#shift option:checked").innerText(),shift);
      assert.equal(await p.isVisible("#admin"),false);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      return p;
    }
    const [q,w,v]=await Promise.all([phone("qc",360),phone("operator",390),phone("viewer",430)]);
    const logs=(p,n)=>p.waitForFunction(n=>document.querySelectorAll("#log li").length===n,n);
    assert.equal(await v.locator("#buttons button").count(),0);
    assert.equal(await q.locator("#log li").count(),0);
    console.log("Signed in three roles ·",shift);
    await q.tap("#buttons button.warn");
    await logs(w,1);
    await w.tap("#buttons button.primary");
    await logs(q,2);
    await q.tap("#buttons button.primary");
    await logs(w,3);
    await q.close();
    await w.tap("#buttons button.primary");
    await logs(v,4);
    assert.match(await v.innerText("#cardTitle"),/Chờ nhận/);
    await w.tap("#buttons button.primary");
    await logs(v,5);
    await w.close();
    await v.reload();
    await v.waitForSelector("#login");
    await v.close();
    const late=await phone("viewer",320);
    await logs(late,5);
    assert.match(await late.innerText("#cardTitle"),/Cắt · Đang làm/);
    assert.deepEqual(errors,[]);
    console.log("PASS hold, rework, release, transfer, receipt, five retained events after all devices closed");
  }finally{await browser.close()}
}
(process.argv[2]?test(process.argv[2]):serve(test)).catch(e=>{console.error(e.name,e.message.slice(0,140));process.exitCode=1});
