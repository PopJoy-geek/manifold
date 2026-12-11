import {triangle,received} from '../../math/lorentzian/spacetimes/cosmicOptics.js';
import {S,C} from '../../math/lorentzian/spacetimes/flrw.js';
import {timeGyr,lengthGpc} from '../../math/lorentzian/spacetimes/friedmann.js';
const colors=['#86dbd1','#edbd81','#afadff','#e78e9c','#88b5e4'];
const pretty=x=>Math.abs(x)<.001&&x?x.toExponential(1):Number(x.toPrecision(3)).toString();
const chartCache=new WeakMap();
export function plotCanvas(canvas,state){
  // History curves are fixed during playback. Composite their raster and
  // move the cursor without rebuilding every plotted series.
  if(state.view!=='charts'||state.experiment==='hubble')return paint(canvas,state);
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,1.6);
  if(w<10||h<10)return;
  const key=[w,h,d,state.experiment,state.en,state.target].join('/');
  let cache=chartCache.get(canvas);
  if(!cache||cache.key!==key||cache.rows!==state.rows){
    const cursors=[];paint(canvas,state,cursors);
    const layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height;
    layer.getContext('2d').drawImage(canvas,0,0);cache={key,rows:state.rows,layer,cursors};chartCache.set(canvas,cache);
  }
  if(canvas.width!==cache.layer.width||canvas.height!==cache.layer.height){canvas.width=cache.layer.width;canvas.height=cache.layer.height;}
  const c=canvas.getContext('2d');c.setTransform(1,0,0,1,0,0);c.drawImage(cache.layer,0,0);c.setTransform(d,0,0,d,0,0);
  const time=state.bg.at(state.a).t*timeGyr;c.beginPath();c.lineWidth=1;c.strokeStyle='#dae3df';c.setLineDash([3,4]);
  for(const {x,y,w,h,min,max} of cache.cursors){const tx=x+w*(time-min)/(max-min||1);c.moveTo(tx,y);c.lineTo(tx,y+h);}
  c.stroke();c.setLineDash([]);
}
function paint(canvas,state,cursors=null){
  const {bg,a,en,experiment,view,rows,target}=state,loc=(zh,eng)=>en?eng:zh;
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,1.6);
  if(w<10||h<10)return;
  if(canvas.width!==Math.round(d*w)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(d*w);canvas.height=Math.round(d*h);}
  const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);c.fillStyle='#0a1420';c.fillRect(0,0,w,h);
  const text=(x,y,str,color='#b4c6cd',size=12)=>{c.font=size+'px system-ui';c.fillStyle=color;c.fillText(str,x,y);};
  function line(points,color,width=1,dash=[]){c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);let open=false;
    for(const p of points){if(!p||!p.every(Number.isFinite)){open=false;continue;}if(open)c.lineTo(...p);else c.moveTo(...p);open=true;}c.stroke();c.setLineDash([]);}
  function dot(x,y,color,r=3){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();}
  const at=bg.at(a),g=rows[target],hist=state.history;
  function graph(box,title,series,xLabel,yLabel,fixed={}){
    const [left,top,bw,bh]=box,x0=left+44,y0=top+32,gw=bw-59,gh=bh-61;
    const data=series.flatMap(s=>s.points.filter(p=>p&&p.every(Number.isFinite)));
    if(!data.length||gw<5||gh<5)return;
    const xs=data.map(p=>p[0]),ys=data.map(p=>p[1]),xmin=fixed.xmin??Math.min(...xs),xmax=fixed.xmax??Math.max(...xs);
    const ymin=fixed.ymin??Math.min(0,...ys),ymax=fixed.ymax??Math.max(...ys);
    const X=x=>x0+gw*(x-xmin)/(xmax-xmin||1),Y=y=>y0+gh-gh*(y-ymin)/(ymax-ymin||1);
    text(left+8,top+16,title,'#e0e9e9',13);
    for(let j=0;j<=3;j++){const yy=y0+j*gh/3;line([[x0,yy],[x0+gw,yy]],'#213441');text(left+3,yy+4,pretty(ymax-j*(ymax-ymin)/3),'#90a4af',9);}
    c.save();c.beginPath();c.rect(x0-2,y0-2,gw+4,gh+4);c.clip();
    for(const s of series){const points=s.points.map(p=>p&&[X(p[0]),Y(p[1])]);if(s.dots)points.forEach(p=>p&&dot(...p,s.color,1.9));else line(points,s.color,1.75);}
    if(fixed.cursor!==undefined&&cursors)cursors.push({x:x0,y:y0,w:gw,h:gh,min:xmin,max:xmax});
    else if(fixed.cursor!==undefined)line([[X(fixed.cursor),y0],[X(fixed.cursor),y0+gh]],'#dae3df',1,[3,4]);c.restore();
    text(x0,y0+gh+14,pretty(xmin),'#91a6af',10);text(x0+gw-22,y0+gh+14,pretty(xmax),'#91a6af',10);
    text(x0+Math.max(20,gw*.32),y0+gh+22,xLabel,'#a8bdc6',10);text(x0+2,y0-4,yLabel,'#a8bdc6',9);
  }
  if(view==='spacetime'){
    const mobile=w<650,panels=mobile?[[0,0,w,h/2],[0,h/2,w,h/2]]:[[0,0,w/2,h],[w/2,0,w/2,h]];
    const hitEvents=[];
    ['t','eta'].forEach((key,k)=>{
      const [left,top,bw,bh]=panels[k],x0=left+bw*.51,y0=top+bh-31;
      const low=hist[0][key],hi=hist.at(-1)[key],range=Math.max(g.chi,1),scale=Math.min((bh-72)/(hi-low),(bw-34)/(2*range));
      const xy=(x,y)=>[x0+x*scale,y0-(y-low)*scale];
      const xmax=(bw/2-10)/scale;
      text(left+10,top+21,k?loc('共形时空','Conformal time'):loc('宇宙时空','Cosmic time'),'#e3e9e6',14);
      c.save();c.beginPath();c.rect(left+3,top+28,bw-6,bh-47);c.clip();
      for(const x of [0,g.chi])line([xy(x,low),xy(x,hi)],'#8aa8af');
      line([xy(-xmax,at[key]),xy(xmax,at[key])],'#506370',1,[3,3]);
      const eh=bg.horizons(1),eta0=bg.at(1).eta;
      for(const [name,sign,color] of [['particle',1,'#956b86'],['event',-1,'#7f8ab0']]){
        if(eh[name].status==='finite')line(hist.map(e=>xy(eh[name].value+sign*(e.eta-eta0),e[key])),color,1,[3,3]);
      }
      for(const sign of [-1,1])line(hist.filter(e=>e.t<=at.t).map(e=>xy(sign*(at.eta-e.eta),e[key])),'#5eaaa5',1.5);
      for(const sign of [-1,1])line(hist.filter(e=>e.t>=at.t).map(e=>xy(sign*(e.eta-at.eta),e[key])),'#426b70',1,[3,4]);
      const emit=bg.at(state.ae),track=hist.filter(e=>e.a>=state.ae).map(e=>[g.chi+emit.eta-e.eta,e[key]]).filter(([x])=>x>=0);
      const path=[[g.chi,emit[key]],...track];if(state.sig.ao)path.push([0,bg.at(state.sig.ao)[key]]);
      for(const ev of hist){const x=g.chi+emit.eta-ev.eta;if(ev.a>=state.ae&&x>=0)hitEvents.push({p:xy(x,ev[key]),a:ev.a});}
      line(path.map(p=>xy(...p)),'#f1bc7c',2);dot(...xy(g.chi,emit[key]),'#ffcd89');
      if(state.sig.ao)dot(...xy(0,bg.at(state.sig.ao)[key]),'#f0ab74',4);
      dot(...xy(0,at[key]),'#a2e6dc',4);if(state.signalPosition!==null)dot(...xy(state.signalPosition,at[key]),'#fff3c3',5);
      if(state.track){const pts=state.track.samples.map(s=>{const ev=s.event.q,sc=bg.atTime(ev[0]);return sc?[ev[1],key==='t'?ev[0]:bg.at(sc).eta]:null;});
        line(pts.map(p=>p&&xy(...p)),colors[2],2);
        if(state.currentTrack){const [t,x]=state.currentTrack.event.q;dot(...xy(x,key==='t'?t:bg.at(bg.atTime(t)).eta),colors[2],4);}}
      text(xy(0,hi)[0]+3,Math.max(top+45,xy(0,hi)[1]+12),rows[state.observer].name,'#9caeb9',10);
      text(xy(g.chi,hi)[0]-34,Math.max(top+45,xy(g.chi,hi)[1]+12),g.name,'#9caeb9',10);
      const emitted=xy(g.chi,emit[key]);text(emitted[0]-37,emitted[1]+14,loc('发射','Emit'),'#edbe90',10);
      if(state.sig.ao){const r=xy(0,bg.at(state.sig.ao)[key]);text(r[0]+6,r[1]-5,loc('接收','Receive'),'#edbe90',10);}
      c.restore();text(left+9,top+bh-8,(k?'↑ η':'↑ t')+'     χ →   ·   c = 1','#a0bbc6',10);
    });return hitEvents;
  }
  if(view==='curvature'){
    const side=state.size,rad=triangle(bg.K,side),mid=[w*.5,h*.53],zoom=Math.min(w*.37,h*.34)/side;
    function map(r,phi){return [mid[0]+zoom*r*Math.sin(phi),mid[1]+zoom*r*Math.cos(phi)];}
    for(const f of [.25,.5,.75,1])line(Array.from({length:121},(_,i)=>map(side*f,i*2*Math.PI/120)),'#345260');
    for(let j=0;j<12;j++)line([map(0,0),map(side,j*Math.PI/6)],'#263a48');
    const A=[side*Math.sin(-Math.PI/6),0,-side*Math.cos(Math.PI/6)],B=[-A[0],0,A[2]];
    const base=rad.base,pts=[];
    for(let i=0;i<=80;i++){
      const v=i/80,f=bg.K?S(bg.K,(1-v)*base)/S(bg.K,base):1-v,k=bg.K?S(bg.K,v*base)/S(bg.K,base):v;
      const x=S(bg.K,side)/side*(f*A[0]+k*B[0]),z=S(bg.K,side)/side*(f*A[2]+k*B[2]),n=Math.hypot(x,z);
      let r=n;if(bg.K>0)r=Math.atan2(Math.sqrt(bg.K)*n,(f+k)*C(bg.K,side))/Math.sqrt(bg.K);
      if(bg.K<0)r=Math.asinh(Math.sqrt(-bg.K)*n)/Math.sqrt(-bg.K);
      pts.push(map(r,Math.atan2(x,z)));
    }
    line([mid,pts[0],...pts,mid],colors[1],2);for(const p of [mid,pts[0],pts.at(-1)])dot(...p,colors[1],4);
    text(16,25,loc('常曲率空间的测地三角形','Geodesic triangle in a constant-curvature slice'),'#e1e8e7',15);
    text(16,h-22,'Σ∠ = '+pretty(rad.sum*180/Math.PI)+'°    C / (2πD) = '+pretty(rad.circumference/(2*Math.PI*side)),colors[0]);return;
  }
  const columns=2;
  if(experiment==='hubble'){
    const points=rows.map(g=>[a*g.chi*lengthGpc,at.H*a*g.chi]);
    graph([0,6,w,h-12],loc('星系的退行速度与固有距离','Galaxy recession velocity and proper distance'),[{points,color:colors[0],dots:true},{points:[[0,0],[g.chi*a*lengthGpc,at.H*a*g.chi]],color:colors[1]}],'D (Gpc)','v / c');return;
  }
  if(experiment==='models'){
    const series=Object.entries(state.comparisons).map(([name,model],i)=>({color:colors[i],points:hist.map(e=>{
      const a=model.atTime(e.t);return a?[e.t*timeGyr,a]:null;})}));
    graph([0,15,w,h-45],loc('同一参考时刻下的五种膨胀历史','Five histories aligned at the reference epoch'),series,'t − t₀ (Gyr)','a',{cursor:at.t*timeGyr});
    Object.keys(state.comparisons).forEach((k,i)=>text(8+i*(w-12)/5,h-9,k,colors[i],10));return;
  }
  if(experiment==='horizons'){
    const series=['particle','event','hubble'].map((k,i)=>({color:colors[i],points:hist.map(e=>{const v=e.horizons[k];return k==='hubble'?[e.t*timeGyr,v*lengthGpc]:v.status==='finite'?[e.t*timeGyr,e.a*v.value*lengthGpc]:null;})}));
    graph([0,8,w,h-42],loc('因果传播范围与 Hubble 半径','Causal reach and the Hubble radius'),series,'t − t₀ (Gyr)','D (Gpc)',{cursor:at.t*timeGyr});
    [loc('粒子视界','Particle'),loc('事件视界','Event'),'Hubble'].forEach((v,i)=>text(14+i*w/3,h-8,v,colors[i]));return;
  }
  const fields=[['a','a(t)',e=>e.a],['H','H(t) · km/s/Mpc',e=>70*e.H],['acc','ä(t)',e=>e.acc],
    ['density','Ωr / Ωm / ΩΛ / Ωk',e=>e.rhoM],['redshift','z(t)',e=>received(bg,e.a,g.chi).z],['horizon','c/H · Gpc',e=>e.horizons.hubble*lengthGpc],
    ['ricci','R / H₇₀²',e=>6*(e.acc/e.a+e.H**2+bg.K/e.a**2)],
    ['einstein','G₀₀ / H₇₀²',e=>3*(e.H**2+bg.K/e.a**2)]];
  fields.forEach(([id,title,fn],i)=>{
    const bh=h/Math.ceil(fields.length/columns),bw=w/columns;
    const curves=id==='density'?['r','m','L','k'].map((key,j)=>({color:colors[j],points:hist.map(e=>[e.t*timeGyr,bg.h**2*bg.p[key]/(e.H**2*e.a**({r:4,m:3,k:2,L:0}[key]))])})):
      [{color:colors[i%5],points:hist.map(e=>[e.t*timeGyr,fn(e)])}];
    graph([(i%columns)*bw,Math.floor(i/columns)*bh,bw,bh],title,curves,'Δt (Gyr)','',{cursor:at.t*timeGyr});
  });
}
