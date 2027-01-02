"use strict";
const $=id=>document.getElementById(id);
const {example,stages,totals,waiting,late,order,size,step,allowed}=Bundles;
const key="fv.bundle.demo.1";
let state=example(), stored=null, selected="B003", review=null;
const current=()=>state.rows.find(b=>b.id===selected);
let room=null;
const clock=t=>[Math.floor(t/60),t%60].map(v=>String(v).padStart(2,"0")).join(":");
const unit=()=>vi?" phút":" min";
const format=x=>x==null?"—":Number(x.toFixed(1)).toLocaleString(vi?"vi-VN":"en-US");
function warning(){
  $("storage").textContent=t("Storage unavailable. Changes stay in this tab until reload.");
}
try {
  stored=localStorage.getItem(key);
  if(stored) state=JSON.parse(stored);
} catch {warning()}
function save(){
  try {
    if(stored!==localStorage.getItem(key)){location.reload();return}
    const next=JSON.stringify(state);
    localStorage.setItem(key,next);
    stored=next;
  } catch {warning()}
  render();
}
window.addEventListener("storage",e=>{if(!room?.active&&e.key===key) location.reload()});
window.addEventListener("pageshow",e=>{if(!room?.active&&e.persisted)location.reload()});
function element(tag,text,style){
  const node=document.createElement(tag);
  node.textContent=t(text);
  if(style)node.className=style;
  return node;
}
function badge(b){
  const delay=late(b,state.time);
  return element("span",delay?"Delayed":b.status,"tag "+(b.ncr?"red":delay?"amber":""));
}
function openCard(id,focus=true){
  if(selected!==id)BundleCamera.reset();
  selected=id;
  history.replaceState(null,"",room?.guest?room.guestHash(id):"#"+id);
  render();
  if(focus) $("card").focus({preventScroll:true});
  if(focus)$("card").scrollIntoView({block:"nearest"});
}
function register(){
  const rows=$("rows"), filter=$("filter").value;
  rows.replaceChildren();
  const sorted=["Waiting","Delayed"].includes(filter)
    ? [...state.rows].sort((a,b)=>waiting(b,state.time)-waiting(a,state.time)) : state.rows;
  for(const b of sorted){
    if(filter!=="All bundles"&&!(filter==="Delayed"?late(b,state.time):filter==="Quality hold"?b.ncr:b.status===filter))continue;
    const tr=rows.insertRow();
    if(selected===b.id)tr.className="active";
    tr.insertCell().append(element("button",b.id));
    tr.insertCell().textContent=t(stages[b.stage]);
    tr.insertCell().textContent=b.status==="Waiting"?waiting(b,state.time)+unit():"—";
    tr.insertCell().append(badge(b));
    tr.onclick=()=>openCard(b.id);
  }
  if(!rows.children.length){
    const cell=rows.insertRow().insertCell();
    cell.colSpan=4;cell.textContent=t("No matching bundles. Try All bundles.");
  }
}
function qrText(id){
  const url=new URL("./",location.href);
  url.hash=id;
  if(vi)url.searchParams.set("lang","vi");
  return url.href;
}
function label(id){
  return qrSvg(qrText(id));
}
function qrSvg(text){
  const code=qrcode(0,"M");
  code.addData(text);
  code.make();
  return code.createSvgTag(4,16);
}
function controls(b){
  const panel=$("action");
  const title=(b.ncr||t(stages[b.stage]))+" · "+t(b.status);
  panel.replaceChildren(element("b",title));
  if(b.ncr)panel.append(element("p",t("Transfer locked until QC passes reinspection.")));
  if(b.status==="Completed"){panel.append(element("p",t("Packed and complete.")));return}
  const actions=allowed(b);
  const buttons=element("div","");
  const options=element("select","");
  if(actions.includes("Hold")||b.ncr){
    const repairs=actions.includes("Rework");
    options.setAttribute("aria-label",t(repairs?"Corrective action":"Defect"));
    for(const item of repairs?["Replaced affected pieces","Repaired affected pieces"]:["Hole","Stain","Other"])
      options.add(new Option(t(item),item));
    if(b.ncr&&!repairs) options.value=b.events.find(e=>e.ncr===b.ncr).note.split(" · ")[0];
    panel.append(options);
  }
  const labels={Pass:"OK · Pass",Hold:"NG · Hold",Rework:"Record rework",Release:t("Recheck OK · Release"),"Fail again":"Still NG",Receive:"Confirm receipt",Send:(vi?"Chuyển sang ":"Send to ")+t(stages[b.stage+1]),Finish:b.stage===5?"Complete packing":(vi?"Đã làm xong khâu ":"Finish ")+t(stages[b.stage])};
  const cameraKey=b.id+"."+b.events.length;
  if(!room?.active&&actions.includes("Hold"))
    BundleCamera.attach(panel,b.id,cameraKey,vi,render);
  function commit(action,note){
    if(b!==current()||state.time>=1439)return;
    if(room?.active)return room.submit(b,action,note);
    const ai=BundleCamera.take(cameraKey);
    if(ai&&!note.includes("Sample "))note=[note||"OK",BundleCamera.describe(ai,false)].join(" · ");
    step(b,state.time+1,action,note);
    state.time++;
    if(b.id==="B003")review=null;
    save();
  }
  if(!room?.active&&actions.includes("Hold")&&b.id==="B003"&&b.stage===0){
    if(review){
      const {decision,defect,sample,threshold,flagged}=review;
      const note=[defect||"OK",sample,"threshold "+threshold,flagged?"AI flagged":"No flag"].join(" · ");
      panel.append(element("p",noteText(note)));
      const apply=element("button",vi?"Ghi "+decision+" cho B003":"Apply "+decision+" to B003","primary");
      apply.onclick=()=>commit(decision==="NG"?"Hold":"Pass",note);
      panel.append(apply);
    }
    const link=element("a",t("Review a fabric sample →"));
    link.href="../../index.html#inspection";
    panel.append(element("p",t("Use a demo decision below or link a saved inspection.")),link);
  }
  for(const action of actions){
    const button=element("button",labels[action],["Hold","Fail again"].includes(action)?"warn":"primary");
    button.onclick=()=>commit(action,["Hold","Rework","Fail again"].includes(action)?options.value:"");
    buttons.append(button);
  }
  panel.append(buttons);
  if(state.time>=1439){
    panel.querySelectorAll("button").forEach(btn=>btn.disabled=true);
    panel.append(element("p",t("Shift ended. Export and reset the demo.")));
  }
}
function handoffs(trips){
  const stations=Bundles.queues(trips);
  const oldest=stations.flatMap(s=>s.open).sort((a,b)=>a.sent-b.sent||a.id.localeCompare(b.id))[0];
  $("priority").replaceChildren();
  if(oldest){
    const button=element("button",oldest.id+" → "+t(stages[oldest.to])+" · "+oldest.minutes+unit());
    button.onclick=()=>lookup(oldest.id);
    $("priority").append(vi?"Chờ lâu nhất ":"Longest wait ",button);
  }else $("priority").textContent=t("All dispatched bundles received");
  const peak=Math.max(1,...stations.map(s=>s.open.length));
  $("queue").replaceChildren(...stations.map(s=>{
    const button=element("button","","station");
    button.disabled=!s.open.length;
    button.onclick=()=>lookup(s.open[0].id);
    const track=element("span","","track");
    const fill=element("span","","fill");
    fill.style.width=100*s.open.length/peak+"%";
    const overdue=element("span","","overdue");
    overdue.style.width=100*s.delayed/Math.max(1,s.open.length)+"%";
    fill.append(overdue);
    track.append(fill);
    button.append(element("b",s.name),track,
      element("span",s.open.length+(vi?" bó chờ · ":" waiting · ")+s.delayed+(vi?" bó trễ":" delayed"),s.delayed?"attention":""),
      element("span",s.open.length?(vi?"Mở ":"Open ")+s.open[0].id+" →":"Queue clear"),
      element("span",s.count?(vi?"TB ":"Avg. ")+format(s.mean)+unit()+" · "+s.lateReceipts+"/"+s.count+(vi?" lượt nhận trễ":" late receipts"):"No receipts yet","summary"));
    return button;
  }));
}
function render(){
  window.ShiftClock?.tick();
  $("clock").textContent=clock(state.time);
  $("advance").disabled=state.time>=1439;
  const m=totals(state);
  $("metrics").replaceChildren();
  for(const [title,value] of [["Packed · pcs",m.done],["WIP · pcs",m.wip],["Quality holds",m.held],["Delayed ≥ 30 min",m.delayed],["Fabric first pass",format(m.yield)+"%"]]){
    const box=element("div",title);
    box.append(element("strong",value));
    $("metrics").append(box);
  }
  $("more").textContent=vi?`Hoàn thành trung bình ${format(m.lead)} phút · Năng suất ${format(m.rate)} chiếc/giờ · Đúng hạn ${format(m.onTime)}%`:"Average lead time "+format(m.lead)+" min · Throughput "+format(m.rate)+" pcs/h · On time "+format(m.onTime)+"%";
  register();
  const trips=Bundles.transfers(state);
  handoffs(trips);
  const b=current();
  if(window.FV_STAFF && $("staffShortcut")){
    $("staffShortcut").hidden=!!room?.active;
    $("demoNote").textContent=vi?"Bản thử · Thời gian chờ mô phỏng":"Demo · Simulated waiting times";
    $("staffCard").href="staff.html?lang="+(vi?"vi":"en")+"#"+b.id;
    $("staffCard").textContent=(vi?"Mở ca nhân viên · ":"Open staff shift · ")+b.id+" →";
  }
  $("selected").textContent=b.id+" · "+size+(vi?" chiếc":" pcs");
  $("badge").replaceChildren(badge(b));
  $("qr").innerHTML=label(b.id);
  $("route").replaceChildren(...stages.map((s,i)=>element("span",s,i<b.stage||b.status==="Completed"?"past":i===b.stage?"current":"")));
  controls(b);
  room?.refresh();
  $("history").replaceChildren(...b.events.slice().reverse().map(e=>{
    const item=element("li","");
    const text=element("div",t(stages[e.stage])+" · "+t(e.action));
    const trip=e.action==="Receive"&&trips.find(t=>t.id===b.id&&t.to===e.stage&&t.received===e.time);
    const duration=trip&&((vi?"Từ ":"From ")+t(stages[trip.from])+" · "+trip.minutes+unit()+(trip.delayed?(vi?" · Nhận trễ":" · Late receipt"):""));
    text.append(element("p",[e.ncr,noteText(e.note),duration].filter(Boolean).join(" · "),trip?.delayed?"attention":""));
    item.append(element("time",clock(e.time)),text);
    return item;
  }));
  const demo=state.rows[2];
  $("tip").textContent=demo.ncr?t("B003 is locked. Record rework, then recheck before release."):demo.stage===0&&demo.status==="Processing"?t("Choose NG · Hold on B003 to open a report and block transfer."):demo.status==="Ready"?t("Send B003 to the next station, then confirm receipt."):t("Check the time-stamped handoff in B003’s history.");
}

function lookup(value){
  const id=String(value).trim().split("#").pop().toUpperCase();
  if(!state.rows.some(b=>b.id===id)||!(value.trim().toUpperCase()===id||value===qrText(id)||value===new URL("./#"+id,location.href).href||value===new URL("./?lang=vi#"+id,location.href).href))return false;
  $("filter").selectedIndex=0;
  $("message").textContent="";
  $("code").value="";
  openCard(id);
  return true;
}
$("lookup").onsubmit=e=>{
  e.preventDefault();
  if(!lookup($("code").value))$("message").textContent=t("Unknown bundle. Enter B001 to B040.");
};
$("filter").onchange=register;
$("quick-scan").onclick=()=>$("scan").click();
$("quick-entry").onclick=()=>{
  $("code").focus();
  $("code").select();
  $("lookup").scrollIntoView({block:"center"});
};
$("try").onclick=()=>lookup("B003");
$("advance").onclick=()=>{if(room?.active)return;state.time=Math.min(1439,state.time+15);save()};
$("reset").onclick=()=>{
  if(room?.active)return;
  if(!confirm(t("Reset the 40 simulated bundles and their history in this browser?")))return;
  BundleCamera.reset();state=example();review=null;lookup("B003");save();
};
$("qr").onclick=()=>{
  $("big").innerHTML=label(selected);
  $("labelId").textContent=selected;
  $("label").showModal();
};
$("print").onclick=()=>window.print();
document.querySelectorAll(".close").forEach(btn=>btn.onclick=()=>btn.closest("dialog").close());

function download(name,blob){
  const link=element("a","");
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function events(){
  return [["Order","Lot","Bundle","Pieces","Time","Station","Action","Report","Note"],...state.rows.flatMap(b=>b.events.map(e=>[order,"L01",b.id,size,clock(e.time),stages[e.stage],e.action,e.ncr||"",e.note]))];
}
function transferRows(){
  return [["Order","Bundle","From","To","Sent",vi?"Giờ nhận":"Received","Minutes","Status","Delay 30+ min","As of"],
    ...Bundles.transfers(state).map(t=>[order,t.id,stages[t.from],stages[t.to],clock(t.sent),
      t.received==null?"":clock(t.received),t.minutes,t.received==null?"Waiting":"Received",t.delayed?"Yes":"No",clock(state.time)])];
}
function translatedRows(table){
  return vi?table.map(row=>row.map(v=>typeof v==="string"?noteText(v):v)):table;
}
function csv(name,table){
  const rows=translatedRows(table).map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(","));
  download(name+".csv",new Blob(["\ufeff"+rows.join("\r\n")],{type:"text/csv;charset=utf-8"}));
}
$("csv").onclick=()=>csv(order,events());
$("trips").onclick=()=>csv(order+"-transfers",transferRows());
$("excel").onclick=()=>{
  const register=[["Order","Bundle","Lot","Size","Pieces","Station","Status","Waiting minutes","Open NCR"],...state.rows.map(b=>[order,b.id,"L01","M",size,stages[b.stage],b.status,waiting(b,state.time),b.ncr||""])];
  download(order+".xlsx",snapshot({[t("Register")]:translatedRows(register),[t("History")]:translatedRows(events()),[t("Transfers")]:translatedRows(transferRows())}));
};
const reader=$("reader"),video=reader.querySelector("video"),canvas=document.createElement("canvas");
const ctx=canvas.getContext("2d",{willReadFrequently:true});
let stream,timer,decoder,session=0;
function loadDecoder(){
  if(window.jsQR)return Promise.resolve();
  if(!decoder)decoder=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="vendor/jsQR.js";
    script.onload=resolve;
    script.onerror=()=>{decoder=null;script.remove();reject(new Error("QR decoder unavailable"))};
    document.head.append(script);
  });
  return decoder;
}
function stop(){
  session++;
  clearInterval(timer);
  stream?.getTracks().forEach(track=>track.stop());
  video.srcObject=null;
}
reader.onclose=stop;
window.addEventListener("pagehide",stop);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&reader.open)stop()});
function decode(source,w,h){
  if(!w||!h)return;
  const scale=Math.min(1,960/Math.max(w,h));
  canvas.width=Math.max(1,w*scale);canvas.height=Math.max(1,h*scale);
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  const result=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
  if(result&&lookup(result.data)){
    stop();reader.close();return;
  }
  if(result||source!==video)$("feedback").textContent=t("No matching label. Try a clearer image or enter the bundle ID.");
}
$("scan").onclick=async()=>{
  const turn=++session;
  reader.showModal();
  $("image").value="";
  $("feedback").textContent=t("Point the camera at a FabricVision label.");
  try{
    await loadDecoder();
    if(turn!==session)return;
    const cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    if(turn!==session||!reader.open){cam.getTracks().forEach(t=>t.stop());return}
    video.srcObject=stream=cam;
    timer=setInterval(()=>{if(video.readyState>=2)decode(video,video.videoWidth,video.videoHeight)},220);
  }catch{
    if(turn===session)$("feedback").textContent=window.jsQR
      ?t("Camera unavailable. Choose a label image or close and type an ID.")
      :t("Scanner unavailable. Close and retry or enter a bundle ID.");
  }
};
$("image").onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  stop();
  const turn=session;
  $("feedback").textContent=t("Reading label…");
  try{
    await loadDecoder();
    if(turn!==session||!reader.open)return;
    const bitmap=await createImageBitmap(file);
    try{
      if(turn===session&&reader.open)decode(bitmap,bitmap.width,bitmap.height);
    }finally{bitmap.close()}
  }catch{if(turn===session)$("feedback").textContent=t("Could not read the image. Try PNG or JPEG.")}
};
$("locale").onchange=()=>{
  const choice=$("action").querySelector("select")?.value;
  vi=$("locale").value==="vi";
  try{localStorage.setItem(languageKey,vi?"vi":"en")}catch{}
  const url=new URL(location.href);
  url.searchParams.set("lang",vi?"vi":"en");
  history.replaceState(null,"",url);
  $("message").textContent="";
  translatePage();
  render();
  if(choice)$("action").querySelector("select").value=choice;
  if($("storage").textContent)warning();
};
if(location.hash==="#review"){
  try{
    const r=JSON.parse(sessionStorage.getItem("fv.review.bundle"));
    sessionStorage.removeItem("fv.review.bundle");
    if(r&&["OK","NG"].includes(r.decision)&&/^Sample [A-Z]$/.test(r.sample)&&/^[01]\.\d\d$/.test(r.threshold)&&/^[A-Za-z -]{0,50}$/.test(r.defect))review=r;
  }catch{warning()}
  if(!review||state.rows[2].stage!==0||state.rows[2].status!=="Processing"){
    $("message").textContent=t("B003 needs a fresh fabric check. Reset the demo and save a new review.");
    review=null;
  }
  openCard("B003");
}else{
  const hash=location.hash.slice(1);
  if(!hash||!lookup(hash))render();
}
window.addEventListener("hashchange",()=>lookup(location.hash.slice(1)));
