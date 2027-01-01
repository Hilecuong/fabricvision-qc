"use strict";
// The host serializes transitions. Only the demo's commands cross the data channel.
room=(()=>{
  const lang=(en,vn)=>vi?vn:en;
  const params=new URLSearchParams(location.hash.slice(1));
  const valid=s=>/^[a-f0-9]{32}$/.test(s);
  const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
  let host=params.get("room"),token=params.get("token");
  let mode=valid(host)&&valid(token)?"guest":"local";
  let phase=mode==="guest"?"invited":"local";
  let peer,channel,timer,pending=false,lastSeen=0,notice="",eventId="",loading;
  const members=new Map(),log=[];
  const guestHash=id=>"#room="+host+"&token="+token+"&bundle="+id;
  const active=()=>mode!=="local";
  const locked=()=>active()&&(phase!=="ready"||pending);
  function refresh(){
    const owner=mode==="host";
    $("room").dataset.status=phase;
    $("roomMode").textContent=phase==="local"?lang("This device only","Chỉ trên máy này"):
      phase==="invited"?lang("Invitation to a shared shift","Lời mời vào ca chung"):
      phase==="connecting"?lang("Connecting…","Đang kết nối…"):
      phase==="offline"?lang("Disconnected · Updates paused","Mất kết nối · Tạm khóa thao tác"):
      owner?lang("Hosting · "+(1+members.size)+" devices","Máy chủ ca · "+(1+members.size)+" máy"):
      lang("Connected to shared shift","Đã kết nối ca chung");
    $("roomHelp").textContent=phase==="offline"?lang("Keep the host open. Reconnect to check the last action before retrying.","Giữ máy chủ mở. Kết nối lại để kiểm tra thao tác cuối trước khi thử lại."):
      !active()?lang("Start a separate demo shift. Other phones join via your invitation QR.","Mở ca mẫu riêng cho cả nhóm. Máy khác dùng camera điện thoại quét mã mời để vào ca."):
      owner?lang("Keep this tab open and awake. Closing it ends the shift. Export before leaving.","Giữ màn hình sáng và mở trang này. Đóng trang sẽ kết thúc ca. Xuất báo cáo trước khi thoát."):
      lang("Scan bundle labels inside this page. A scan opens the card. Confirm receipt only after delivery.","Quét tem bó bằng nút trên trang này. Khi đã nhận hàng, hãy bấm Xác nhận đã nhận.");
    $("roomFooter").textContent=lang("Simulated order. Shared shifts use WebRTC via PeerJS. Anyone with the invite can edit. Only share with trusted devices.","Đơn hàng mô phỏng. Ca chung kết nối qua WebRTC và PeerJS. Ai có mã mời cũng có thể thao tác. Chỉ chia sẻ với người cùng thử.");
    for(const [id,show,en,vn] of [
      ["startRoom",!active(),"Start shared shift","Mở ca chung"],
      ["retry",phase==="offline"||phase==="invited",phase==="invited"?"Join shift":"Reconnect",phase==="invited"?"Vào ca chung":"Kết nối lại"],
      ["invite",owner&&phase==="ready","Invite by QR","Mời bằng QR"],
      ["leaveRoom",active(),owner?"End shift":"Leave",owner?"Kết thúc ca":"Rời ca"],
      ["openEvent",!!eventId,"View "+eventId+" →","Xem bó "+eventId+" →"]]){
      $(id).hidden=!show;$(id).textContent=lang(en,vn);
    }
    $("roomNotice").textContent=pending?lang("Waiting for confirmation…","Đang chờ máy chủ xác nhận…"):notice;
    $("reset").disabled=active();
    $("advance").disabled=active()||state.time>=1439;
    for(const btn of $("action").querySelectorAll("button"))btn.disabled=locked()||state.time>=1439;
  }
  function load(){
    if(window.Peer)return Promise.resolve();
    if(!loading)loading=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="vendor/peerjs.js";
      script.onload=resolve;
      script.onerror=()=>{loading=null;reject(Error("PeerJS"))};
      document.head.append(script);
    });
    return loading;
  }
  function apply(cmd){
    if(!cmd||state.time>=1439)return false;
    const b=state.rows.find(r=>r.id===cmd.id);
    if(!b||cmd.version!==b.events.length||!allowed(b).includes(cmd.action))return false;
    const notes=cmd.action==="Rework"?["Replaced affected pieces","Repaired affected pieces"]:
      ["Hold","Fail again"].includes(cmd.action)?["Hole","Stain","Other"]:[""];
    if(!notes.includes(cmd.note))return false;
    step(b,++state.time,cmd.action,cmd.note);
    log.push({id:b.id,version:cmd.version,action:cmd.action,note:cmd.note});
    return true;
  }
  function display(cmd){
    const target=state.rows.find(r=>r.id===cmd.id);
    eventId=cmd.id;
    notice=clock(state.time)+" · "+cmd.id+" · "+t(stages[target.stage])+" · "+t(target.status);
    if(cmd.action==="Send"&&cmd.id!==selected){
      const alert=$("incoming");
      alert.textContent=lang("Incoming · ","Chờ nhận · ")+cmd.id+" → "+t(stages[target.stage]);
      alert.onclick=()=>{alert.hidden=true;lookup(cmd.id)};
      alert.hidden=false;
      clearTimeout(alert.expiry);
      alert.expiry=setTimeout(()=>alert.hidden=true,8000);
    }else $("incoming").hidden=true;
    const choice=$("action").querySelector("select")?.value;
    render();
    const select=$("action").querySelector("select");
    if(cmd.id!==selected&&select&&choice)select.value=choice;
  }
  function reject(){
    notice=lang("Already changed. Check the current status.","Bó hàng đã thay đổi. Kiểm tra lại trạng thái hiện tại.");
    render();
  }
  function accept(cmd,sender){
    if(phase!=="ready"||!apply(cmd)){
      if(sender)sender.send({type:"reject"});
      else reject();
      return;
    }
    for(const c of members.keys())if(c.open)c.send({type:"event",cmd:log.at(-1),ack:c===sender});
    display(cmd);
  }
  function submit(b,action,note){
    if(locked())return;
    const cmd={id:b.id,version:b.events.length,action,note};
    if(mode==="host")return accept(cmd);
    if(!channel?.open)return offline();
    pending=true;refresh();
    channel.send({type:"request",cmd});
  }
  function attach(c){
    if(mode!=="host"||c.metadata?.token!==token||members.size>=10){c.close();return}
    c.on("open",()=>{
      if(members.size>=10||phase!=="ready"){c.close();return}
      members.set(c,Date.now());
      c.send({type:"snapshot",log});
      refresh();
    });
    c.on("data",m=>{
      if(!members.has(c))return;
      members.set(c,Date.now());
      if(m?.type==="request")accept(m.cmd,c);
    });
    const drop=()=>{if(members.delete(c))refresh()};
    c.on("close",drop);c.on("error",drop);
  }
  function receive(m){
    lastSeen=Date.now();
    if(m?.type==="ping"){channel.send({type:"pong"});return}
    if(m?.type==="snapshot"&&phase==="connecting"){
      if(!Array.isArray(m.log)||m.log.length>809)return offline();
      state=example();log.length=0;
      if(!m.log.every(apply))return offline();
      phase="ready";notice=lang("Up to date","Đã cập nhật dữ liệu ca");render();
    }else if(m?.type==="event"&&phase==="ready"){
      if(!apply(m.cmd))return offline();
      if(m.ack)pending=false;
      display(m.cmd);
    }else if(m?.type==="reject"){pending=false;reject()}
  }
  let generation=0;
  function stop(){
    generation++;
    $("incoming").hidden=true;
    clearInterval(timer);
    members.clear();
    peer?.destroy();peer=null;channel=null;pending=false;
  }
  function offline(){
    stop();phase="offline";notice="";eventId="";
    $("shareRoom").close();
    refresh();
  }
  async function connect(){
    stop();
    const turn=generation;
    phase="connecting";notice="";eventId="";lastSeen=Date.now();render();
    timer=setInterval(()=>{
      if(turn!==generation)return;
      const now=Date.now();
      if((phase==="connecting"||mode==="guest")&&now-lastSeen>18000)return offline();
      for(const [c,seen] of members){
        if(now-seen>15000){members.delete(c);c.close();refresh()}
        else if(c.open)c.send({type:"ping"});
      }
    },3000);
    try{
      await load();
      if(turn!==generation)return;
      const owner=mode==="host";
      peer=new Peer("fv-"+(owner?host:random()),{debug:0});
      const fail=()=>{if(turn===generation)offline()};
      peer.on("error",fail);
      peer.on("disconnected",fail);
      peer.on("connection",c=>{if(turn===generation)attach(c)});
      peer.on("open",()=>{
        if(turn!==generation)return;
        if(owner){phase="ready";refresh();return}
        channel=peer.connect("fv-"+host,{reliable:true,serialization:"json",metadata:{token}});
        channel.on("data",m=>{if(turn===generation)receive(m)});
        channel.on("close",fail);channel.on("error",fail);
      });
    }catch{if(turn===generation)offline()}
  }
  $("startRoom").onclick=()=>{
    mode="host";host=random();token=random();
    state=example();review=null;log.length=0;
    connect();
  };
  $("retry").onclick=connect;
  $("leaveRoom").onclick=()=>{
    if(mode==="host"&&log.length&&!confirm(lang("End the shared shift and discard its history?","Kết thúc ca chung và xóa lịch sử ca này?")))return;
    stop();mode="local";
    history.replaceState(null,"","#"+selected);
    location.reload();
  };
  window.addEventListener("beforeunload",event=>{
    if(mode==="host"&&log.length){event.preventDefault();event.returnValue=true}
  });
  window.addEventListener("pagehide",()=>{if(active())offline()});
  window.addEventListener("offline",()=>{if(active()&&phase!=="invited")offline()});
  $("invite").onclick=()=>{
    const url=new URL("./",location.href);
    url.searchParams.set("lang",vi?"vi":"en");url.hash=guestHash(selected);
    $("inviteCode").innerHTML=qrSvg(url.href);
    $("inviteLink").value=url.href;
    $("inviteTitle").textContent=lang("Join this shift","Vào ca chung");
    $("inviteHelp").textContent=lang("Scan with the other phone’s camera, open the link and tap Join shift. Only invite trusted people.","Dùng camera của điện thoại khác quét mã này, mở liên kết và bấm Vào ca chung. Chỉ mời người cùng thử.");
    $("copyRoom").textContent=lang("Copy invitation","Sao chép liên kết mời");
    $("closeInvite").textContent=lang("Close","Đóng");
    $("shareRoom").showModal();
  };
  $("closeInvite").onclick=()=>$("shareRoom").close();
  $("copyRoom").onclick=async()=>{
    try{await navigator.clipboard.writeText($("inviteLink").value);$("copyRoom").textContent=lang("Copied","Đã sao chép")}
    catch{$("inviteLink").select()}
  };
  $("openEvent").onclick=()=>lookup(eventId);
  if(mode==="guest"){
    state=example();
    if(state.rows.some(r=>r.id===params.get("bundle")))selected=params.get("bundle");
  }
  return {get active(){return active()},get guest(){return mode==="guest"},guestHash,refresh,submit};
})();
render();
