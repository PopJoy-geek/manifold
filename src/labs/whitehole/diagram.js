import { compact, expand, locate } from '../../math/lorentzian/spacetimes/kruskal.js';

const colors={I:'#174b50',II:'#5a3543',III:'#28445b',IV:'#574a27'};
export const inks={black:'#ff9d88',white:'#f5d27d',particle:'#cfacf5',light:'#8cf0e3',lightLeft:'#94bafe'};
const ns='http://www.w3.org/2000/svg', P=Math.PI/4;
const fixed=n=>Number(n.toFixed(3));
function node(name,attrs,parent,label) {
  const el=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  if(label!==undefined)el.textContent=label;
  parent.append(el);return el;
}
export function diagram(svg,type,{select,invalid,signal}) {
  const pen=type==='penrose', root=node('g',{},svg);
  const project=pen?(p=>compact(p[0],p[1])):(p=>p);
  let zoom=1, pan=[0,0], scale, center, tracks=[], selected, markers=[], english, region, drag;
  const toXY=([t,x])=>[center[0]+pan[0]+x*scale,center[1]+pan[1]-t*scale];
  function path(layer,points,attrs,close=false) {
    const d=points.map((p,i)=>(i?'L':'M')+toXY(p).map(fixed).join(' ')).join(' ')+(close?' Z':'');
    return node('path',{d,fill:'none',...attrs},layer);
  }
  function label(layer,p,str,attrs={}) {
    const [x,y]=toXY(p);
    return node('text',{x,y,'text-anchor':'middle','dominant-baseline':'middle',...attrs},layer,str);
  }
  const zeros=[0,0];
  function draw() {
    const {width:w,height:h}=svg.getBoundingClientRect();
    if(!w || !h)return;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    const extent=pen?Math.PI/2:1.75;
    scale=Math.min((w-26)/(2*extent),(h-45)/(pen?1.91:3.08))*zoom;
    center=[w/2,h/2];root.replaceChildren();
    node('text',{x:w-12,y:18,'text-anchor':'end',class:'wh-axis'},root,pen?'↑ Tₚ   ·   Xₚ →':'↑ T   ·   X →');
    const edge=pen?P:Math.max(1.75,(w/2+Math.abs(pan[0]))/scale,(h/2+Math.abs(pan[1]))/scale);
    const infinity=pen?2*P:edge;
    const ridge=sign=>pen?[[sign*P,-P],[sign*P,P]]:Array.from({length:101},(_,i)=>{
      const x=edge*(i/50-1);return [sign*Math.hypot(1,x),x];
    });
    const top=ridge(1), bottom=ridge(-1);
    const shapes={
      I:[zeros,[edge,edge],[0,infinity],[-edge,edge]],III:[zeros,[edge,-edge],[0,-infinity],[-edge,-edge]],
      II:[zeros,[edge,-edge],...top,[edge,edge]],IV:[zeros,[-edge,-edge],...bottom,[-edge,edge]]
    };
    for(const [id,points] of Object.entries(shapes)) path(root,points,{fill:colors[id],opacity:id===region?1:.63},true);
    // Grid lines use the same scale on both axes. Clip to the physical domain.
    const clip=node('clipPath',{id:'wh-clip-'+type},root);
    for(const shape of Object.values(shapes))path(clip,shape,{},true);
    const grid=node('g',{'clip-path':'url(#wh-clip-'+type+')',stroke:'#b4c9ca',opacity:'.15'},root);
    const gap=pen?P/4:.25;
    const reach=pen?2*P:edge, xt=-pan[0]/scale, tt=pan[1]/scale;
    const span=Math.ceil(Math.max(w,h)/(2*scale*gap))+1;
    for(let i=-span;i<=span;i++){
      const x=(Math.round(xt/gap)+i)*gap,t=(Math.round(tt/gap)+i)*gap;
      path(grid,[[-reach,x],[reach,x]],{});path(grid,[[t,-reach],[t,reach]],{});
    }
    for(const sign of [-1,1]){
      for(const dir of [-1,1])path(root,[zeros,[sign*edge,dir*edge]],{stroke:sign>0?'#efa19c':'#d4bf81','stroke-dasharray':'5 4'});
      const line=sign>0?top:bottom;
      path(root,line,{stroke:'#ffa698','stroke-width':3});
      if(pen)for(const dir of [-1,1]){
        path(root,[[sign*P,dir*P],[0,dir*2*P]],{stroke:'#9fcece','stroke-width':2});
        label(root,[sign*.42*P,dir*1.53*P],sign>0?'ℐ⁺':'ℐ⁻',{class:'wh-symbol'});
      }
      label(root,[sign*(pen?P+.075:1.12),0],'r = 0  ·  '+(sign>0?(english?'future':'未来'):(english?'past':'过去')),{class:'wh-boundary'});
      if(pen)label(root,[0,sign*1.91*P],'i⁰',{class:'wh-symbol'});
    }
    if(pen)for(const sign of [-1,1])for(const dir of [-1,1])
      label(root,[sign*(P-.047),dir*(P+.06)],sign>0?'i⁺':'i⁻',{class:'wh-symbol'});
    for(const [id,pos] of Object.entries({I:[.08,.93],III:[.08,-.93],II:[.51,0],IV:[-.51,0]}))
      label(root,pos,id,{class:'wh-region',opacity:id===region?1:.72});
    if(w>390 && scale>96){
      const names=english?['Right exterior','Left exterior','Black hole','White hole']:['右侧外部','左侧外部','黑洞内部','白洞内部'];
      [[.08,.93],[.08,-.93],[.51,0],[-.51,0]].forEach(([t,x],i)=>
        label(root,[t-17/scale,x],names[i],{class:'wh-region-name'}));
    }
    // A local future cone, with two null generators, in each chart.
    const base=[-.14,-.70], d=.11;
    path(root,[base,[base[0]+d,base[1]-d],[base[0]+d,base[1]+d],base],
      {fill:'#90d8d1','fill-opacity':.16,stroke:'#91dcd5','stroke-width':1});
    for(const tr of tracks) {
      const coords=tr.samples.map(s=>project(s.q));
      const attrs={stroke:inks[tr.ink??tr.key],opacity:tr.key===selected?1:.76,'stroke-width':tr.key===selected?3:2};
      path(root,coords,attrs);
    }
    markerLayer=node('g',{},root);drawMarkers();
  }
  let markerLayer;
  function drawMarkers(){
    if(!markerLayer)return;
    markerLayer.replaceChildren();
    for(const {p,color,name} of markers){
      const [cx,cy]=toXY(project(p));
      node('circle',{cx,cy,r:10,fill:color,opacity:.13},markerLayer);
      node('circle',{cx,cy,r:4.4,fill:color,stroke:'#fff','stroke-width':1.2},markerLayer);
      if(name)node('text',{x:cx+8,y:cy-9,class:'wh-point-label'},markerLayer,name);
    }
  }
  function zoomBy(factor,anchor=center) {
    if(!center)return;
    const old=zoom;zoom=Math.min(6,Math.max(.55,zoom*factor));
    pan=pan.map((v,i)=>anchor[i]-center[i]-(anchor[i]-center[i]-v)*zoom/old);draw();
  }
  const local=e=>{const b=svg.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];};
  svg.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0015),local(e));},{passive:false,signal});
  svg.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    drag={id:e.pointerId,start:local(e),pan:[...pan],moved:false};svg.setPointerCapture(e.pointerId);
  },{signal});
  svg.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const p=local(e),dx=p[0]-drag.start[0],dy=p[1]-drag.start[1];
    if(!drag.moved && Math.hypot(dx,dy)<4)return;
    drag.moved=true;pan=[drag.pan[0]+dx,drag.pan[1]+dy];draw();
  },{signal});
  svg.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const moved=drag.moved;drag=null;svg.releasePointerCapture(e.pointerId);if(moved)return;
    pickLocal(local(e));
  },{signal});
  function pickLocal(p){
    let best,dist=9;
    for(const tr of tracks)tr.samples.forEach((sample,index)=>{
      const [x,y]=toXY(project(sample.q)),d=Math.hypot(x-p[0],y-p[1]);
      if(d<dist){dist=d;best={key:tr.key,index,point:sample.q.slice(0,2)};}
    });
    if(best){select(best);return;}
    try{
      let t=(center[1]+pan[1]-p[1])/scale;
      const x=(p[0]-center[0]-pan[0])/scale;
      // Make each drawn horizon selectable with a pointer of finite width.
      if(Math.abs(Math.abs(t)-Math.abs(x))*scale<3)t=Math.sign(t)*Math.abs(x);
      const point=pen?expand(t,x):[t,x];locate(...point);select({point});
    }catch{invalid();}
  }
  svg.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
  const observer=new ResizeObserver(draw);observer.observe(svg);
  return {set(data){({tracks,selected,english,region,markers}=data);draw();},
    pick(x,y){pickLocal([x*svg.clientWidth,y*svg.clientHeight]);},
    mark(next){markers=next;drawMarkers();},zoomBy,reset(){zoom=1;pan=[0,0];draw();},
    dispose(){if(drag&&svg.hasPointerCapture(drag.id))svg.releasePointerCapture(drag.id);observer.disconnect();}};
}
