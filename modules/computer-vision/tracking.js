"use strict";

const Vision = (() => {
  const size=640;
  function geometry(width,height,zoom=1){
    const scale=size/Math.max(width,height);
    const w=Math.round(width*scale),h=Math.round(height*scale);
    return {w,h,dx:Math.floor((size-w)/2),dy:Math.floor((size-h)/2),zoom};
  }
  function iou(a,b){
    const dx=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x));
    const dy=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
    return dx*dy/(a.w*a.h+b.w*b.h-dx*dy||1);
  }
  function decode({data,dims},g,cut){
    if(dims.length!==3||dims[0]!==1||dims[1]!==8||data.length!==8*dims[2]) throw Error("Expected four-class YOLO output.");
    const n=dims[2], candidates=[],boxes=[];
    for(let i=0;i<n;i++){
      const score=data[5*n+i];
      if(score<cut || score<=data[4*n+i] || score<data[6*n+i] || score<data[7*n+i])continue;
      const w=data[2*n+i],h=data[3*n+i];
      if(w>0 && h>0)candidates.push({x:data[i]-w/2,y:data[n+i]-h/2,w,h,score});
    }
    const kept=[];
    const clip=v=>Math.max(0,Math.min(1,v));
    for(const b of candidates.sort((a,b)=>b.score-a.score)){
      if(kept.some(k=>iou(b,k)>.70))continue;
      const x=clip((b.x-g.dx)/g.w),y=clip((b.y-g.dy)/g.h);
      const w=clip((b.x+b.w-g.dx)/g.w)-x,h=clip((b.y+b.h-g.dy)/g.h)-y;
      if(w<=0 || h<=0)continue;
      kept.push(b);
      const z=g.zoom, origin=(1-1/z)/2;
      boxes.push({x:origin+x/z,y:origin+y/z,w:w/z,h:h/z,score:b.score});
      if(boxes.length===3)break;
    }
    return boxes;
  }
  const cx=b=>b.x+b.w/2,cy=b=>b.y+b.h/2;

  // At most three observations. Maximize matches first, then minimize total cost.
  function assign(tracks,boxes,time){
    let best={count:-1,cost:Infinity};
    const used=new Set(),pairs=[];
    function visit(i,count,cost){
      if(i===boxes.length){
        if(count>best.count || (count===best.count && cost<best.cost))
          best={count,cost,pairs:pairs.slice()};
        return;
      }
      pairs[i]=null;
      visit(i+1,count,cost);
      for(const t of tracks){
        if(used.has(t))continue;
        const dt=Math.min(650,time-t.last);
        const p={...t.box,x:t.box.x+t.vx*dt,y:t.box.y+t.vy*dt};
        const b=boxes[i],d=Math.hypot(cx(p)-cx(b),cy(p)-cy(b));
        const gate=Math.min(.24,.045+dt*.00032+Math.min(.05,b.w/2));
        const ratio=b.w*b.h/(p.w*p.h);
        if(d>gate || ratio<.18 || ratio>5.5)continue;
        used.add(t);
        pairs[i]=t;
        visit(i+1,count+1,cost+d/gate+.35*(1-iou(p,b)));
        used.delete(t);
      }
    }
    visit(0,0,0);
    return best.pairs;
  }

  class Tracker{
    constructor(direction=1){
      this.direction=direction;
      this.tracks=[];
      this.next=1;
      this.raw=0;
      this.count=0;
      this.events=[];
      this.time=-1;
    }
    update(boxes,time){
      if(time<=this.time)return [];
      this.time=time;
      this.raw+=boxes.length;
      // Preserve detector totals, but don't start two tracks on the same center.
      const distinct=[];
      for(const b of boxes.slice().sort((a,b)=>b.score-a.score)){
        if(!distinct.some(a=>iou(a,b)>.45 && Math.abs(cx(a)-cx(b))<.3*Math.min(a.w,b.w)
          && Math.abs(cy(a)-cy(b))<.3*Math.min(a.h,b.h)))distinct.push(b);
      }
      boxes=distinct;
      this.tracks=this.tracks.filter(t=>time-t.last<=900);
      const matches=assign(this.tracks,boxes,time);
      return boxes.map((box,i)=>{
        let t=matches[i];
        if(!t){
          t={id:this.next++,hits:0,vx:0,vy:0,armed:false,counted:false};
          this.tracks.push(t);
        }else{
          const dt=time-t.last;
          t.vx=.65*(cx(box)-cx(t.box))/dt+.35*t.vx;
          t.vy=.65*(cy(box)-cy(t.box))/dt+.35*t.vy;
        }
        t.hits++;
        t.last=time;
        t.box=box;
        const side=this.direction*(cx(box)-.5);
        if(side<-.025)t.armed=true;
        if(t.hits>=3 && t.armed && !t.counted && side>.025){
          t.counted=true;
          this.count++;
          this.events.unshift({id:t.id,time,score:box.score,x:cx(box),y:cy(box)});
          this.events.length=Math.min(10,this.events.length);
        }
        return t;
      });
    }
  }
  function replay(frame,direction=1,physical=false){
    const item=(x,y,score)=>({x:(direction===1?x:1-x)-.033,y:y-.05,w:.066,h:.10,score});
    const boxes=[];
    if(frame<=52 && (physical || ![24,25,26].includes(frame))) boxes.push(item(.08+frame*.016,.34,.92));
    if(frame>=12 && frame<=64)boxes.push(item(.08+(frame-12)*.016,.68,.84));
    if(frame===9 && !physical)boxes.push(item(.53,.74,.31));
    return boxes;
  }
  function percentile(samples,q){
    return samples.length?[...samples].sort((a,b)=>a-b)[Math.ceil(q*samples.length)-1]:null;
  }
  return {geometry,iou,decode,Tracker,replay,percentile};
})();
if(typeof module!=="undefined")module.exports=Vision;
