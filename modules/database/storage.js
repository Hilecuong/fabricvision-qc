"use strict";
// Keep the revision check and changes in the same read-write transaction.
async function openRecords(){
  let db;
  try{
    db=await new Promise((resolve,reject)=>{
      const request=indexedDB.open("fv:database:v1",1);
      request.onupgradeneeded=()=>{
        const store=request.result.createObjectStore("records",{keyPath:"id"});
        store.createIndex("inspection","businessKey",{unique:true});
        request.result.createObjectStore("meta");
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }catch{
    let records=[],revision=0;
    return {temporary:true,read:async()=>({records,revision}),write:async(expected,items,replace)=>{
      if(expected!==revision)throw Error("Reload before saving.");
      const map=new Map((replace?[]:records).map(r=>[r.id,r]));
      for(const r of items)map.set(r.id,r);
      records=[...map.values()];
      revision++;
    }};
  }
  db.onversionchange=()=>db.close();
  function read(){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(["records","meta"]);
      const all=tx.objectStore("records").getAll(),version=tx.objectStore("meta").get("revision");
      tx.oncomplete=()=>resolve({records:all.result.map(({businessKey,...r})=>r),revision:version.result??0});
      tx.onabort=()=>reject(tx.error||Error("Read failed."));
    });
  }
  function write(expected,items,replace=false){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(["records","meta"],"readwrite");
      const store=tx.objectStore("records"),meta=tx.objectStore("meta"),version=meta.get("revision");
      let failure;
      tx.onabort=()=>reject(failure||tx.error||Error("No changes saved."));
      tx.oncomplete=()=>resolve();
      version.onsuccess=()=>{
        try{
          if((version.result??0)!==expected)throw Error("Records changed in another tab. Reload and try again.");
          if(replace)store.clear();
          for(const item of items)store.put({...item,businessKey:QC.key(item)});
          meta.put(expected+1,"revision");
        }catch(e){failure=e;tx.abort()}
      };
    });
  }
  return {read,write,temporary:false};
}
