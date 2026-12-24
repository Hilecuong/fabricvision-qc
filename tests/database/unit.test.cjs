const test=require("node:test");
const assert=require("node:assert/strict");
const Q=require("../../modules/database/records");
const eq=assert.deepEqual;
const base={date:"2026-01-31",lot:"l08",shift:"a",sample:"0001",qc:"OK",flag:"Yes",threshold:"0.08"};
const row=(extra={})=>Q.create({...base,...extra},"Manual");
const source=records=>Q.parseCSV(Q.csv(Q.table(records)));
const preview=(items,known=[])=>Q.preview(source(items),{},known);
const backup=records=>({schemaVersion:1,records});
test("normalize identifiers",()=>eq([row().lot,row().shift,row().sample],["L08","A","0001"]));
test("no guessing missing model output",()=>eq(row({flag:"",threshold:""}).flag,"Unknown"));
test("OK clears defect",()=>eq(row({defect:"Hole"}).defect,""));
test("NG requires type",()=>assert.throws(()=>row({qc:"ng"})));
test("invalid day",()=>assert.throws(()=>row({date:"2026-02-29"})));
test("leap day",()=>eq(row({date:"2024-02-29"}).date,"2024-02-29"));
test("Excel date serial",()=>eq(row({date:45292}).date,"2024-01-01"));
test("invalid date serial zero is not replaced with the default",()=>{
  const input=[{cells:Q.columns},{line:2,cells:[0,"L01","A","003","OK"]}];
  eq(Q.preview(input,base,[])[0].status,"Error");
});
test("invalid threshold",()=>{for(const t of [-1,1.1,"NaN","0xff"])assert.throws(()=>row({threshold:t}))});
test("zero threshold",()=>eq(row({threshold:0}).threshold,0));
test("bad decision",()=>assert.throws(()=>row({qc:"PASS"})));
test("bad flag",()=>assert.throws(()=>row({flag:"n/a"})));
test("canonical composite ID",()=>eq(Q.key(row()),Q.key(row({lot:" L08 ",shift:"A"}))));
test("same sample other shifts",()=>eq(preview([row(),row({shift:"B"})]).map(r=>r.status),["Ready","Ready"]));
test("BOM quote newline and row position",()=>{
  const rows=Q.parseCSV('\ufeffa,b\r\n"hello,\r\n""QC""",2\r\n3,4\r\n');
  eq(rows[1].cells,['hello,\n"QC"', "2"]);eq(rows[2].line,4);
});
test("invalid CSV",()=>{for(const s of ['"unfinished','"x"abc','ab"'])assert.throws(()=>Q.parseCSV(s))});
test("spreadsheet formula safety",()=>{for(const v of ["+1","=5","@x","-1","\t=5"])assert.ok(Q.csv([[v]]).includes(`"'${v}`))});
test("current web review schema",()=>{
  const data=Q.parseCSV("Sample,Dataset image,QC decision,QC defect type,Confidence threshold,Model decision,Dataset label,Model vs QC\nSample C,f.jpg,OK,,0.08,Flag for review,OK,Flagged OK");
  const [item]=Q.preview(data,base,[]);
  eq([item.record.flag,item.record.image,item.record.comparison],["Yes","f.jpg","Flagged OK"]);
});
test("invalid headers",()=>{for(const s of ["Sample,Sample","Foo,QC decision","Sample,Lot"])assert.throws(()=>Q.preview(Q.parseCSV(s+"\na,b"),{},[]))});
test("duplicate in file",()=>eq(preview([row(),row()])[1].status,"Duplicate"));
test("duplicate in storage",()=>eq(preview([row()],[row()])[0].status,"Duplicate"));
test("conflict never overwrites",()=>eq(preview([row()],[row({flag:"No"})])[0].status,"Error"));
test("required keys",()=>{for(const k of ["date","lot","shift","sample"])assert.throws(()=>row({[k]:""}))});
test("history is append-only",()=>{
  const a=row(),b=Q.revise(a,"NG","Hole","Checked again"),c=Q.undo(b);
  eq([a.history.length,b.history.length,c.history.length,c.qc,c.defect,c.flag],[1,2,3,"OK","","Yes"]);
});
test("correction needs reason",()=>assert.throws(()=>Q.revise(row(),"NG","Hole"," ")));
test("no false change",()=>assert.throws(()=>Q.revise(row(),"OK","","unchanged")));
test("cannot undo creation",()=>assert.throws(()=>Q.undo(row())));
test("empty summary",()=>eq(Q.summary([]).rate,null));
test("Pareto counts latest decisions",()=>{
  const ng=defect=>row({qc:"NG",defect});
  const s=Q.summary([row(),ng("Stain"),ng("Hole"),ng("Hole")]);
  eq([s.failed,s.rate,s.disagree,s.pareto[0][0],s.pareto[1][3]],[3,75,1,"Hole",100]);
});
test("lot is exact, sample partial",()=>{
  const r=row();eq(Q.filter([r,row({lot:"L080"})],{lot:"l08",sample:"001",shift:"A",date:r.date,qc:"OK"}),[r]);
});
test("full backup round trip",()=>{
  const rows=[Q.revise(row(),"NG","Hole","Seen")];
  eq(Q.restore(JSON.parse(JSON.stringify(backup(rows)))),rows);
});
test("schema, history, duplicate integrity",()=>{
  const a=row();for(const data of [{},backup([a,a]),backup([{...a,history:[]}]),backup([{...a,threshold:"0.08"}]),
    backup([{...a,qc:"NG",defect:"Hole"}]),{schemaVersion:2,records:[]}])assert.throws(()=>Q.restore(data));
});
test("workbook uses filtered history",()=>{
  const b=Q.workbook([Q.revise(row(),"NG","Hole","Seen")]);
  eq([b.Records.length,b.History.length,b.Summary[1][1]],[2,3,1]);
});
