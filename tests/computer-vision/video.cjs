// Make a silent 1.6 s WebM from browser-encoded VP8 keyframes without a camera or codec install.
module.exports=async page=>{
  const frames=await page.evaluate(()=>{
    const c=document.createElement("canvas");
    c.width=320;c.height=180;
    const g=c.getContext("2d");
    return Array.from({length:16},(_,i)=>{
      g.fillStyle="#ad9160";g.fillRect(0,0,320,180);
      g.fillStyle="#201706";g.fillRect(20+i*16,85,10,10);
      return c.toDataURL("image/webp",.8).split(",")[1];
    });
  });
  function ebml(id,...children){
    const bytes=Buffer.concat(children.map(x=>Buffer.isBuffer(x)?x:Buffer.from(x)));
    if(bytes.length>=16383)throw Error("Video fixture too large");
    return Buffer.concat([Buffer.from(id,"hex"),Buffer.from([0x40|(bytes.length>>8),bytes.length&255]),bytes]);
  }
  const header=ebml("1a45dfa3",ebml("4282","webm"),ebml("4287",[2]),ebml("4285",[2]));
  const duration=Buffer.alloc(8);
  duration.writeDoubleBE(1600);
  const info=ebml("1549a966",ebml("2ad7b1",[15,66,64]),ebml("4489",duration),ebml("4d80","FV"),ebml("5741","FV"));
  const tracks=ebml("1654ae6b",ebml("ae",ebml("d7",[1]),ebml("73c5",[1]),ebml("83",[1]),ebml("86","V_VP8"),
    ebml("e0",ebml("b0",[1,64]),ebml("ba",[180]))));
  const blocks=frames.map((url,i)=>{
    const b=Buffer.from(url,"base64"),offset=b.indexOf("VP8 ");
    if(offset<0)throw Error("Expected VP8 WebP");
    const time=i*100;
    return ebml("a3",[129,time>>8,time&255,128],b.subarray(offset+8,offset+8+b.readUInt32LE(offset+4)));
  });
  return Buffer.concat([header,ebml("18538067",info,tracks,ebml("1f43b675",ebml("e7",[0]),...blocks))]);
};
