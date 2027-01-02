// Run with Node 22+ and a local Chromium executable as the first argument.
const {spawn} = require("node:child_process");
const {mkdtempSync} = require("node:fs");
const {tmpdir} = require("node:os");
const {join} = require("node:path");
const {pathToFileURL} = require("node:url");
const profile = mkdtempSync(join(tmpdir(),"flow-check-"));
const browser = spawn(process.argv[2] || process.env.CHROME_PATH,["--headless","--disable-background-networking",
  "--no-first-run","--user-data-dir="+profile,"--remote-debugging-port=0","about:blank"],
  {windowsHide:true});
const timeout = setTimeout(() => {browser.kill(); process.exit(1)},30000);
browser.stderr.on("data", async chunk => {
  const match = String(chunk).match(/DevTools listening on (ws:\/\/[^/]+)/);
  if (!match) return;
  try {
    const targets = await (await fetch(match[1].replace("ws:","http:")+"/json/list")).json();
    const socket = new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
    await new Promise(resolve => socket.onopen=resolve);
    let id=0;
    function send(method,params={}) {
      return new Promise((resolve,reject)=>{
        socket.onmessage = e=>{
          const msg=JSON.parse(e.data);
          if(msg.id===id) msg.error ? reject(msg.error) : resolve(msg.result);
        };
        socket.send(JSON.stringify({id:++id,method,params}));
      });
    }
    for(const [width,height] of [[1440,900],[768,1024],[390,844]]) {
      await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<800});
      const url=pathToFileURL(join(__dirname,"../production.html")).href;
      await send("Page.navigate",{url:url+"?width="+width+"#layout"});
      await new Promise(resolve=>setTimeout(resolve,600));
      if (process.env.CAPTURE) {
        await send("Runtime.evaluate",{expression:'document.getElementById("caseStudy").scrollIntoView({behavior:"instant"})'});
        const shot=await send("Page.captureScreenshot",{format:"png"});
        require("node:fs").writeFileSync(join(process.env.CAPTURE,"case-"+width+".png"),Buffer.from(shot.data,"base64"));
      }
      const result=await send("Runtime.evaluate",{expression:"("+check+")("+width+")",returnByValue:true});
      if(result.exceptionDetails) throw Error(result.exceptionDetails.exception.description);
      console.log(width,result.result.value);
    }
    await send("Browser.close");
  } catch(e) {console.error(e); browser.kill(); process.exitCode=1}
  finally {clearTimeout(timeout)}
});

function check(width) {
  const get=id=>document.getElementById(id);
  const ok=(condition,name)=>{if(!condition) throw Error(name)};
  const set=(id,v)=>{get(id).value=v;get(id).dispatchEvent(new Event("input",{bubbles:true}))};
  const values=()=>Array.from(get("caseGrid").querySelectorAll("span"),s=>s.textContent);
  const initial=values();
  ok(innerWidth===width && document.documentElement.scrollWidth<=width,"viewport "+innerWidth+" / "+document.documentElement.scrollWidth);
  ok(initial.length===18 && initial[0]==="54" && initial[11]==="53.66","comparison "+initial);
  for(const el of document.querySelectorAll("#caseStudy, #caseStudy button, #caseSteps button, #floor, #caseGrid span"))
    ok(el.clientWidth>0 && el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=width+1,"overflow "+el.outerHTML.slice(0,120));
  get("caseSteps").children[1].click();
  ok(get("leadDelta").textContent.includes("0.6 min"),"layout");
  get("caseColumns").children[2].click();
  ok(get("leadDelta").textContent.includes("17.325"),"lead");
  ok(flowSheets(calculate()).VSM.at(-1)[3]===71.75,"export data");
  set("wip0",1);
  get("reduceQueues").click();
  ok(get("trial0").valueAsNumber===.75,"fractional");
  set("speed",0);
  ok(get("flowExport").disabled && get("caseGrid").hidden,"invalid");
  set("speed",1);
  for(let i=0;i<8;i++) set("hour"+i,0);
  set("failed",0);
  ok(values()[9]==="N/A","zero");
  get("reset").click();
  get("shortest").click();
  ok(get("travel").textContent.includes("54 → 18"),"shortest");
  get("backMove").click();
  ok(get("travel").textContent.includes("54 → 54"),"undo");
  ok(values().join()===initial.join(),"reset");
  return initial.join(" ");
}
