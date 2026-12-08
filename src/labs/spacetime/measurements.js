import {clockVelocity,runClock} from './selectors.js';
import {unwrap} from '../../math/lorentzian/results.js';
import {boostMatrix} from '../../math/lorentzian/spacetimes/minkowski.js';
import {matrixVectorMultiply} from '../../math/matrix.js';

export function inertialPair(a,b){
  const d=b.map((x,i)=>x-a[i]),space=Math.hypot(...d.slice(1)),time=Math.abs(d[0]);
  const s2=(space-time)*(space+time);
  const kind=space===0&&time===0?'coincident':Math.abs(space-time)<=8*Number.EPSILON*Math.max(space,time)?'null':space>time?'spacelike':'timelike';
  return {delta:d,s2,kind,order:kind==='spacelike'?'unordered':Math.sign(d[0])};
}
export function rodEvents(origin,L,beta){
  if(!(Number.isFinite(L)&&L>0&&Number.isFinite(beta)&&Math.abs(beta)<1))throw RangeError('Invalid rod or boost');
  const right=origin.slice();right[1]+=L;
  const simultaneous=right.slice();simultaneous[0]+=beta*L;
  const map=q=>matrixVectorMultiply(boostMatrix(beta),q);
  return {left:origin,right,simultaneous,labPair:inertialPair(map(origin),map(right)),movingPair:inertialPair(map(origin),map(simultaneous))};
}
export function twinJourney(rt,config,back){
  if(!(back>0&&back<1))throw RangeError('Return speed must be subluminal.');
  const speed=config.speed,T=config.duration;
  if(speed===0){
    const stay=unwrap(runClock(rt,config.initial,clockVelocity(0),T));
    return {points:[config.initial,stay.samples.at(-1).event.q],turn:T,tau1:stay.properSeconds,tau2:0,total:T};
  }
  const turn=T*back/(Math.abs(speed)+back);
  const out=unwrap(runClock(rt,config.initial,clockVelocity(speed),turn));
  const corner=out.samples.at(-1).event.q;
  const returning=unwrap(runClock(rt,corner,clockVelocity(-Math.sign(speed)*back),T*(Math.abs(speed)/(Math.abs(speed)+back))));
  return {points:[config.initial,corner,returning.samples.at(-1).event.q],turn,tau1:out.properSeconds,tau2:returning.properSeconds,total:T};
}
export function measurementView(container){
  let cached,backSpeed,trip,layout;
  return function draw(s,mode,f,back,en){
    const cfg=s.config,A=cfg.initial,T=cfg.duration,t=T*f,tell=(zh,eng)=>en?eng:zh;
    const prime=s.chartId==='boosted',J=boostMatrix(prime?s.beta:0),map=q=>matrixVectorMultiply(J,q);
    let paths,dots,reading;
    if(mode==='twins'){
      if(cached!==cfg||back!==backSpeed){trip=twinJourney(s.runtime,cfg,back);cached=cfg;backSpeed=back;}
      const leg=t<=trip.turn?0:1,points=trip.points,start=points[leg],end=points[leg+1]??start;
      const portion=leg?(t-trip.turn)/(T-trip.turn):t/trip.turn;
      const here=start.map((x,i)=>x+portion*(end[i]-x));
      const tau=leg?trip.tau1+portion*trip.tau2:portion*trip.tau1;
      const stay=A.map((x,i)=>x+(i===0?t:0));
      paths=[points,[A,points.at(-1)]];dots=[here,stay];
      reading=tell('地面钟','Home clock')+' '+t.toFixed(3)+' s  ·  '+tell('旅行钟','Traveller')+' '+tau.toFixed(3)+' s\n'+tell('全程两段固有时','Full leg proper times')+' '+trip.tau1.toFixed(3)+' + '+trip.tau2.toFixed(3)+' s';
    }else{
      const origin=A.map((x,i)=>x+(i===0?t:0)),L=1,r=rodEvents(origin,L,s.beta);
      const bounds=[-Math.abs(s.beta)*L-.25,T+Math.abs(s.beta)*L+.25];
      const rail=x=>bounds.map(dt=>[A[0]+dt,A[1]+x,A[2],A[3]]);
      paths=[rail(0),rail(L),[origin,r.right],[origin,r.simultaneous]];dots=[origin,r.right,r.simultaneous];
      reading=mode==='rod'?tell('固有长度','Rest length')+' 1 ls  ·  L′ = '+r.movingPair.delta[1].toFixed(4)+' ls  (Δt′ = 0)':tell('S 中同时的端点','Endpoints simultaneous in S')+'  Δt′ = '+r.labPair.delta[0].toFixed(4)+' s';
      reading+='\n'+tell('实线配对在 S 同时，虚线配对在 S′ 同时。','Solid pair simultaneous in S; dashed pair simultaneous in S′.');
    }
    const data=paths.map(p=>p.map(map)),points=data.flat(),xx=points.map(q=>q[1]),tt=points.map(q=>q[0]);
    const xmin=Math.min(...xx),xmax=Math.max(...xx),tmin=Math.min(...tt),tmax=Math.max(...tt);
    const k=Math.min(420/Math.max(.1,xmax-xmin),216/Math.max(.1,tmax-tmin)),X=q=>250+(q[1]-(xmin+xmax)/2)*k,Y=q=>135-(q[0]-(tmin+tmax)/2)*k;
    const colors=['#74ded5','#c2a4ff','#edc174','#f1dca5'];
    const signature=[cfg,mode,prime,s.beta,back,en];
    if(!layout||signature.some((v,i)=>v!==layout.signature[i])){
      const svgNode=name=>document.createElementNS('http://www.w3.org/2000/svg',name);
      const svg=svgNode('svg');
      svg.setAttribute('viewBox','0 0 500 270');svg.setAttribute('role','img');
      svg.setAttribute('aria-label',tell('所选实验世界线','Selected experiment worldlines'));
      svg.innerHTML='<path d="M30 12v235h445" fill="none" stroke="#607381"/><g fill="#c3d5d8" font-size="13"><text x="5" y="12">ct'+(prime?'′':'')+' (ls)</text><text x="435" y="265">x'+(prime?'′':'')+' (ls)</text></g>';
      const lines=data.map((_,i)=>{
        const el=svgNode('polyline');el.setAttribute('fill','none');el.setAttribute('stroke',colors[i]);
        el.setAttribute('stroke-width','3');if(i===3)el.setAttribute('stroke-dasharray','7 4');svg.append(el);return el;
      });
      const markers=dots.map((_,i)=>{const el=svgNode('circle');el.setAttribute('r','4');el.setAttribute('fill',colors[i]);svg.append(el);return el;});
      layout={signature,lines,markers};container.replaceChildren(svg);
    }
    data.forEach((p,i)=>layout.lines[i].setAttribute('points',p.map(q=>X(q)+','+Y(q)).join(' ')));
    dots.map(map).forEach((q,i)=>{layout.markers[i].setAttribute('cx',X(q));layout.markers[i].setAttribute('cy',Y(q));});
    return reading;
  };
}
