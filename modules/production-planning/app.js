"use strict";
const $=id=>document.getElementById(id);
const {policies,day,stamp,clock,schedule}=Planning;
const money=n=>n.toLocaleString("en-US");
function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  if(cls) node.className=cls;
  return node;
}
function action(text,fn,cls){
  const btn=el("button",text,cls);
  btn.onclick=fn;
  return btn;
}
function initial(){
  return {config:Planning.example(),policy:"input",ot:false,selected:"PO-103",date:0};
}
let state=initial(), plan, alternatives;
const historyStack=[];
function update(patch){
  historyStack.push(state);
  if(historyStack.length>50) historyStack.shift();
  state={...state,...patch};
  render();
}
function choose(id,follow=true){
  state.selected=id;
  const r=plan.rows.find(x=>x.order.id===id);
  if(follow) state.date=Math.floor((r.start??r.order.ready)/day);
  render();
}
function grid(id,headers,rows,selected){
  const table=el("table"), head=table.createTHead().insertRow(),body=table.createTBody();
  for(const h of headers) head.append(el("th",h));
  rows.forEach((cells,i)=>{
    const tr=body.insertRow();
    if(i===selected)tr.className="selected";
    cells.forEach((value,j)=>{
      const td=tr.insertCell();
      td.dataset.label=headers[j];
      td.append(value instanceof Node?value:String(value));
    });
  });
  $(id).replaceChildren(table);
}
function chart(selected){
  const c=state.config, base=state.date*day, left=c.start, right=c.end+c.cap;
  const pos=t=>100*(t-left)/(right-left)+"%";
  const interval=(node,start,end)=>{
    node.style.left=pos(start);
    node.style.width=100*(end-start)/(right-left)+"%";
    return node;
  };
  const lane=(label,cls)=>{
    const wrap=el("div",undefined,"lane"),rail=el("div",undefined,cls);
    wrap.append(el("b",label),rail);
    $("gantt").append(wrap);
    return rail;
  };
  $("gantt").replaceChildren();
  const ticks=[left];
  const step=[1,2,5,10,15,30,60,90,120,180,240].find(v=>v*8>=right-left);
  for(let t=left+step;t<right-step*.65;t+=step) ticks.push(t);
  ticks.push(right);
  const axis=lane("Time","axis");
  for(const t of ticks){
    const label=el("span",t===day?"24:00":clock(t));
    label.style.left=pos(t);axis.append(label);
  }
  for(const line of c.lines){
    const rail=lane("Line "+line.id,"rail");
    for(const t of ticks.slice(1,-1))rail.append(interval(el("span",undefined,"tick"),t,t));
    rail.append(interval(el("span",undefined,"break"),c.lunch,c.resume));
    if(c.cap)rail.append(interval(el("span",undefined,"extra"),c.end,right));
    for(const r of plan.rows.filter(r=>r.line===line.id)){
      for(const p of r.parts){
        if(Math.floor(p.start/day)!==state.date)continue;
        const {id,style}=r.order;
        const description=`${id} · ${style} · ${p.kind}${p.extra?" OT":""} · ${stamp(p.start)} – ${stamp(p.end)}`;
        const label=p.kind==="Setup"?"Setup":id;
        const cls=p.kind==="Setup"?"setup":style.toLowerCase();
        const narrow=(p.end-p.start)/(right-left)<.075;
        const compact=p.kind==="Setup"?"S":p.extra?"OT":id.slice(-3);
        const btn=action(narrow?compact:label,()=>choose(id,false),`block ${cls}${p.extra?" ot":""}${r===selected?" picked":""}`);
        btn.title=description;
        btn.setAttribute("aria-label",description);
        rail.append(interval(btn,p.start-base,p.end-base));
      }
    }
    if(selected?.line===line.id){
      const due=selected.order.due-base;
      if(due>=left&&due<=right){
        const marker=interval(el("span",undefined,"deadline"),due,due);
        marker.title="Due "+stamp(selected.order.due);
        rail.append(marker);
      }
    }
  }
  const daily=plan.rows.filter(r=>r.parts.some(p=>Math.floor(p.start/day)===state.date));
  $("daily").textContent=daily.length?"Day "+(state.date+1)+" · "+daily.map(r=>r.line+" / "+r.order.id).join(" · "):"No scheduled work on this day.";
}
function detail(r){
  const box=$("detail");
  box.replaceChildren();
  if(!r){box.append("No orders. Add an order or reset the example.");return}
  const o=r.order;
  box.append(el("h3",`${o.id} · ${o.style} · ${r.status}${r.late?` by ${r.late} min`:""}`));
  if(!r.line){
    box.append(el("p",r.reason+". "+(o.eligible?"Check quantity, release day and available capacity.":"Assign a qualified line in Edit.")));
    return;
  }
  const l=state.config.lines.find(l=>l.id===r.line);
  box.append(el("p",`Line ${l.id} · Ready ${stamp(o.ready)} · Start ${stamp(r.start)} · Finish ${stamp(r.end)} · Due ${stamp(o.due)}`),
    el("p",`${o.qty} good pieces at ${l.fpy}% FPY require ${r.gross} starts. ${r.prior} → ${o.style} takes ${r.setup} min to set up. Sewing takes ${r.run} min at ${l.rate} pcs/h. OT ${r.overtime} min · ${money(r.cost)} VND.`));
  const other=alternatives.find(a=>a.rows.some(x=>x.order.id===o.id&&x.status==="On time"));
  const hint=!r.late?"Within deadline.":other?`Try ${policies[other.policy]} to meet this deadline. Check the other orders too.`:
    !state.ot && state.config.cap?"Try overtime and check the cost.":"Review routing, staffing or the promised date.";
  box.append(el("p",`${r.queue} min until line release, then ${r.closed} min outside working hours including breaks. ${hint}`));
  const info=el("details");
  info.append(el("summary","Working intervals"));
  for(const p of r.parts) info.append(el("p",`${p.kind}${p.extra?" · OT":""} · ${stamp(p.start)} – ${stamp(p.end)} · ${p.end-p.start} min`));
  box.append(info);
}
function render(){
  const c=state.config;
  alternatives=Object.keys(policies).map(k=>schedule(c,k,state.ot));
  plan=alternatives.find(a=>a.policy===state.policy);
  const selected=plan.rows.find(r=>r.order.id===state.selected)??plan.rows[0];
  $("day").value=state.date;
  $("prev").disabled=!state.date;
  $("next").disabled=state.date===Planning.horizon-1;
  $("undo").disabled=!historyStack.length;
  $("ot").setAttribute("aria-pressed",state.ot);
  $("ot").textContent=state.ot?"Overtime on · "+c.cap+" min":"Allow overtime";
  for(const k in policies) $("rule-"+k).setAttribute("aria-pressed",k===state.policy);
  $("shift").textContent=`${clock(c.start)}–${clock(c.end)} · Break ${clock(c.lunch)}–${clock(c.resume)} · OT band ${c.cap} min per line per day (${state.ot?"enabled":"disabled"}) · ${money(c.wage)} VND/person/h`;
  const values=[["On time",`${plan.onTime} / ${plan.total}`],["Late minutes",money(plan.late)],["Setup minutes",plan.setup],["OT minutes",plan.overtime],["OT cost · VND",money(plan.cost)]];
  $("metrics").replaceChildren(...values.map(([label,v])=>{
    const box=el("div",label);box.append(el("strong",v));return box;
  }));
  chart(selected);
  detail(selected);
  const baseline=schedule(c,state.policy,false),extended=schedule(c,state.policy,true);
  $("impact").textContent=`${plan.missing} unscheduled. ${policies[state.policy]} · Without → with OT: ${baseline.onTime} → ${extended.onTime} on time, ${money(baseline.late)} → ${money(extended.late)} late minutes. ${extended.overtime} extra line minutes cost ${money(extended.cost)} VND.`;
  const orders=c.orders.map((o,i)=>{
    const r=plan.rows.find(r=>r.order.id===o.id);
    const edit=action("Edit",()=>openForm(i));
    const remove=action("Delete",()=>{
      const config=structuredClone(c);config.orders.splice(i,1);
      update({config,selected:state.selected===o.id?config.orders[0]?.id:state.selected});
    });
    edit.setAttribute("aria-label","Edit "+o.id);remove.setAttribute("aria-label","Delete "+o.id);
    const buttons=el("div");buttons.append(edit,remove);
    return [action(o.id,()=>choose(o.id)),o.style,o.qty,stamp(o.ready),stamp(o.due),r.line||"—",
      r.line?stamp(r.end):"—",el("span",r.status+(r.late?` +${r.late}m`:""),r.status==="On time"?"good":"bad"),buttons];
  });
  grid("orders",["Order","Style","Good pcs","Ready","Due","Line","Finish","Delivery","Actions"],orders,c.orders.indexOf(selected?.order));
  $("compareNote").textContent=`Same shifts, releases and routes. OT is ${state.ot?"enabled":"disabled"} for all three rules. Late minutes exclude unscheduled orders.`;
  grid("comparison",["Rule","On time","Unscheduled","Late min","Setup min","OT min","OT cost (VND)"],
    alternatives.map(a=>[action(policies[a.policy],()=>update({policy:a.policy,date:0})),`${a.onTime} / ${a.total}`,a.missing,a.late,a.setup,a.overtime,money(a.cost)]),alternatives.indexOf(plan));
}

function openForm(mode){
  const c=structuredClone(state.config), editingShift=mode==="settings";
  const o=c.orders[mode]??{id:"",style:"Tee",qty:100,ready:state.date*day+c.start,due:state.date*day+c.end,eligible:"AB"};
  $("dialogTitle").textContent=editingShift?"Shift & lines":mode==="add"?"Add order":"Edit order";
  $("error").textContent="";
  $("inputs").replaceChildren();
  const setters=[];
  function fields(title,object,items){
    const group=el("div",undefined,"fields");
    $("inputs").append(el("h3",title),group);
    for(const [key,label,type="number"] of items){
      const wrapper=el("label",label),value=object[key];
      const node=el(Array.isArray(type)?"select":"input");
      node.name=key+(object.id && c.lines.includes(object)?object.id:"");
      if(Array.isArray(type)){
        for(const option of type)node.add(new Option(option||"None",option));
      }else{
        node.type=type;
        node.required=true;
        if(type==="number")node.min=0;
      }
      node.value=type==="time"?clock(value):value;
      setters.push(()=>{
        if(type==="time"){
          const [h,m]=node.value.split(":").map(Number);
          object[key]=h*60+m;
        }else if(type==="number")object[key]=node.valueAsNumber;
        else object[key]=type==="text"?node.value.trim().toUpperCase():node.value;
      });
      wrapper.append(node);group.append(wrapper);
    }
  }
  const times={readyDay:1+Math.floor(o.ready/day),dueDay:1+Math.floor(o.due/day),ready:o.ready,due:o.due};
  if(editingShift){
    fields("Daily schedule",c,[["start","Shift start","time"],["end","Shift end","time"],["lunch","Break start","time"],["resume","Break end","time"],["cap","Max OT per line (min)"],["wage","OT per person (VND/h)"]]);
    fields("Changeover minutes",c.setup,[["Tee","To Tee"],["Polo","To Polo"]]);
    for(const l of c.lines)fields("Line "+l.id,l,[["style","Starting style",["Tee","Polo"]],["rate","Gross pieces/h"],["fpy","FPY (%)"],["staff","Operators"]]);
  }else{
    fields("Routing",o,[["id","Order ID","text"],["style","Style",["Tee","Polo"]],["qty","Good pieces"],["eligible","Eligible lines",["A","B","AB",""]]]);
    fields("Factory time · days 1–30",times,[["readyDay","Ready day"],["ready","Ready time","time"],["dueDay","Due day"],["due","Due time","time"]]);
  }
  $("form").onsubmit=e=>{
    e.preventDefault();
    // Build each attempt from the form to avoid duplicating an invalid add.
    setters.forEach(set=>set());
    o.ready=(times.readyDay-1)*day+times.ready;
    o.due=(times.dueDay-1)*day+times.due;
    const config=structuredClone(c);
    if(mode==="add")config.orders.push(o);
    try{Planning.validate(config)}catch(err){$("error").textContent=err.message;return}
    $("editor").close();
    update({config,selected:editingShift?state.selected:o.id,date:editingShift?state.date:times.readyDay-1});
  };
  $("editor").showModal();
}
for(const [k,label] of Object.entries(policies)){
  const btn=action(label,()=>update({policy:k,date:0}));
  btn.id="rule-"+k;
  $("rules").append(btn);
}
for(let i=0;i<Planning.horizon;i++)$("day").add(new Option("Day "+(i+1),i));
$("prev").onclick=()=>{state.date--;render()};
$("next").onclick=()=>{state.date++;render()};
$("day").onchange=()=>{state.date=Number($("day").value);render()};
$("ot").onclick=()=>update({ot:!state.ot});
$("undo").onclick=()=>{state=historyStack.pop();render()};
$("reset").onclick=()=>update(initial());
$("settings").onclick=()=>openForm("settings");
$("add").onclick=()=>openForm("add");
$("cancel").onclick=()=>$("editor").close();
$("print").onclick=()=>window.print();
function save(blob,ext){
  const link=el("a");
  link.href=URL.createObjectURL(blob);
  link.download=`FabricVision-${state.policy}-${state.ot?"OT":"regular"}.${ext}`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
$("csv").onclick=()=>save(new Blob([Planning.csv(window.FVRows(Planning.sheet(plan)))],{type:"text/csv;charset=utf-8"}),"csv");
$("excel").onclick=()=>{
  const c=state.config;
  save(snapshot({Orders:Planning.sheet(plan),Comparison:[["Rule","OT allowed","On time","Orders","Unscheduled","Late min","Setup min","OT min","OT VND"],
    ...alternatives.map(a=>[policies[a.policy],a.ot?"Yes":"No",a.onTime,a.total,a.missing,a.late,a.setup,a.overtime,a.cost])],
    Assumptions:[["Simulated orders","30 identical day shifts"],["Shift",clock(c.start),clock(c.end)],["Break",clock(c.lunch),clock(c.resume)],
    ["OT cap min",c.cap],["VND per operator hour",c.wage],["To Tee min",c.setup.Tee],["To Polo min",c.setup.Polo],
    ["Line","Initial style","Gross pcs/h","FPY %","Staff"],...c.lines.map(l=>[l.id,l.style,l.rate,l.fpy,l.staff])]}),"xlsx");
};
render();
