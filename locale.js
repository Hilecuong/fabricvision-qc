"use strict";
(() => {
  const words=window.FV_VI, storageKey="fv.bundles.language";
  const url=new URL(location.href);
  let language=url.searchParams.get("lang");
  if(!["vi","en"].includes(language)){
    try{language=localStorage.getItem(storageKey)}catch{}
  }
  const clean=value=>value.replace(/\s+/g," ").trim();
  const escape=value=>value.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,"\\$&");
  const phrases=[],templates=[];
  for(const [key,value] of Object.entries(words)){
    if(key.includes("{}")){
      const parts=key.split("{}");
      templates.push([new RegExp("^"+parts.map(escape).join("(.{1,90}?)")+"$"),value]);
    }else if(key!==value)phrases.push(key);
  }
  phrases.sort((a,b)=>b.length-a.length);
  const pattern=new RegExp("(?<![\\p{L}\\d_-])(?:"+phrases.map(escape).join("|")+")(?![\\p{L}\\d_-])","gu");
  const fragment=s=>s.replace(pattern,key=>words[key]);
  function translate(source){
    if(language!=="vi"||typeof source!=="string"||!/[A-Za-z]/.test(source))return source;
    const key=clean(source);
    let out=Object.hasOwn(words,key)?words[key]:null;
    // The line report joins separate messages. Match each sentence independently.
    if(out===null&&key.startsWith("Constraint · ")){
      const sentences=key.split(/(?<=\.) (?=[A-Z])/);
      if(sentences.length>1)out=sentences.map(translate).join(" ");
    }
    if(out===null&&key.length<500){
      for(const [regex,translated] of templates){
        const fields=key.match(regex);
        if(!fields)continue;
        let i=0;
        out=translated.replace(/\{\}/g,()=>fragment(fields[++i]));
        break;
      }
    }
    if(out===null)out=fragment(key);
    if(location.pathname.includes("/production-planning/"))
      out=out.replace(/\bD(\d{1,2}) (?=\d\d:\d\d)/g,"ngày $1 ");
    return out===key?source:source.replace(/\S[\s\S]*\S|\S/,()=>out);
  }
  // Keep the original label per node. Redrawn charts and form controls can replace it at any time.
  const originals=new WeakMap();
  function localize(node,key,value,set){
    if(!value)return;
    let memo=originals.get(node);
    const old=memo?.[key];
    const source=old&&old.output===value?old.source:value;
    const output=translate(source);
    if(value!==output){
      if(!memo){memo={};originals.set(node,memo)}
      memo[key]={source,output};
      set(output);
    }
  }
  const attrs=["title","aria-label","placeholder","alt","data-label","aria-valuetext"];
  function visit(node){
    if(node.nodeType===3){
      const p=node.parentElement;
      if(!p||p.closest('script,style,textarea,[translate="no"],[contenteditable=true]'))return;
      if(p.tagName==="OPTION"&&!p.hasAttribute("value"))p.value=p.value;
      localize(node,"text",node.data,v=>node.data=v);
    }else if(node.nodeType===1){
      if(node.matches('script,style,[translate="no"]'))return;
      for(const attr of attrs)if(node.hasAttribute(attr))localize(node,attr,node.getAttribute(attr),v=>node.setAttribute(attr,v));
      if(node.matches("#owner,#cause,#check,[data-example]")&&node.value&&
        (Object.hasOwn(words,node.value)||originals.get(node)?.value?.output===node.value))
        localize(node,"value",node.value,v=>node.value=v);
      for(const child of node.childNodes)visit(child);
    }
  }
  const observer=new MutationObserver(records=>{
    if(language!=="vi")return;
    for(const record of records){
      if(record.type==="childList"){
        for(const node of record.addedNodes)if(node.isConnected)visit(node);
      }else if(record.target.isConnected)visit(record.target);
    }
    observer.takeRecords();
  });
  const switcher=document.getElementById("locale");
  const save=()=>{try{localStorage.setItem(storageKey,language)}catch{}};
  function apply(lang){
    language=lang==="vi"?"vi":"en";
    document.documentElement.lang=language;
    switcher.value=language;
    observer.disconnect();
    visit(document.documentElement);
    if(language==="vi")observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:attrs});
  }
  switcher.onchange=()=>{
    apply(switcher.value);
    save();
    const next=new URL(location.href);
    next.searchParams.set("lang",language);
    history.replaceState(null,"",next);
  };
  window.addEventListener("pageshow",e=>{
    if(e.persisted)try{apply(localStorage.getItem(storageKey))}catch{}
  });
  window.addEventListener("storage",e=>{if(e.key===storageKey)apply(e.newValue)});
  window.FVText=translate;
  window.FVExample=(field,value)=>{
    field.value=value;
    field.dataset.example="";
    if(Object.hasOwn(words,field.value))localize(field,"value",field.value,v=>field.value=v);
  };
  window.FVRows=table=>table.map((row,i)=>row.map((v,j)=>{
    // QC rows double as import data. Keep stored values identical in either language.
    if(i&&(table[0].includes("QC decision")||/^(Lot|Order|Order ID|Sample ID|Sample|Image|Dataset image|Record ID|Shift|ID|Operator|Notes|Reason for change)$/i.test(table[0][j])))return v;
    return translate(v);
  }));
  apply(language);
  if(url.searchParams.has("lang"))save();
})();
