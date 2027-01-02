"use strict";
window.BundleCamera=(()=>{
  const dialog=document.createElement("dialog");
  dialog.className="inspection-window";
  const close=document.createElement("button");
  const frame=document.createElement("iframe");
  frame.allow="camera 'self'";
  dialog.append(close,frame);
  document.body.append(dialog);
  let request=null, pending=null;
  close.onclick=()=>dialog.close();
  dialog.onclose=()=>{request=null;frame.src="about:blank"};
  function reset(){
    pending=null;
    if(dialog.open)dialog.close();
  }
  function describe(e,vi){
    return [e.engine,e.count+(vi?" vùng nghi lỗ":e.count===1?" possible hole":" possible holes"),
      e.threshold===null?"":(vi?"Ngưỡng ":"Threshold ")+e.threshold.toFixed(2),
      ShiftClock.format(e.at)].filter(Boolean).join(" · ");
  }
  window.addEventListener("message",event=>{
    const msg=event.data,e=msg?.evidence;
    if(event.origin!==location.origin||event.source!==frame.contentWindow||!dialog.open||
       !request||msg?.type!=="fv-hole"||msg.bundle!==request.id||!e||
       !Number.isInteger(e.count)||e.count<0||e.count>512||
       !Number.isFinite(e.at)||Math.abs(Date.now()-e.at)>10000)return;
    if(["V80","V46"].includes(e.engine)?e.threshold!==null:!(e.engine==="YOLO"&&Number.isFinite(e.threshold)&&e.threshold>=.05&&e.threshold<=.95))return;
    pending={key:request.key,evidence:{engine:e.engine,count:e.count,threshold:e.threshold,at:Math.round(ShiftClock.now())}};
    const refresh=request.refresh;
    dialog.close();
    refresh();
  });
  function attach(panel,id,key,vi,refresh){
    if(request&&request.key!==key)reset();
    const open=document.createElement("button");
    open.type="button";
    open.textContent=(vi?"Kiểm bằng camera · ":"Camera inspection · ")+id;
    open.onclick=()=>{
      request={key,id,refresh};
      close.textContent=vi?"Đóng camera":"Close camera";
      frame.title=open.textContent;
      frame.src="../../live.html?lang="+(vi?"vi":"en")+"&bundle="+id;
      dialog.showModal();
    };
    panel.append(open);
    if(pending?.key!==key)return;
    const info=document.createElement("p");
    info.textContent=describe(pending.evidence,vi)+(vi?" · Xác nhận OK/NG bên dưới":" · Confirm OK/NG below");
    const discard=document.createElement("button");
    discard.type="button";
    discard.textContent=vi?"Bỏ kết quả AI":"Discard AI result";
    discard.onclick=()=>{reset();refresh()};
    panel.append(info,discard);
  }
  function take(key){
    if(pending?.key!==key)return null;
    const e=pending.evidence;
    pending=null;
    return e;
  }
  function store(key,e){
    try{localStorage.setItem("fv.camera."+key,JSON.stringify(e));return true}catch{return false}
  }
  function read(key,vi){
    try{
      const e=JSON.parse(localStorage.getItem("fv.camera."+key));
      return e?describe(e,vi)+(vi?" · AI trên máy này":" · AI on this device"):"";
    }catch{return ""}
  }
  return {attach,reset,describe,take,store,read,peek:key=>pending?.key===key?pending.evidence:null};
})();
