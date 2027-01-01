"use strict";
const $=id=>document.getElementById(id);
const today=()=>{
  const now=new Date();
  return new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
};
let repo,records=[],revision,selected,filtered=[],page=0;
const pageSize=8;
function el(tag,value,cls){
  const node=document.createElement(tag);
  if(value!=null)node.textContent=value;
  if(cls)node.className=cls;
  return node;
}
function button(label,action){
  const node=el("button",label);
  node.type="button";node.onclick=action;
  return node;
}
function table(headers,rows){
  const t=el("table"),head=t.createTHead().insertRow(),body=t.createTBody();
  headers.forEach(h=>head.append(el("th",h)));
  for(const values of rows){
    const tr=body.insertRow();
    values.forEach((v,i)=>{
      const td=tr.insertCell();td.dataset.label=headers[i];
      td.append(v instanceof Node?v:String(v));
    });
  }
  return t;
}
function paretoChart(rows){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 340 175");
  svg.setAttribute("role","img");
  svg.setAttribute("aria-label","Bars show counts, line shows cumulative share. Details below.");
  function draw(tag,attrs,text){
    const node=document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    if(text!==undefined)node.textContent=text;
    svg.append(node);
  }
  const top=rows.slice(0,6),step=266/top.length,peak=top[0][1],points=[];
  for(const percent of [0,50,100]){
    const y=143-percent*1.18;
    draw("line",{x1:28,x2:294,y1:y,y2:y,stroke:"#d7e3dc"});
    draw("text",{x:300,y:y+4},percent+"%");
  }
  top.forEach(([name,count,,cumulative],i)=>{
    const x=28+step*(i+.5),h=100*count/peak,width=Math.min(52,.54*step);
    draw("rect",{x:x-width/2,y:143-h,width,height:h,rx:2,fill:"#19614e"});
    draw("text",{x,y:138-h,"text-anchor":"middle"},count);
    draw("text",{x,y:160,"text-anchor":"middle"},name.length*7>step?("#"+(i+1)):name);
    points.push([x,143-cumulative*1.18]);
  });
  draw("polyline",{points:points.join(" "),fill:"none",stroke:"#c95717","stroke-width":3});
  for(const [cx,cy] of points)draw("circle",{cx,cy,r:4,fill:"#c95717"});
  return svg;
}
function notice(text,warn=false){
  $("notice").textContent=text;$("notice").className=warn?"warn":"";
}
async function refresh(){
  const result=await repo.read();
  records=result.records.sort((a,b)=>b.date.localeCompare(a.date)||a.lot.localeCompare(b.lot)||a.sample.localeCompare(b.sample));
  revision=result.revision;
  const old=$("shift").value;
  $("shift").replaceChildren(new Option("All shifts",""),...[...new Set(records.map(r=>r.shift))].sort().map(s=>new Option(s,s)));
  $("shift").value=records.some(r=>r.shift===old)?old:"";
  const lots=[...new Set(records.map(r=>r.lot))];
  $("lots").replaceChildren(...lots.map(s=>new Option(s,s)));
  $("chips").replaceChildren(...lots.slice(0,8).map(lot=>button(lot,()=>{
    $("lot").value=lot;filterChanged();
  })));
  $("demo").disabled=records.some(r=>r.source==="Demo");
  $("clear").disabled=!records.length;
  render();
}
function render(){
  const f=Object.fromEntries(["lot","sample","date","shift","qc"].map(k=>[k,$(k).value]));
  filtered=QC.filter(records,f);
  for(const b of $("chips").children)b.setAttribute("aria-pressed",b.textContent===f.lot.trim().toUpperCase());
  const s=QC.summary(filtered);
  const singleLot = s.total > 0 && filtered.every(r=>r.lot===filtered[0].lot && r.date===filtered[0].date);
  $("send-spc").disabled = !singleLot || !!f.sample || !!f.qc;
  $("spc-hint").textContent = $("send-spc").disabled
    ? "For SPC, select one lot and date. Clear sample and QC decision filters."
    : "Preview counts for this selection as a new chart point. Only compare similar inspection conditions.";
  const metrics=[["Reviewed",s.total],["NG",s.failed],["NG rate",s.total?s.rate.toFixed(1)+"%":"—"],["Flagged but OK",s.disagree]];
  $("metrics").replaceChildren(...metrics.map(([label,value])=>{
    const d=el("div",label);d.append(el("b",value));return d;
  }));
  $("pareto").replaceChildren();
  if(!s.failed)$("pareto").append(el("p","No NG decisions in this selection."));
  else $("pareto").append(el("p","Green bars · count   /   Orange line · cumulative %"+(s.pareto.length>6?" (first 6 shown)":"")),paretoChart(s.pareto));
  for(const [i,[name,count,share,cumulative]] of s.pareto.entries()){
    const label=el("div",null,"row");
    label.append(el("b",(i+1)+". "+name),el("span",`${count} · ${share.toFixed(1)}% · ${cumulative.toFixed(1)}% cumulative`));
    $("pareto").append(label);
  }
  $("total").textContent=`${s.total} of ${records.length} reviews`;
  $("csv").disabled=$("excel").disabled=!s.total;
  page=Math.min(page,Math.max(0,Math.ceil(s.total/pageSize)-1));
  const visible=filtered.slice(page*pageSize,(page+1)*pageSize);
  const focus=visible.find(r=>r.id===selected)||visible[0];
  selected=focus?.id;
  const grid=table(["Date","Lot","Shift","Sample","QC","Defect","AI flag","Source"],visible.map(r=>[
    r.date,r.lot,r.shift,button(r.sample,()=>{
      selected=r.id;render();$("detail").focus();
    }),el("strong",r.qc,r.qc==="NG"?"bad":"good"),r.defect||"—",r.flag,r.source
  ]));
  if(focus)grid.tBodies[0].rows[visible.indexOf(focus)].className="selected";
  $("register").replaceChildren(focus?grid:el("p",records.length?"No results. Try clearing filters.":"Load demo lots to explore a simulated shift, or add your first review."));
  $("pager").hidden=s.total<=pageSize;
  $("page").textContent=`Page ${page+1} of ${Math.ceil(s.total/pageSize)}`;
  $("prev").disabled=page===0;
  $("next").disabled=(page+1)*pageSize>=s.total;
  details(focus);
}
function details(r){
  const box=$("detail");
  box.replaceChildren(el("h2","Review history"));
  if(!r){box.append(el("p","Select a sample in the register."));return}
  const controls=el("div",null,"tools");
  controls.append(button("Correct decision",()=>review(r)));
  if(r.history.length>1)controls.append(button("Undo change",()=>{
    dialog("Undo last change","Confirm undo",()=>({items:[QC.undo(r)]}));
    const before=r.history.at(-2);
    $("body").append(el("p",`${r.sample} will return to ${before.qc} ${before.defect}. A new entry will be added to the history.`));
  }));
  box.append(el("h3",`${r.lot} / ${r.sample} · ${r.qc} ${r.defect}`),
    el("p",`${r.date} · ${r.shift} · ${r.source}`),el("p",`AI flag ${r.flag} · Threshold ${r.threshold??"Unknown"}`),controls);
  const log=el("ol");
  for(let i=r.history.length-1;i>=0;i--){
    const format=h=>h.qc+(h.defect?" · "+h.defect:"");
    const h=r.history[i],previous=i?format(r.history[i-1])+" → ":"";
    const li=el("li");
    li.append(el("strong",previous+format(h)),el("div",h.reason),el("small",new Date(h.at).toLocaleString()));
    log.append(li);
  }
  log.reversed=true;
  const meta=el("details");
  meta.append(el("summary","Record ID & original labels"),el("p",r.id),el("p",`Image ${r.image||"—"} · Dataset label ${r.label||"—"} · Original comparison ${r.comparison||"—"}`));
  box.append(log,meta);
}
function filterChanged(){page=0;selected=null;render()}
function resetFilters(){
  for(const id of ["lot","sample","date","shift","qc"])$(id).value="";
  page=0;selected=null;
}
$("filters").oninput=filterChanged;
$("reset").onclick=()=>{resetFilters();render()};
$("next").onclick=()=>{page++;render()};
$("prev").onclick=()=>{page--;render()};

function dialog(title,action,makeChange){
  $("title").textContent=title;$("body").replaceChildren();$("error").textContent="";
  $("save").textContent=action;$("save").disabled=false;
  $("form").onsubmit=async e=>{
    e.preventDefault();
    if($("save").disabled)return;
    $("save").disabled=true;
    try{
      const {items,replace=false,reset=false}=makeChange();
      const next=new Map((replace?[]:records).map(r=>[r.id,r]));
      items.forEach(r=>next.set(r.id,r));
      if(next.size>QC.maxRows)throw Error("Register limit is 5,000 reviews.");
      if(backupBlob([...next.values()]).size>20*1024*1024)throw Error("Backup limit reached. Archive this register before adding more.");
      await repo.write(revision,items,replace);
      if(reset)resetFilters();
      selected=items[0]?.id;
      await refresh();
      if(items.length===1&&reset){selected=items[0].id;page=Math.floor(records.findIndex(r=>r.id===selected)/pageSize);render()}
      $("editor").close();
      notice(replace?`Register now contains ${items.length} reviews.`:`Saved ${items.length} ${items.length===1?"review":"reviews"}.`);
    }catch(err){$("error").textContent=err.message;$("save").disabled=false}
  };
  $("editor").showModal();
}
$("cancel").onclick=()=>$("editor").close();
function fields(spec){
  const grid=el("div",null,"grid"),controls={};
  for(const [key,label,value="",kind="text"] of spec){
    const wrap=el("label",label);
    const node=el(Array.isArray(kind)?"select":"input");
    if(Array.isArray(kind))kind.forEach(v=>node.add(new Option(v,v)));
    else node.type=kind;
    if(key==="threshold"){node.min=0;node.max=1;node.step="any"}
    node.name=key;node.value=value;
    wrap.append(node);grid.append(wrap);controls[key]=node;
  }
  $("body").append(grid);
  return {controls,values:()=>Object.fromEntries(Object.entries(controls).map(([k,n])=>[k,n.value]))};
}
const common=()=>[["date","Inspection date",today(),"date"],["lot","Lot code",$("lot").value],["shift","Shift",$("shift").value]];
function review(r){
  dialog(r?"Correct "+r.sample:"New inspection","Save review",()=>{
    const data=inputs.values();
    if(r)return {items:[QC.revise(r,data.qc,data.defect,data.reason)]};
    const item=QC.create(data,"Manual");
    if(records.some(x=>QC.key(x)===QC.key(item)))throw Error("Already recorded. Open the existing review to make a correction.");
    return {items:[item],reset:true};
  });
  const inputs=fields([...(r?[]:[...common(),["sample","Sample ID"]]),
    ["qc","QC decision",r?.qc||"OK",["OK","NG"]],["defect","Defect if NG",r?.defect],
    ...(r?[["reason","Reason for change"]]:[["flag","Model flag","Unknown",["Unknown","Yes","No"]],["threshold","Threshold (optional)","","number"]])]);
  const {qc,defect}=inputs.controls;
  qc.onchange=()=>{defect.disabled=qc.value==="OK";if(defect.disabled)defect.value=""};
  qc.onchange();
}
$("new").onclick=()=>review();

function preview(rows,source){
  let ready=[];
  dialog("Review import · "+source,"Import records",()=>({items:ready.map(r=>QC.create(r,source)),reset:true}));
  $("body").append(el("p","Fill missing values only. Duplicates are skipped. Correct any errors in the file before import."));
  const controls=fields(common()),summary=el("p"),list=el("div",null,"scroll");
  $("body").append(summary,list);
  function check(){
    $("save").disabled=true;
    $("error").textContent="";
    try{
      const result=QC.preview(rows,controls.values(),records);
      ready=result.filter(x=>x.status==="Ready").map(x=>x.record);
      const errors=result.filter(r=>r.status==="Error");
      summary.textContent=`${ready.length} ready · ${result.length-ready.length-errors.length} duplicates · ${errors.length} ${errors.length===1?"error":"errors"}`;
      const visible=[...errors,...result.filter(r=>r.status!=="Error")].slice(0,100);
      list.replaceChildren(table(["Row","Status","Details"],visible.map(r=>[r.line,r.status,r.message||
        [r.record.date,r.record.lot,r.record.shift,r.record.sample,r.record.qc,r.record.defect].join(" ")])));
      if(result.length>100)summary.textContent+=" · First 100 shown, errors first";
      $("save").disabled=!!errors.length||!ready.length;
    }catch(err){$("error").textContent=err.message}
  }
  for(const node of Object.values(controls.controls))node.oninput=check;
  check();
}
$("send-spc").onclick=()=>{
  try {
    const {total,failed}=QC.summary(filtered);
    sessionStorage.setItem("fv:qc:point",JSON.stringify([total,failed]));
    location.assign("../../quality.html#from-register");
  } catch {notice("Session storage unavailable. Enter the counts manually in Quality control.",true)}
};
const demo=[
  ["2026-06-01","L08","A","M001","OK","","Yes","0.08"],
  ["2026-06-01","L08","A","M002","NG","Hole","Yes","0.08"],
  ["2026-06-01","L08","A","M003","NG","Hole","No","0.08"],
  ["2026-06-01","L08","B","M004","NG","Stain","Unknown",""],
  ["2026-06-01","L08","B","M005","OK","","No","0.08"],
  ["2026-06-01","L09","B","M006","OK","","No","0.08"],
  ["2026-06-01","L09","B","M007","OK","","Unknown",""],
  ["2026-06-01","L09","A","M008","OK","","Yes","0.08"]
];
$("demo").onclick=()=>preview([QC.columns,...demo].map((cells,i)=>({cells,line:i+1})),"Demo");
$("clear").onclick=()=>{
  dialog("Clear this register?","Delete all reviews",()=>({items:[],replace:true,reset:true}));
  $("body").append(el("p",`Delete ${records.length} reviews and all their history from this register only. Back up first. This cannot be undone.`));
};
function download(name,blob){
  const a=el("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$("template").onclick=()=>download("QC-template.xlsx",snapshot({Records:[QC.columns]}));
$("csv").onclick=()=>download("QC-records.csv",new Blob([QC.csv(window.FVRows(QC.table(filtered)))],{type:"text/csv;charset=utf-8"}));
$("excel").onclick=()=>download("QC-records.xlsx",snapshot(QC.workbook(filtered)));
function backupBlob(items){
  return new Blob([JSON.stringify({schemaVersion:1,records:items})],{type:"application/json"});
}
$("backup").onclick=()=>download("QC-backup.json",backupBlob(records));
$("import").onclick=()=>$("file").click();
$("restore").onclick=()=>$("json").click();
$("file").onchange=$("json").onchange=async e=>{
  const node=e.target,file=node.files[0];node.value="";
  if(!file)return;
  $("import").disabled=$("restore").disabled=true;
  notice("Reading file…");
  try{
    const backup=node.id==="json",name=file.name.toLowerCase();
    if(file.size>(backup?20:4)*1024*1024)throw Error("File too large.");
    if(backup){
      const items=QC.restore(JSON.parse(await file.text()));
      dialog("Replace all records?","Replace register",()=>({items,replace:true,reset:true}));
      $("body").append(el("p",`Replace all ${records.length} local reviews and their history with ${items.length} reviews from this backup. This cannot be undone.`));
    }else if(name.endsWith(".xlsx"))preview(await excelRows(await file.arrayBuffer()),"Excel");
    else if(name.endsWith(".csv"))preview(QC.parseCSV(new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer())),"CSV");
    else throw Error("Select a CSV or XLSX file.");
    notice("");
  }catch(err){notice("Could not import. "+err.message,true)}
  finally{$("import").disabled=$("restore").disabled=false}
};
(async()=>{
  repo=await openRecords();
  await refresh();
  $("storage").textContent=repo.temporary?"Temporary memory only. IndexedDB unavailable. Back up before leaving.":
    "Saved in this browser on this site only. Back up before switching devices or clearing site data.";
  $("storage").classList.toggle("warn",repo.temporary);
  $("workspace").hidden=false;
  if(location.hash==="#from-inspection"){
    try {
      history.replaceState(null,"",location.pathname);
      const key="fv:inspection:preview";
      const rows=JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      if(!Array.isArray(rows)||rows.length<2) throw Error();
      preview(rows.map((cells,i)=>({cells,line:i+1})),"Demo");
      const lot=$("body").querySelector('[name="lot"]');
      lot.value="DEMO-01";
      $("body").querySelector('[name="shift"]').value="A";
      lot.dispatchEvent(new Event("input"));
    } catch {notice("Preview expired. Send the reviews again or import a CSV.",true)}
  }
})().catch(e=>{$("storage").textContent="Could not open the register. "+e.message;$("storage").className="warn"});
