"use strict";
(()=>{
  const $=id=>document.getElementById(id), config=window.FV_STAFF;
  const words={admin:"Quản lý",operator:"Công nhân",qc:"Kiểm hàng",viewer:"Chỉ xem",disabled:"Khóa quyền",
    "Fabric QC":"Kiểm vải",Cutting:"Cắt",Printing:"In",Sewing:"May","Final QC":"Kiểm cuối",Packing:"Đóng gói",
    Processing:"Đang làm",Waiting:"Chờ nhận",Ready:"Sẵn sàng chuyển","Quality hold":"Tạm giữ",Recheck:"Chờ kiểm lại",Completed:"Đã đóng gói",
    Pass:"OK · Đạt",Hold:"NG · Tạm giữ",Release:"Kiểm lại đạt · Bỏ giữ","Fail again":"Vẫn lỗi",Receive:"Xác nhận đã nhận",Send:"Chuyển hàng",Finish:"Hoàn thành",Rework:"Ghi nhận đã xử lý",
    Replaced:"Thay chi tiết lỗi",Repaired:"Sửa chi tiết lỗi",Hole:"Lỗ thủng",Stain:"Vết bẩn",Other:"Khác"};
  const query=new URLSearchParams(location.search);
  let vi=query.get("lang")!=="en",session=null,data=null,sid=null,code=/^#B0(?:0[1-9]|[1-3][0-9]|40)$/.test(location.hash)?location.hash.slice(1):"B003",busy=false,online=false;
  let polling=false,revision=0;
  const shiftId=value=>/^[1-9][0-9]{0,14}$/.test(value)?Number(value):null;
  sid=shiftId(query.get("shift"));
  const lang=(vn,en)=>vi?vn:en;
  const t=x=>lang(words[x]||x,x);
  const node=(tag,text,click)=>{
    const el=document.createElement(tag);el.textContent=text;if(click)el.onclick=click;return el;
  };
  const option=x=>new Option(t(x),x);
  const labels=[...document.querySelectorAll("[data-en]")].map(el=>[el,el.textContent]);
  function translate(){
    document.documentElement.lang=$("language").value=lang("vi","en");
    for(const [el,vn] of labels)el.textContent=lang(vn,el.dataset.en);
    $("role").replaceChildren(...["viewer","operator","qc","disabled"].map(option));
    ShiftClock.tick();
    if(data){draw();lock()}
    if(!config)message(lang("Máy chủ nhân viên chưa được kết nối. Hãy dùng bản thử.","Staff server not connected. Use the demo."),true);
  }
  $("language").onchange=()=>{vi=$("language").value==="vi";translate()};
  function message(text,error=false){$("notice").textContent=text;$("notice").className=error?"error":""}
  async function request(path,body,token){
    const headers={apikey:config.key,"Content-Type":"application/json"};
    if(token)headers.Authorization="Bearer "+token;
    const r=await fetch(config.url+path,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
    const value=await r.json().catch(()=>null);
    if(!r.ok&&r.status===404&&value?.code==="PGRST202")throw Error("FV_NO_CAMERA_RPC");
    if(!r.ok)throw Error(r.status===401?"FV_DENIED":value?.message||"FV_REQUEST");
    return value;
  }
  const rpc=(op,args={})=>request("/rest/v1/rpc/fv_shift",{op,args},session.access_token);
  const selected=()=>data?.cards.find(b=>b.code===code);
  const stage=b=>t(Bundles.stages[b.stage]);
  const can=act=>data.role==="admin"||data.role===(["Hold","Pass","Release","Fail again"].includes(act)?"qc":"operator");
  const date=ShiftClock.format;
  const evidenceKey=(shift,id,version)=>[shift,id,version].join(".");
  function draw(){
    $("identity").textContent=data.badge+" · "+t(data.role);
    $("admin").hidden=data.role!=="admin";
    $("shift").replaceChildren(...data.shifts.map(s=>new Option(s.name+(s.closed?lang(" · Đã chốt"," · Closed"):""),s.id)));
    $("shift").value=data.shift;
    const shift=data.shifts.find(s=>s.id===data.shift);
    $("close").disabled=!shift||!!shift.closed;
    $("active").hidden=!shift;
    $("summary").textContent=shift?date(shift.opened)+" · "+shift.creator+(shift.closed?" → "+date(shift.closed)+" · "+shift.closer:""):lang("Chưa có ca. Quản lý có thể mở ca mới.","No shift yet. An admin can open one.");
    if(!shift){
      BundleCamera.reset();
      if(sid!==null)$("summary").textContent=lang("Không tìm thấy ca trên tem. Hãy kiểm tra lại mã ca.","Shift on label not found. Check the shift ID.");
      return;
    }
    const b=selected();
    const button=x=>node("button",x.code+" · "+stage(x)+" · "+t(x.status),()=>choose(x.code));
    $("waiting").replaceChildren(...data.cards.filter(x=>x.status==="Waiting").map(button));
    $("rows").replaceChildren(...data.cards.map(button));
    $("cardTitle").textContent=code+" · "+stage(b)+" · "+t(b.status);
    const sent=data.history.find(h=>h.action==="Send");
    $("elapsed").hidden=!!shift.closed||b.status!=="Waiting"||!sent;
    if(!$("elapsed").hidden)$("elapsed").dataset.sent=Date.parse(sent.at);
    ShiftClock.tick();
    const qr=qrcode(0,"M");qr.addData(new URL("staff.html?lang="+lang("vi","en")+"&shift="+shift.id+"#"+code,location.href).href);qr.make();$("tag").innerHTML=qr.createSvgTag(4,16);
    $("log").replaceChildren(...data.history.map(h=>node("li",date(h.at)+" · "+h.badge+" · "+t(h.role)+" · "+t(h.action)+" · "+stage(h)+(h.note?" · "+t(h.note):""))));
    for(const [i,h] of data.history.entries()){
      const detail=h.ai?BundleCamera.describe(h.ai,vi):BundleCamera.read(evidenceKey(shift.id,b.code,h.version),vi);
      if(detail){
        const line=node("div",detail+(h.ai?lang(" · Đã đồng bộ"," · Synced"):""));
        line.className="ai-detail";
        $("log").children[i].append(line);
      }
    }
    $("buttons").replaceChildren();
    if(shift.closed){BundleCamera.reset();return}
    const actions=Bundles.allowed(b).filter(can);
    const select=node("select","");select.setAttribute("aria-label",lang("Lỗi hoặc cách sửa","Defect or repair"));
    if(actions.some(a=>["Hold","Fail again","Rework"].includes(a))){
      select.append(...(actions.includes("Rework")?["Replaced","Repaired"]:["Hole","Stain","Other"]).map(option));
      $("buttons").append(select);
    }
    if(!actions.includes("Hold"))BundleCamera.reset();
    else BundleCamera.attach($("buttons"),b.code,evidenceKey(shift.id,b.code,b.version),vi,draw);
    for(const action of actions){
      const btn=node("button",t(action)+(action==="Send"?" → "+t(Bundles.stages[b.stage+1]):""),()=>{
        const note=["Hold","Fail again","Rework"].includes(action)?select.value:"";
        run("move",{shift:shift.id,code:b.code,version:b.version,action,note});
      });
      btn.className=["Hold","Fail again"].includes(action)?"warn":"primary";
      $("buttons").append(btn);
    }
    if(!actions.length&&b.status!=="Completed")$("buttons").textContent=lang("Chờ người có quyền thực hiện bước tiếp theo.","Waiting for the assigned role.");
  }
  function lock(){
    for(const el of document.querySelectorAll("#desk input,#desk button,#desk select")){
      el.disabled=busy||!online&&el.id!=="shift"||el.id==="close"&&!data?.shifts.some(s=>s.id===sid&&!s.closed);
    }
  }
  function logout(){
    BundleCamera.reset();revision++;
    const previous=session;session=null;data=null;sid=null;online=false;
    $("desk").hidden=$("logout").hidden=true;$("login").hidden=false;
    $("identity").textContent="";$("login").reset();$("grant").reset();
    for(const id of ["log","rows","waiting","shift","buttons","tag","cardTitle","summary"])$(id).replaceChildren();
    $("camera").close();
    if(previous)request("/auth/v1/logout?scope=local",{},previous.access_token).catch(()=>{});
  }
  $("logout").onclick=()=>{logout();message("")};
  async function run(op="read",args={},silent=false){
    if(busy||silent&&polling)return;
    let localOnly=false;
    const requestId=++revision;
    if(silent)polling=true;
    else{busy=true;lock()}
    try{
      if(op==="login"){
        const password=$("password").value;$("password").value="";
        session=await request("/auth/v1/token?grant_type=password",{email:$("email").value.trim(),password});
      }
      const current=session;
      if(!current)return;
      if(!["read","login"].includes(op)){
        const key=evidenceKey(args.shift,args.code,args.version);
        const ai=op==="move"&&["Pass","Hold"].includes(args.action)&&BundleCamera.peek(key);
        let saved;
        if(ai){
          try{
            saved=await request("/rest/v1/rpc/fv_camera_move",{args:{...args,ai}},current.access_token);
            if(!saved?.ai)throw Error("FV_AI_HISTORY");
          }catch(error){
            // Only a missing endpoint is known to have made no write.
            if(error.message!=="FV_NO_CAMERA_RPC"||current!==session)throw error;
            if(!confirm(lang("Máy chủ chưa hỗ trợ chi tiết AI. Chỉ đồng bộ OK/NG và giữ AI trên máy này?","AI sync is not installed. Sync only the decision and keep AI on this device?")))return;
            saved=await rpc(op,args);
            localOnly=true;
          }
          if(current!==session)return;
          BundleCamera.take(key);
          if(localOnly&&!BundleCamera.store(evidenceKey(args.shift,args.code,saved.version),ai))
            alert(lang("Đã ghi QC nhưng không lưu được chi tiết AI trên máy.","QC saved. Local AI details unavailable."));
        }else saved=await rpc(op,args);
        if(current!==session)return;
        if(op==="open")sid=saved.id;
        if(op==="grant")$("grant").reset();
      }
      const update=await rpc("read",{shift:sid,code});
      if(current!==session||requestId!==revision)return;
      const changed=!online||!silent||JSON.stringify(data)!==JSON.stringify(update);
      sid=update.shift;data=update;online=true;
      $("desk").hidden=$("logout").hidden=false;$("login").hidden=true;
      if(changed){
        draw();
        if(localOnly)message(lang("Đã lưu QC. Chi tiết AI chỉ có trên máy này.","QC saved. AI details are local only."),true);
        else message(op==="grant"?lang("Đã lưu quyền.","Access saved."):lang("Đã đồng bộ","Synced")+" · "+date(ShiftClock.now()));
      }
    }catch(e){
      if(requestId!==revision)return;
      online=false;
      if(op==="login"||(e.message==="FV_DENIED"&&op==="read")){
        logout();message(lang("Đăng nhập lại hoặc liên hệ quản lý để được cấp quyền.","Sign in again or ask your manager for access."),true);
      }else message(lang("Chưa xác nhận. Kiểm tra kết nối, quyền và lịch sử trước khi thử lại.","Unconfirmed. Check network, permissions and history before retrying."),true);
    }finally{if(silent)polling=false;else busy=false;lock()}
  }
  function choose(id,shift=sid){
    if(busy)return;
    if(shift!==sid&&!data.shifts.some(s=>s.id===shift))return message(lang("Không tìm thấy ca trên tem.","Unknown shift."),true);
    if(!/^B0(?:0[1-9]|[1-3][0-9]|40)$/.test(id))return message(lang("Không tìm thấy mã bó.","Unknown bundle."),true);
    BundleCamera.reset();sid=shift;code=id;$("active").hidden=true;run();
  }
  $("login").onsubmit=e=>{e.preventDefault();run("login")};
  $("shift").onchange=()=>{if(!busy){BundleCamera.reset();sid=Number($("shift").value);$("active").hidden=true;$("close").disabled=true;run()}};
  $("lookup").onsubmit=e=>{e.preventDefault();choose($("code").value.trim().toUpperCase())};
  $("create").onsubmit=e=>{e.preventDefault();run("open",{name:$("name").value})};
  $("grant").onsubmit=e=>{e.preventDefault();run("grant",{email:$("employee").value,badge:$("badgeId").value,role:$("role").value})};
  $("close").onclick=()=>{if(confirm(lang("Chốt ca và khóa chỉnh sửa?","Close shift and lock changes?")))run("close",{shift:sid})};
  const video=document.querySelector("video"),canvas=document.createElement("canvas");
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  let timer;
  $("camera").onclose=()=>{
    clearInterval(timer);video.srcObject?.getTracks().forEach(track=>track.stop());video.srcObject=null;
  };
  $("cancel").onclick=()=>$("camera").close();
  $("scan").onclick=async()=>{
    $("camera").showModal();
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
      if(!$("camera").open){stream.getTracks().forEach(track=>track.stop());return}
      video.srcObject=stream;
      timer=setInterval(()=>{
        if(video.readyState<2||busy)return;
        const w=canvas.width=640,h=canvas.height=Math.round(w*video.videoHeight/video.videoWidth);
        ctx.drawImage(video,0,0,w,h);
        const result=jsQR(ctx.getImageData(0,0,w,h).data,w,h);
        if(result){
          $("camera").close();
          let id=result.data.trim(),shift=sid;
          if(id.includes("#")){
            try{
              const url=new URL(id,location.href);
              if(url.origin!==location.origin)throw Error();
              id=url.hash.slice(1);
              if(url.searchParams.has("shift")){
                shift=shiftId(url.searchParams.get("shift"));
                if(!shift)throw Error();
              }
            }catch{return message(lang("Tem QR không hợp lệ.","Invalid QR label."),true)}
          }
          choose(id.toUpperCase(),shift);
        }
      },250);
    }catch{$("camera").close();message(lang("Không mở được camera. Nhập mã bó.","Camera unavailable. Enter the bundle ID."),true)}
  };
  translate();$("login").hidden=!config;
  setInterval(()=>{if(session&&!document.hidden)run("read",{},true)},2500);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)$("camera").close();
    else if(session)run();
  });
})();
