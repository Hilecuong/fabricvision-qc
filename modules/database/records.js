"use strict";
const QC=(()=>{
  const columns=["Date","Lot","Shift","Sample","QC decision","QC defect type","Model decision","Confidence threshold","Dataset image","Dataset label","Model vs QC"];
  const maxRows=5000;
  const clean=(v,max=100)=>{
    const s=String(v??"").trim();
    if(s.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(s))throw Error(`Use valid text up to ${max} characters.`);
    return s;
  };
  function required(v,label,max){
    const s=clean(v,max);
    if(!s)throw Error(`${label} is required.`);
    return s;
  }
  function date(v){
    let s=clean(v);
    if(typeof v==="number" && Number.isInteger(v)&&v>=61&&v<2958466)
      s=new Date((v-25569)*86400000).toISOString().slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)
      throw Error("Use a valid date in YYYY-MM-DD.");
    return s;
  }
  function decision(q,d){
    const qc=clean(q).toUpperCase();
    if(!["OK","NG"].includes(qc))throw Error("QC decision must be OK or NG.");
    return {qc,defect:qc==="NG"?required(d,"Defect type",80):""};
  }
  function normalize(row){
    const text=clean(row.flag).toLowerCase();
    const flag=["có","ai báo","cần kiểm lại","yes","true","flag for review","1"].includes(text)?"Yes":
      ["không","không có cảnh báo","no","false","no defect flagged","0"].includes(text)?"No":["","unknown","chưa rõ"].includes(text)?"Unknown":null;
    if(!flag)throw Error("Model decision must be Yes, No or Unknown.");
    const input=clean(row.threshold);
    const threshold=input===""?null:Number(input);
    if(threshold!==null&&(!/^(?:\d+\.?\d*|\.\d+)$/.test(input)||threshold<0||threshold>1))throw Error("Threshold must be between 0 and 1.");
    return {date:date(row.date),lot:required(row.lot,"Lot",60).toUpperCase(),shift:required(row.shift,"Shift",32).toUpperCase(),
      sample:required(row.sample,"Sample",90),...decision(row.qc,row.defect),flag,threshold,
      image:clean(row.image,255),label:clean(row.label),comparison:clean(row.comparison)};
  }
  const key=r=>JSON.stringify([r.date,r.lot,r.shift,r.sample.toUpperCase()]);
  const values=r=>[r.date,r.lot,r.shift,r.sample,r.qc,r.defect,r.flag,r.threshold===null?"":String(r.threshold),r.image,r.label,r.comparison];
  function table(rows){return [columns,...rows.map(values)]}
  function parseCSV(text){
    const rows=[];
    let fields=[],value="",quoted=false,closed=false,line=1,start=1;
    const str=text.replace(/^\ufeff/,"").replace(/\r\n?/g,"\n");
    for(let i=0;i<=str.length;i++){
      const c=str[i]??"\n";
      if(quoted){
        if(c==='"'){
          if(str[i+1]==='"'){value+='"';i++}
          else{quoted=false;closed=true}
        }else{value+=c;if(c==="\n")line++}
      }else if(c===","||c==="\n"){
        fields.push(value);value="";closed=false;
        if(fields.length>64)throw Error("Too many columns.");
        if(c==="\n"){
          if(fields.some(x=>x.trim()))rows.push({line:start,cells:fields});
          if(rows.length>maxRows+1)throw Error("Too many records.");
          fields=[];start=++line;
        }
      }else if(closed)throw Error(`Unexpected text after quote on line ${line}.`);
      else if(c==='"'){
        if(value)throw Error(`Unexpected quote on line ${line}.`);
        quoted=true;
      }else value+=c;
    }
    if(quoted)throw Error(`Unclosed quote on line ${start}.`);
    return rows;
  }
  function csv(data){
    return "\ufeff"+data.map(row=>row.map(v=>{
      let s=String(v);
      if(/^[\s\uFEFF]*[=+\-@＝＋－＠]/.test(s))s="'"+s;
      return '"'+s.replaceAll('"','""')+'"';
    }).join(",")).join("\r\n");
  }
  function preview(source,defaults,existing){
    if(source.length<2||source.length>maxRows+1)throw Error("Provide a header and 1–5,000 records.");
    const header=Array.from(source[0].cells,h=>{
      const key=clean(h).toLowerCase();
      return columns.find(c=>globalThis.FV_VI?.[c]?.toLowerCase()===key)?.toLowerCase()||key;
    });
    if(new Set(header).size!==header.length || header.some(h=>!h||!columns.some(c=>c.toLowerCase()===h)))
      throw Error("Unexpected, empty or repeated column. Use the Excel template.");
    if(!header.includes("sample")||!header.includes("qc decision"))throw Error("Missing Sample or QC decision.");
    const known=new Map(existing.map(r=>[key(r),r]));
    return source.slice(1).map(({line,cells})=>{
      try{
        if(cells.length>header.length)throw Error("Extra fields beyond the header.");
        const [date,lot,shift,sample,qc,defect,flag,threshold,image,label,comparison]=columns.map(c=>cells[header.indexOf(c.toLowerCase())]);
        const fallback=(v,d)=>v==null||v===""?d:v;
        const r=normalize({date:fallback(date,defaults.date),lot:fallback(lot,defaults.lot),shift:fallback(shift,defaults.shift),sample,qc,defect,flag,threshold,image,label,comparison});
        const old=known.get(key(r));
        if(old){
          if(JSON.stringify(values(old))!==JSON.stringify(values(r)))throw Error(`Conflict for ${r.lot} / ${r.sample}. Review the existing decision.`);
          return {line,record:r,status:"Duplicate"};
        }
        known.set(key(r),r);
        return {line,record:r,status:"Ready"};
      }catch(e){return {line,status:"Error",message:e.message}}
    });
  }
  function create(row,source){
    const r=normalize(row);
    return {...r,id:crypto.randomUUID(),source,history:[{at:new Date().toISOString(),qc:r.qc,defect:r.defect,reason:"Initial review"}]};
  }
  function revise(r,q,d,why){
    const change=decision(q,d);
    if(r.qc===change.qc&&r.defect===change.defect)throw Error("Change the decision or defect first.");
    const event={...change,at:new Date().toISOString(),reason:required(why,"Reason",240)};
    return {...r,...change,history:[...r.history,event]};
  }
  function undo(r){
    const old=r.history.at(-2);
    if(!old)throw Error("No previous decision.");
    return revise(r,old.qc,old.defect,"Undo previous change");
  }
  function filter(rows,f){
    return rows.filter(r=>(!f.lot||r.lot===f.lot.trim().toUpperCase())&&(!f.date||r.date===f.date)
      &&(!f.shift||r.shift===f.shift)&&(!f.qc||r.qc===f.qc)&&r.sample.toUpperCase().includes((f.sample||"").trim().toUpperCase()));
  }
  function summary(rows){
    const counts=new Map();
    let failed=0,disagree=0,cumulative=0;
    for(const r of rows){
      if(r.qc==="NG"){failed++;counts.set(r.defect,(counts.get(r.defect)||0)+1)}
      else if(r.flag==="Yes")disagree++;
    }
    const pareto=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([name,count])=>{
      cumulative+=count;
      return [name,count,100*count/failed,100*cumulative/failed];
    });
    return {total:rows.length,failed,rate:rows.length?100*failed/rows.length:null,disagree,pareto};
  }
  function workbook(rows){
    const s=summary(rows);
    const log=[["Record ID","Date","Lot","Shift","Sample","Source","Saved UTC","From","Previous defect","To","Defect","Reason"]];
    for(const r of rows)r.history.forEach((h,i)=>log.push([r.id,r.date,r.lot,r.shift,r.sample,r.source,h.at,
      r.history[i-1]?.qc||"",r.history[i-1]?.defect||"",h.qc,h.defect,h.reason]));
    return {Records:table(rows),History:log,Summary:[["Reviewed",s.total],["NG",s.failed],["NG (%)",s.rate??""],
      ["Flagged, QC OK",s.disagree],["Defect","Count","Share (%)","Cumulative (%)"],...s.pareto]};
  }
  function restore(data){
    if(data?.schemaVersion!==1 || !Array.isArray(data.records)||data.records.length>maxRows)throw Error("Invalid backup type or version.");
    const ids=new Set(),keys=new Set();
    return data.records.map(r=>{
      const n=normalize(r);
      if(Object.keys(n).some(k=>n[k]!==r[k])||typeof r.id!=="string"||!/^[0-9a-f-]{36}$/i.test(r.id)||
        ids.has(r.id)||keys.has(key(n))||!["Demo","Manual","CSV","Excel"].includes(r.source)||!Array.isArray(r.history)||!r.history.length)
        throw Error("Invalid or duplicate backup record.");
      ids.add(r.id);keys.add(key(n));
      const history=r.history.map(h=>{
        const change=decision(h.qc,h.defect);
        if(h.qc!==change.qc||h.defect!==change.defect||typeof h.at!=="string"||!Number.isFinite(Date.parse(h.at))||
          new Date(h.at).toISOString()!==h.at||required(h.reason,"Reason",240)!==h.reason)throw Error("Invalid history.");
        return {...change,at:h.at,reason:h.reason};
      });
      if(history.at(-1).qc!==n.qc||history.at(-1).defect!==n.defect)throw Error("History does not match current review.");
      return {...n,id:r.id,source:r.source,history};
    });
  }
  return {columns,maxRows,key,normalize,parseCSV,preview,csv,table,create,revise,undo,summary,filter,workbook,restore};
})();
if(typeof module!=="undefined")module.exports=QC;
