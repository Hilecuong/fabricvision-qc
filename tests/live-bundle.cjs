const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");

async function check(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,
    args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.route("**/ort.min.js",r=>r.fulfill({contentType:"text/javascript",body:`
      window.ort={env:{wasm:{}},Tensor:class{},InferenceSession:{create:async()=>({
        inputNames:["in"],outputNames:["out"],run:async()=>({out:{dims:[1,8,1],data:[320,320,40,40,0,.11,0,0]}})
      })}};`}));
    await p.goto(base+"/modules/bundles/?lang=vi#B003");
    const single=await p.evaluate(()=>{
      const text=BundleCamera.describe({engine:"YOLO",count:1,threshold:.08,at:Date.now()},false);
      return [text,noteText(text)];
    });
    assert.match(single[0],/1 possible hole ·/);
    assert.match(single[1],/1 vùng nghi lỗ ·/);
    await p.getByText("Kiểm bằng camera · B003").click();
    const f=p.frameLocator(".inspection-window iframe");
    await f.locator("#start").click();
    await f.locator("#summary").filter({hasText:"1 vùng"}).waitFor();
    await f.locator("#pattern").check();
    await f.locator("#summary").filter({hasText:"0 vùng"}).waitFor();
    await f.locator("#useFrame").click();
    await p.locator("#action p").filter({hasText:"YOLO"}).waitFor();
    await p.locator("#action .warn").click();
    await p.reload();
    const note=await p.evaluate(()=>JSON.parse(localStorage.getItem("fv.bundle.demo.1")).rows[2].events.at(-1).note);
    assert.match(note,/Hole · YOLO · 0 possible holes · Threshold 0.15/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log("PASS live camera, pattern filter, manual override, B003 reload");
  }finally{await browser.close()}
}
(process.argv[2]?check(process.argv[2]):serve(check)).catch(e=>{console.error(e);process.exitCode=1});
