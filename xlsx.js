function zipWorkbook(files) {
  const encode = s => new TextEncoder().encode(s);
  const parts = [], directory = [];
  let cursor = 0;
  function header(size, signature) {
    const bytes = new Uint8Array(size);
    const fields = new DataView(bytes.buffer);
    fields.setUint32(0,signature,true);
    return {bytes, word:(i,v)=>fields.setUint16(i,v,true), long:(i,v)=>fields.setUint32(i,v,true)};
  }
  for (const [path, xml] of Object.entries(files)) {
    const data = encode(xml), name = encode(path);
    let crc = -1;
    for(const byte of data){crc ^= byte; for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    crc = (~crc)>>>0;
    const entry = header(30,0x04034b50);
    entry.word(4,20);entry.word(12,33);entry.long(14,crc);entry.long(18,data.length);entry.long(22,data.length);entry.word(26,name.length);
    parts.push(entry.bytes,name,data);
    const ref=header(46,0x02014b50);
    ref.word(4,20);ref.word(6,20);ref.word(14,33);ref.long(16,crc);ref.long(20,data.length);ref.long(24,data.length);ref.word(28,name.length);ref.long(42,cursor);
    directory.push(ref.bytes,name);cursor+=30+name.length+data.length;
  }
  const end=header(22,0x06054b50);
  end.word(8,directory.length/2);end.word(10,directory.length/2);
  end.long(12,directory.reduce((n,p)=>n+p.length,0));end.long(16,cursor);
  return new Blob([...parts,...directory,end.bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function snapshot(tables) {
  if(globalThis.FVRows) tables=Object.fromEntries(Object.entries(tables).map(([key,rows])=>[window.FVText(key),window.FVRows(rows)]));
  const base = "http://schemas.openxmlformats.org/";
  const main = base + "spreadsheetml/2006/main";
  const rel = base + "officeDocument/2006/relationships";
  const pack = base + "package/2006/";
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const files = {};
  const sheets = [], links = [], types = [];
  function escape(value) {
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }
  function cell(value) {
    if (typeof value === "number") return '<c><v>' + Number(value.toFixed(6)) + '</v></c>';
    return '<c t="inlineStr"><is><t>' + escape(value) + '</t></is></c>';
  }
  for (const [name, data] of Object.entries(tables)) {
    const id = sheets.length + 1;
    const file = 'worksheets/sheet' + id + '.xml';
    sheets.push('<sheet name="' + escape(name) + '" sheetId="' + id + '" r:id="rId' + id + '"/>');
    links.push('<Relationship Id="rId' + id + '" Type="' + rel + '/worksheet" Target="' + file + '"/>');
    types.push('<Override PartName="/xl/' + file + '" ContentType="' + type + 'worksheet+xml"/>');
    const rows = data.map(row => '<row>' + row.map(cell).join('') + '</row>');
    files['xl/' + file] = '<worksheet xmlns="' + main + '"><cols><col min="1" max="2" width="35" customWidth="1"/><col min="3" max="10" width="23" customWidth="1"/></cols><sheetData>' + rows.join('') + '</sheetData></worksheet>';
  }
  files['xl/workbook.xml'] = '<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets>' + sheets.join('') + '</sheets></workbook>';
  files['xl/_rels/workbook.xml.rels'] = '<Relationships xmlns="' + pack + 'relationships">' + links.join('') + '</Relationships>';
  files['_rels/.rels'] = '<Relationships xmlns="' + pack + 'relationships"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  files['[Content_Types].xml'] = '<Types xmlns="' + pack + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + type + 'sheet.main+xml"/>' + types.join('') + '</Types>';
  return zipWorkbook(files);
}
