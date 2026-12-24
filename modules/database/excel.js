"use strict";
// Read only the first sheet and shared strings. Never follow external relationships.
async function excelRows(buffer){
  const view=new DataView(buffer);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  const decoder=new TextDecoder("utf-8",{fatal:true});
  const entries=new Map();
  let end=buffer.byteLength-22;
  while(end>=0 && u32(end)!==0x06054b50)end--;
  if(end<0||u16(end+10)>256)throw Error("Expected a standard .xlsx workbook.");
  let pos=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(u32(pos)!==0x02014b50||u16(pos+8)&1)throw Error("Invalid or encrypted workbook.");
    const length=u16(pos+28);
    const name=decoder.decode(buffer.slice(pos+46,pos+46+length));
    if(entries.has(name)||/vbaProject\.bin$/i.test(name))throw Error("Duplicate workbook entry or macro.");
    entries.set(name,{offset:u32(pos+42),size:u32(pos+20),raw:u32(pos+24),method:u16(pos+10)});
    pos+=46+length+u16(pos+30)+u16(pos+32);
  }
  let budget=12*1024*1024;
  async function xml(name){
    const entry=entries.get(name);
    if(!entry||entry.raw>budget||![0,8].includes(entry.method))throw Error(`Missing or unsupported workbook part: ${name}`);
    const {offset,size,method,raw}=entry;
    const start=offset+30+u16(offset+26)+u16(offset+28);
    if(u32(offset)!==0x04034b50||start+size>buffer.byteLength)throw Error("Broken workbook.");
    let bytes=new Uint8Array(buffer,start,size);
    if(method===8){
      const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
      bytes=new Uint8Array(raw);
      let n=0;
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        if(n+value.length>raw){await reader.cancel();throw Error("Workbook exceeds size limit.")}
        bytes.set(value,n);n+=value.length;
      }
      if(n!==raw)throw Error("Truncated workbook.");
    }
    if(bytes.length!==raw)throw Error("Invalid workbook size.");
    budget-=raw;
    const text=decoder.decode(bytes);
    if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error("Unsupported XML declarations.");
    const document=new DOMParser().parseFromString(text,"application/xml");
    if(document.querySelector("parsererror"))throw Error("Invalid workbook XML.");
    return document;
  }
  const book=await xml("xl/workbook.xml");
  const sheet=book.querySelector("sheet");
  if(!sheet||["true","1"].includes(book.querySelector("workbookPr")?.getAttribute("date1904")))
    throw Error("Use a workbook with a sheet and the 1900 date system.");
  const id=sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id");
  const relationships=await xml("xl/_rels/workbook.xml.rels");
  const link=[...relationships.querySelectorAll("Relationship")].find(r=>r.getAttribute("Id")===id);
  const target=link?.getAttribute("Target")||"";
  if(!/^(\/xl\/)?worksheets\/[a-z0-9_-]+\.xml$/i.test(target))throw Error("The first tab must be a worksheet.");
  const doc=await xml(target.startsWith("/")?target.slice(1):"xl/"+target);
  const stringValue=element=>[...element.querySelectorAll("t")].map(t=>t.textContent).join("");
  const strings=entries.has("xl/sharedStrings.xml")?[...(await xml("xl/sharedStrings.xml")).querySelectorAll("si")].map(stringValue):[];
  const rows=[];
  let index=0;
  for(const row of doc.querySelectorAll("sheetData > row")){
    const cells=[];
    const line=Number(row.getAttribute("r"))||index+1;
    index=line;
    for(const cell of row.querySelectorAll("c")){
      const ref=cell.getAttribute("r");
      const col=ref?/^([A-Z]+)\d+$/.exec(ref)?.[1]:null;
      const n=col?[...col].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)-1:cells.length;
      if(n>=64||cells[n]!==undefined)throw Error(`Invalid column at row ${line}.`);
      const type=cell.getAttribute("t")||"n";
      if(cell.querySelector("f")||!["s","inlineStr","str","n","b","d"].includes(type))
        throw Error(`Row ${line} has a formula or unsupported value. Paste values only.`);
      const value=cell.querySelector("v")?.textContent??"";
      if(type==="s" && strings[Number(value)]===undefined)throw Error("Unknown Excel text index.");
      cells[n]=type==="s"?strings[Number(value)]:type==="inlineStr"?stringValue(cell):
        type==="n"&&value!==""?Number(value):type==="d"?value.slice(0,10):value;
    }
    while(cells.length&&!String(cells.at(-1)??"").trim())cells.pop();
    if(cells.length)rows.push({line,cells});
    if(rows.length>QC.maxRows+1)throw Error("Too many records.");
  }
  return rows;
}
