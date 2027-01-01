const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const serve=require("./computer-vision/server.cjs");
async function run(base){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const errors=[];
    async function phone(url){
      const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:800}});
      p.setDefaultTimeout(22000);
      p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
      await p.goto(url);
      return p;
    }
    const ready=p=>p.waitForSelector('#room[data-status="ready"]');
    const a=await phone(base+"/modules/bundles/?lang=vi#B003");
    await a.tap("#startRoom");await ready(a);await a.tap("#invite");
    const link=await a.inputValue("#inviteLink");
    await a.addScriptTag({url:"vendor/jsQR.js"});
    const decoded=await a.evaluate(async()=>{
      const image=new Image();
      image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(document.querySelector("#inviteCode svg").outerHTML);
      await image.decode();
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=600;
      const ctx=canvas.getContext("2d");
      ctx.drawImage(image,0,0,600,600);
      return jsQR(ctx.getImageData(0,0,600,600).data,600,600)?.data;
    });
    assert.ok(decoded===link,"Invitation QR must match the join URL");
    await a.tap("#closeInvite");
    async function join(){
      const p=await phone(decoded);await p.tap("#retry");await ready(p);return p;
    }
    const b=await join();
    console.log("Connected two independent devices");
    const act=(p,label)=>p.locator("#action button").filter({hasText:label}).tap();
    const see=(p,label)=>p.locator("#action").filter({hasText:label}).waitFor();
    await act(a,"NG");await see(b,"Ghi nhận");
    await act(b,"Ghi nhận");await see(a,"Bỏ giữ");
    await act(a,"Bỏ giữ");await see(b,"Chuyển sang Cắt");
    await a.tap("#qr");
    const buffer=await a.locator("#big svg").screenshot();
    await a.tap("#label .close");
    await a.fill("#code","B002");await a.press("#code","Enter");
    await act(b,"Chuyển sang Cắt");await a.waitForSelector("#incoming");
    await a.tap("#scan");
    await a.setInputFiles("#image",{name:"bundle.png",mimeType:"image/png",buffer});
    await a.waitForSelector("#reader",{state:"hidden"});
    await see(a,"Xác nhận đã nhận");
    const c=await join();await see(c,"Xác nhận đã nhận");
    await Promise.all([b,c].map(p=>p.evaluate(()=>document.querySelector("#action button").click())));
    for(const p of [a,b,c]){
      await see(p,"Đã làm xong khâu Cắt");
      assert.equal(await p.innerText("#clock"),"10:35");
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    }
    console.log("QC hold, rework, release, send, late join and single receipt passed");
    await b.reload();await b.tap("#retry");await ready(b);
    await see(b,"Đã làm xong khâu Cắt");
    await a.close();await b.waitForSelector('#room[data-status="offline"]');
    assert.ok(await b.isDisabled("#action button"));
    await b.tap("#leaveRoom");await b.waitForSelector('#room[data-status="local"]');
    await see(b,"OK · Đạt");
    assert.deepEqual(errors,[]);
    console.log("Rejoin, disconnect lock and private demo restored");
  }finally{await browser.close()}
}
(process.argv[2]?run(process.argv[2]):serve(run)).catch(e=>{console.error(e);process.exitCode=1});
