if(window.FV_STAFF){
  const link=document.getElementById("staffLink");
  function staffLink(){
    link.hidden=false;
    link.textContent=vi?"Đăng nhập ca nhân viên →":"Staff sign in →";
    link.href="staff.html?lang="+(vi?"vi":"en");
  }
  document.getElementById("locale").addEventListener("change",staffLink);
  staffLink();
}
