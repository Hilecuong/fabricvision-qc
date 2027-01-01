const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const serve=require('./computer-vision/server.cjs');
const {accounts,shift,sid}=JSON.parse(require('node:fs').readFileSync(process.env.FV_TEST_FILE,'utf8'));
assert.match(shift,/^TEST-[A-Z0-9-]+$/);
async function test(base){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 const signals={},pages=[];
 try{
  async function device(role,width){
   const page=await browser.newPage({viewport:{width,height:850},isMobile:true,hasTouch:true});
   pages.push(page);
   signals[role]=0;
   page.setDefaultTimeout(16000);
   page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const msg=JSON.parse(payload);
    if(msg.event==='postgres_changes')signals[role]++;
    if(msg.event==='system')console.log(role,msg.payload.status);
   }));
   page.on('response',r=>{if(r.status()>=400)console.log(role,r.status(),new URL(r.url()).pathname)});
   await page.goto(base+'/modules/operations/?lang=en#shift='+sid);
   await page.fill('#email',accounts[role].email);
   await page.fill('#password',accounts[role].password);
   await page.click('#login button');
   await page.waitForSelector('#panel');
   assert.ok((await page.innerText('#scope')).includes(shift));
   assert.ok((await page.innerText('#scope')).includes('Demo'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   return page;
  }
  const [q,w,v]=await Promise.all([device('qc',360),device('operator',390),device('viewer',430)]);
  const id=await q.locator('#bundle option').filter({hasText:'B001'}).getAttribute('value');
  await v.selectOption('#bundle',id);
  assert.equal(await v.locator('#actions button').count(),0);
  assert.doesNotMatch(await w.innerText('#bundle'),/B001/);
  await q.selectOption('#bundle',id);
  await q.selectOption('#reason','Hole');
  await v.waitForFunction(()=>document.querySelector('#sync').textContent.includes('Realtime'),null,{timeout:7000}).catch(()=>console.log('Polling fallback'));
  const start=Date.now();
  await q.click('.hold');
  await v.waitForFunction(()=>document.querySelector('#events').textContent.includes('Hole'));
  console.log('QC hold → viewer',Date.now()-start,'ms',signals);
  assert.match(await v.innerText('#pareto'),/100.0%/);
  await q.click('.recheck');await q.waitForSelector('.release');
  await q.click('.release');
  await w.waitForFunction(()=>document.querySelector('#bundle').textContent.includes('B001'));
  await w.selectOption('#bundle',id);
  assert.equal(await w.locator('#actions button').count(),1);
  await w.click('.finish');
  await v.waitForFunction(()=>document.querySelector('#title').textContent.includes('Printing'));
  assert.equal(await v.locator('#events li').count(),4);
  assert.doesNotMatch(await q.innerText('#bundle'),/B001/);
  console.log('PASS QC → Cutting → Printing, viewer read only, 4 events',signals);
 }finally{
  await Promise.allSettled(pages.map(async p=>{if(await p.isVisible('#out'))await p.click('#out')}));
  await browser.close();
 }
}
serve(test).catch(e=>{console.error(e.message.split('\n')[0]);process.exitCode=1});
