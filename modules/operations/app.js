"use strict";
(()=>{
const $=id=>document.getElementById(id), config=window.FV_STAFF;
const vi={
 Bundles:"Bó hàng",
 "Production floor":"Điều hành sản xuất","Factory Operations":"Vận hành nhà máy",
 "Interactive demo":"Ca mẫu","Follow a bundle from QC to cutting":"Theo dõi bó hàng từ kiểm vải đến cắt",
 "Open a hold, check the defect and release the bundle. Try it here without a staff account.":"Mở cảnh báo, kiểm lại lỗi rồi chuyển bó hàng sang tổ cắt. Không cần tài khoản.",
 "Try a sample shift →":"Thử ca mẫu →","Staff sign in":"Nhân viên đăng nhập",
 "Andon alerts":"Cảnh báo Andon","Reasons for holds · Pareto":"Lý do tạm giữ · Pareto",
 "Local demo":"Mô phỏng trên máy","Exit demo":"Thoát ca mẫu","Reset demo":"Làm lại",
 "Open the B001 alert to inspect the hold.":"Chọn cảnh báo B001 để xem lý do tạm giữ.",
 "Check the hole, then choose Recheck.":"Xem lỗi lỗ thủng rồi bấm Kiểm lại.",
 "If the fabric passes inspection, choose Release.":"Nếu vải đã đạt, bấm Duyệt lại.",
 "B001 reached Cutting. Its first QC failure stays in the report.":"B001 đã sang tổ cắt. Báo cáo vẫn ghi nhận lần kiểm đầu không đạt.",
 "In progress":"Bó chưa xong","First pass":"Đạt lần đầu","Holds":"Lượt tạm giữ","No update":"Chưa cập nhật",
 "History":"Lịch sử","Realtime":"Trực tuyến",

 "Sign out":"Đăng xuất","Sign in":"Đăng nhập",Password:"Mật khẩu",Refresh:"Làm mới",
 "QR and history":"Mã QR và lịch sử","Print / PDF":"In / PDF",Bundle:"Bó hàng",
 "All lots":"Tất cả lô","Worker mode":"Chế độ công nhân",Dashboard:"Tổng quan",
 "Fabric QC":"Kiểm vải",Cutting:"Cắt",Printing:"In",Sewing:"May","Final QC":"Kiểm cuối",Packing:"Đóng gói",
 pass:"Đạt",hold:"Tạm giữ",recheck:"Kiểm lại",release:"Duyệt lại",finish:"Hoàn tất",
 held:"Đang giữ",active:"Đang làm",done:"Đã xong",Hole:"Lỗ",Stain:"Vết bẩn",Seam:"Đường may",Other:"Khác",
 "Idle >30 min":"Chờ >30 phút","No alerts":"Không có cảnh báo","No records":"Không có dữ liệu",
 "No assigned shifts":"Chưa được phân ca","Unavailable":"Không có dữ liệu hoặc quyền truy cập",
 "Check history before retrying":"Kiểm tra lịch sử trước khi thử lại","Saved":"Đã lưu",
 "Choose reason":"Chọn lý do",Closed:"Đã đóng",Polling:"Đồng bộ định kỳ",
 "Station only":"Chỉ công đoạn này","Full shift":"Toàn ca","No changes yet":"Chưa có thay đổi",
 "Sign-in failed":"Đăng nhập thất bại","Demo":"Minh họa","Unknown origin":"Không rõ nguồn",
 "Operator entered":"Nhập thủ công","Select bundle":"Chọn bó","Loading":"Đang tải",
 "No NG":"Không có NG","Select shift":"Chọn ca","Read only":"Chỉ xem"
};
let preferred=new URLSearchParams(location.search).get("lang");
try{preferred ||= localStorage.getItem("fv.bundles.language")}catch{}
let vietnamese=preferred?preferred==="vi":navigator.language.startsWith("vi");
let preview=false;
const t=x=>vietnamese?vi[x]||x:x;
const stage=i=>t(["Fabric QC","Cutting","Printing","Sewing","Final QC","Packing"][i]);
const source=x=>t(x==="demo"?"Demo":x==="operator-entered"?"Operator entered":"Unknown origin");
const el=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
const set=(id,value)=>$(id).textContent=value;
const option=(name,value)=>new Option(name,value);
const time=x=>new Date(x).toLocaleString(vietnamese?"vi-VN":"en-GB");
const link=new URLSearchParams(location.hash.slice(1));
let token="",data=null,busy=false,worker=false,selected=link.get("card")||"",socket,live=false;
let shifts=[],dirty=false,reason="",initial=true,lot="";
function translate(){
 document.documentElement.lang=vietnamese?"vi":"en";
 document.querySelectorAll("[data-t]").forEach(n=>n.textContent=t(n.dataset.t));
 if(preview){set("out",t("Exit demo"));set("refresh",t("Reset demo"))}
 document.querySelector("header a").href="../../index.html?lang="+(vietnamese?"vi":"en")+"#dashboard";
 $("bundles").href="../bundles/?lang="+(vietnamese?"vi":"en");
 set("lang",vietnamese?"EN":"VI");
}
translate();
$("welcome").hidden=false;
$("login").hidden=false;
if(!config?.url||!config?.key){
 $("login").hidden=true;set("notice",t("Unavailable"));
}
function sync(){
 if(preview){set("sync",t("Local demo"));return}
 set("sync",data?(live?t("Realtime")+" + ":"")+t("Polling")+" · "+time(data.now):"");
}
function connect(){
 if(!token||socket||!$("shift").value)return;
 const id=$("shift").value,topic="realtime:factory-"+id;
 try{
  const ws=new WebSocket(config.url.replace(/^https:/,"wss:")+"/realtime/v1/websocket?vsn=1.0.0&apikey="+encodeURIComponent(config.key));
  socket=ws;
  let ref=0;
  function send(event,payload,channel=topic){
   ws.send(JSON.stringify({topic:channel,event,payload,ref:String(++ref),join_ref:channel===topic?"1":null}));
  }
  const beat=setInterval(()=>{if(ws.readyState===1)send("heartbeat",{},"phoenix")},25000);
  ws.onopen=()=>{if(socket===ws)send("phx_join",{access_token:token,config:{
   broadcast:{self:false},presence:{key:""},postgres_changes:[
    {event:"*",schema:"public",table:"fv2_signal",filter:"shift=eq."+id}
   ]}})};
  ws.onmessage=e=>{
   if(ws!==socket)return;
   const msg=JSON.parse(e.data);
   if(msg.event==="postgres_changes")refresh();
   if(msg.event==="system"&&msg.payload.extension==="postgres_changes"){
    live=msg.payload.status==="ok";sync();
   }
   if(["phx_error","phx_close"].includes(msg.event)||msg.payload?.status==="error")ws.close();
  };
  ws.onclose=()=>{clearInterval(beat);if(socket===ws)disconnect()};
 }catch{disconnect()}
}
function disconnect(){
 const old=socket;socket=null;live=false;old?.close();sync();
}
async function post(path,body,auth=token){
 const headers={apikey:config.key,"Content-Type":"application/json"};
 if(auth)headers.Authorization="Bearer "+auth;
 const r=await fetch(config.url+path,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error(String(r.status));
 return r.status===204?null:r.json();
}
const rpc=(op,args={})=>post("/rest/v1/rpc/fv_operations",{op,args});
function clear(){
 data=null;set("sync","");$("panel").hidden=true;
 $("excel").onclick=null;
 for(const id of ["alerts","stats","ledger","events","qr","actions","bundle","lot","pareto","scope","title"])$(id).replaceChildren();
}
function logout(){
 if(preview){location.reload();return}
 $("welcome").hidden=false;
 const old=token;token="";disconnect();clear();shifts=[];selected="";reason="";lot="";initial=true;
 set("sync","");$("history").open=false;
 $("shift").replaceChildren();$("login").hidden=false;$("out").hidden=true;
 $("login").reset();set("notice","");
 if(old)post("/auth/v1/logout?scope=local",{},old).catch(()=>{});
}
$("out").onclick=logout;
function lock(value){
 busy=value;
 document.querySelectorAll("button,select").forEach(n=>n.disabled=value&&n.id!=="out");
}
$("login").onsubmit=async e=>{
 e.preventDefault();
 if(busy)return;
 lock(true);set("notice",t("Loading"));
 try{
  const auth=await post("/auth/v1/token?grant_type=password",{email:$("email").value.trim(),password:$("password").value});
  if(!auth.access_token)throw Error();
  $("welcome").hidden=true;token=auth.access_token;$("login").hidden=true;$("out").hidden=false;
 }catch{set("notice",t("Sign-in failed"))}
 finally{$("password").value="";lock(false)}
 if(token)refresh(true);
};
async function refresh(list=false,move=null){
 if(!token)return;
 if(busy){dirty=true;return}
 lock(true);
 const current=token;
 try{
  if(list||!shifts.length){
   const rows=await rpc("list");
   if(token!==current)return;
   shifts=rows;
   const wanted=initial?link.get("shift"):$("shift").value;
   $("shift").replaceChildren(...rows.map(x=>option(x.name+" · "+source(x.source),x.id)));
   if(wanted)$("shift").value=wanted;
   if(!rows.length||!$("shift").value){
    clear();disconnect();set("notice",t(rows.length?"Unavailable":"No assigned shifts"));
    initial=false;shifts=[];return;
   }
   if(initial)worker=rows.find(x=>x.id===$("shift").value).station!==-1;
   initial=false;
  }
  const shift=$("shift").value;
  if(move)await rpc("move",move);
  if(token!==current)return;
  const result=await rpc("read",{shift});
  if(token!==current)return;
  if(result.shift!==shift)throw Error();
  const unchanged=data&&JSON.stringify({...data,now:null})===JSON.stringify({...result,now:null});
  data=result;
  if(move){reason="";set("notice",t("Saved"))}
  else if($("panel").hidden)set("notice","");
  if(unchanged&&worker&&!move)sync();
  else draw();
  connect();
 }catch(e){
  if(token!==current)return;
  clear();disconnect();shifts=[];
  if(e.message==="401")logout();
  set("notice",t(move?"Check history before retrying":"Unavailable"));
 }finally{
  lock(false);
  if(dirty){dirty=false;refresh()}
 }
}
const filtered=()=>data.cards.filter(c=>!lot||c.lot===lot);
function choose(card,open=false){
 selected=card;reason="";$("bundle").value=card;
 $("history").open=open;
 if(preview)draw();else detail();
 if(open)$("detail").scrollIntoView({block:"start"});
}
function detail(){
 const c=filtered().find(x=>x.id===selected);
 $("detail").hidden=!c;
 $("actions").replaceChildren();
 if(!c){
  $("events").replaceChildren();$("qr").replaceChildren();set("title","");
  return;
 }
 set("title",c.code+" · "+c.lot+" · "+stage(c.station)+" · "+t(c.state));
 $("history").querySelector("summary").textContent=t(preview?"History":"QR and history");
 $("qr").hidden=preview;
 if(!preview){
 const qr=qrcode(0,"M");
 qr.addData(location.href.split("#")[0]+"#shift="+data.shift+"&card="+c.id);
 qr.make();$("qr").innerHTML=qr.createSvgTag(4,16);
 }
 $("events").replaceChildren(...c.events.map(e=>el("li",[time(e.at_time),stage(e.station),t(e.action),t(e.reason),e.badge].filter(Boolean).join(" · "))));
 if(!c.events.length)set("events",t("No changes yet"));
 const qc=[0,4].includes(c.station);
 if((preview&&c.code!=="B001")||data.closed||data.station!==c.station||c.state==="done"||!["admin",qc?"qc":"operator"].includes(data.role)){
  set("actions",t("Read only"));return;
 }
 const actions=!qc?["finish"]:c.state==="held"?["recheck"]:[c.state==="active"?"pass":"release","hold"];
 for(const action of actions){
  const btn=el("button",t(action));btn.className=action;
  if(action==="hold"){
   const select=document.createElement("select");
   select.id="reason";select.setAttribute("aria-label",t("Choose reason"));
   select.add(option(t("Choose reason"),""));
   for(const r of ["Hole","Stain","Seam","Other"])select.add(option(t(r),r));
   select.value=reason;select.onchange=()=>reason=select.value;
   $("actions").append(select);
  }
  btn.onclick=()=>{
   if(action==="hold"&&!reason){set("notice",t("Choose reason"));return}
   if(preview){
    set("notice","");c.changed=new Date().toISOString();
    c.events.push({station:0,action,reason:action==="hold"?reason:null,badge:"QC01",at_time:c.changed});
    c.version++;reason="";
    c.state=action==="release"?"active":action==="hold"?"held":"recheck";
    if(action==="release"){c.station=1}
    data.now=c.changed;draw();if(action==="release")$("hint").scrollIntoView({block:"center"});return;
   }
   refresh(false,{shift:c.shift,card:c.id,version:c.version,station:c.station,action,reason:action==="hold"?reason:null});
  };
  $("actions").append(btn);
 }
}
function draw(){
 if(!data)return;
 $("panel").hidden=false;sync();
 if(preview){
  const b=data.cards[0];
  set("hint",t(b.station?"B001 reached Cutting. Its first QC failure stays in the report.":b.state==="recheck"?"If the fabric passes inspection, choose Release.":selected===b.id?"Check the hole, then choose Recheck.":"Open the B001 alert to inspect the hold."));
 }
 const lots=[...new Set(data.cards.map(c=>c.lot))].sort();
 if(lot&&!lots.includes(lot))lots.push(lot);
 $("lot").replaceChildren(option(t("All lots"),""),...lots.map(x=>option(x,x)));
 $("lot").value=lot;
 const cards=filtered(),m=summarize(cards,data.closed||data.now);
 set("scope",[data.name,$("lot").value||t("All lots"),source(data.source),
  preview||data.station===-1?t("Full shift"):t("Station only")+" · "+stage(data.station),
  data.closed?t("Closed"):"",time(data.closed||data.now)].filter(Boolean).join(" · "));
 $("dashboard").hidden=$("report").hidden=worker;
 set("mode",t(worker?"Dashboard":"Worker mode"));
 $("stats").replaceChildren();
 const metrics=[["WIP",m.wip],["FPY",m.fpy],["NG",m.ng],[t("Idle >30 min"),m.idle]];
 for(const [name,n] of metrics){
  const box=el("div",name);box.append(el("small",t(["In progress","First pass","Holds","No update"][$("stats").childElementCount])));box.append(el("strong",cards.length?n:"—"));$("stats").append(box);
 }
 $("alerts").replaceChildren();
 for(const {card,late} of m.alerts){
  const minutes=Math.floor((Date.parse(data.closed||data.now)-Date.parse(card.changed))/60000);
  const btn=el("button",[card.code,stage(card.station),t(card.state),late?t("Idle >30 min")+" ("+minutes+" min)":""].filter(Boolean).join(" · "));
  btn.onclick=()=>choose(card.id,true);$("alerts").append(btn);
 }
 if(!m.alerts.length)set("alerts",t(cards.length?"No alerts":"No records"));
 $("bundle").replaceChildren(option(t(cards.length?"Select bundle":"No records"),""),...cards.map(c=>option(c.code+" · "+stage(c.station)+" · "+t(c.state),c.id)));
 if(!cards.some(c=>c.id===selected)){selected="";reason=""}
 $("bundle").value=selected;detail();
 $("pareto").replaceChildren();
 for(const [name,count,pct] of m.pareto){
  const bar=document.createElement("meter");bar.max=m.ng;bar.value=count;
  $("pareto").append(el("div",t(name)+" · "+count+" · Σ "+pct),bar);
 }
 if(!m.ng)set("pareto",t(cards.length?"No NG":"No records"));
 set("definitions",vietnamese?"WIP = bó chưa xong. FPY = tỷ lệ đạt lần đầu theo bó và điểm QC. NG = số lần giữ, kể cả kiểm lại.":"WIP = unfinished bundles. FPY = first passes per bundle and QC gate. NG = holds including repeats.");
 const rows=cards.flatMap(c=>c.events.map(e=>[c.lot,c.code,e.at_time,stage(e.station),t(e.action),t(e.reason)||"",e.badge]));
 const inventory=cards.map(c=>[c.lot,c.code,stage(c.station),t(c.state),c.changed,c.version]);
 $("ledger").replaceChildren(...[...inventory,...rows].map(r=>el("p",r.join(" · "))));
 $("excel").onclick=()=>{
  const file=snapshot({Summary:[[$("scope").textContent],[data.now],...metrics.map(([k,v])=>[k,cards.length?v:"—"]),
   ["First passes",m.passed],["First checks",m.first],[$("definitions").textContent]],
   Bundles:[["Lot","Bundle","Station","State","Changed","Version"],...inventory],
   Events:[["Lot","Bundle","Time","Station","Action","Reason","Badge"],...rows],
   Pareto:[["Reason","NG","Cumulative %"],...m.pareto]});
  const a=document.createElement("a");a.href=URL.createObjectURL(file);
  a.download="Operations-"+data.name+"-"+($("lot").value||"all")+".xlsx";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
}
$("lang").onclick=()=>{vietnamese=!vietnamese;translate();draw();
 const url=new URL(location.href);
 url.searchParams.set("lang",document.documentElement.lang);
 history.replaceState(null,"",url);
 try{localStorage.setItem("fv.bundles.language",document.documentElement.lang)}catch{}};
$("shift").onchange=()=>{disconnect();selected="";reason="";lot="";clear();refresh()};
$("lot").onchange=()=>{lot=$("lot").value;selected="";reason="";draw()};
$("mode").onclick=()=>{worker=!worker;draw()};
$("bundle").onchange=e=>choose(e.target.value);
function sampleShift(){
 if(token||busy)return;
 preview=true;selected=reason=lot="";worker=false;
 const at=m=>new Date(Date.now()-m*60000).toISOString();
 const cards=Array.from({length:8},(_,i)=>{
  const code="B00"+(i+1),held=i===0,changed=at(3+i);
  return {id:code,code,lot:"L01",station:held?0:1,state:held?"held":"active",
   changed,version:1,events:[{station:0,action:held?"hold":"pass",reason:held?"Hole":null,at_time:changed,badge:"QC01"}]};
 });
 $("history").open=false;data={name:"DEMO",source:"demo",station:0,role:"qc",now:at(0),cards};
 $("shift").replaceChildren(option("DEMO","demo"));
 $("welcome").hidden=$("login").hidden=$("mode").hidden=true;
 $("hint").hidden=$("out").hidden=false;
 $("login").reset();set("notice","");translate();draw();
}
$("demo").onclick=sampleShift;
$("refresh").onclick=()=>preview?sampleShift():refresh(true);
$("pdf").onclick=()=>window.print();
setInterval(()=>{if(!document.hidden&&token&&!busy)refresh()},5000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&token)refresh()});
})();
