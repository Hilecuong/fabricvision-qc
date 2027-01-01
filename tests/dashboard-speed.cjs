const {chromium}=require('playwright');
const assert=require('node:assert/strict');
async function measure(base){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(let round=0;round<Number(process.env.ROUNDS||3);round++){
 for(const width of [390,768]){
  const lang=width===390?'en':'vi';
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height:width===390?844:1024}});
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  if(process.env.FV_THROTTLE){
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:500000,uploadThroughput:125000});
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  }
  await p.addInitScript(()=>{
   new PerformanceObserver(l=>window.lastPaint=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true});
  });
  await p.goto(base+'/'+(lang==='vi'?'?lang=vi':''),{waitUntil:'domcontentloaded',timeout:60000});
  const ready=await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(Math.round(performance.now()))))));
  assert.equal(await p.getAttribute('html','lang'),lang);
  assert.equal(await p.locator('.hub-go:visible').count(),3);
  await p.waitForLoadState('load',{timeout:60000});
  await p.waitForTimeout(300);
  const stats=await p.evaluate(()=>{
   const n=performance.getEntriesByType('navigation')[0],resources=performance.getEntriesByType('resource');
   return {dns:Math.round(n.domainLookupEnd-n.domainLookupStart),ttfb:Math.round(n.responseStart),load:Math.round(n.loadEventEnd),lcp:Math.round(window.lastPaint),bytes:[n,...resources].reduce((a,r)=>a+r.transferSize,0),requests:1+resources.length,slow:resources.filter(r=>r.duration>500).map(r=>[r.name.split('/').pop(),Math.round(r.duration)])};
  });
  console.log(JSON.stringify({width,round,ready,afterFirstByte:ready-stats.ttfb,...stats}));
  await p.locator('#dashboard .hub-go').first().tap();
  await p.click('#start-tour');await p.waitForSelector('#tour:not([hidden])');
  await p.close();
 }
 }
 }finally{await browser.close()}
}
const run=process.env.FV_PAGES?measure('https://hilecuong.github.io/fabricvision-qc'):require('./computer-vision/server.cjs')(measure);
run.catch(e=>{console.error(e);process.exitCode=1});