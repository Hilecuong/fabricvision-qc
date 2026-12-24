// Each visit uses a separate empty profile. An idle tab never contacts the target.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || "https://hilecuong.github.io/fabricvision-qc/";
const count = Number(process.argv[3] || 5);

async function measure(browser, idleMs) {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
    await page.addInitScript(()=>{
      new PerformanceObserver(list=>{
        window.lastPaint = list.getEntries().at(-1).startTime;
      }).observe({type:"largest-contentful-paint",buffered:true});
    });
    if (idleMs) await page.waitForTimeout(idleMs);
    const response = await page.goto(url);
    assert.ok(response.ok());
    await page.waitForTimeout(500);
    const result = await page.evaluate(()=>{
      const n = performance.getEntriesByType("navigation")[0];
      const assets = performance.getEntriesByType("resource").filter(r=>!r.name.endsWith("/favicon.ico"));
      const round = Math.round;
      return {dns:round(n.domainLookupEnd-n.domainLookupStart),ttfb:round(n.responseStart),
        load:round(n.loadEventEnd),lcp:round(window.lastPaint),
        bytes:[n,...assets].reduce((sum,r)=>sum+r.transferSize,0),requests:assets.length+1};
    });
    await page.click("#start-tour");
    await page.waitForSelector("#tour:not([hidden])");
    return result;
  } finally { await page.close(); }
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const idle of [0,5500]){
      const rows=[];
      for(let i=0;i<count;i++){
        const row=await measure(browser,idle);
        console.log(idle,JSON.stringify(row));
        rows.push(row);
      }
      const median=key=>rows.map(r=>r[key]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
      console.log("Median",idle,Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(k)])));
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
