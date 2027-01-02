if(window.FV_STAFF){
  const link=document.getElementById("staffLink");
  function staffLink(){
    const ops=document.getElementById("operationsLink");
    if(ops){
      ops.href="../operations/?lang="+(vi?"vi":"en");
      ops.textContent=vi?"Vận hành nhà máy →":"Factory Operations →";
    }
    link.hidden=false;
    link.textContent=vi?"Đăng nhập ca nhân viên →":"Staff sign in →";
    link.href="staff.html?lang="+(vi?"vi":"en")+"#"+selected;
  }
  document.getElementById("locale").addEventListener("change",staffLink);
  staffLink();
  new MutationObserver(staffLink).observe(document.getElementById("selected"),{childList:true});
}
