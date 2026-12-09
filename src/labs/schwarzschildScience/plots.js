import {observerEvent} from '../../math/lorentzian/schwarzschildScience.js';
const gold='#ffcf80',red='#ff8583',violet='#ce9ffe',blue='#80b9ff',aqua='#79e5d3';
const poly=(points,color,dash='')=>'<polyline fill="none" stroke="'+color+'" stroke-width="1.8" stroke-dasharray="'+dash+'" points="'+points.map(p=>p.map(x=>x.toFixed(3)).join(',')).join(' ')+'"/>';
const text=(x,y,label)=>'<text x="'+x+'" y="'+y+'" fill="#bdd0dc" font-size="11">'+label+'</text>';
const dot=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="4.3" fill="#fff" stroke="#273340"/>';
const svg=(body,box='0 0 360 168')=>'<svg role="img" viewBox="'+box+'">'+body+'</svg>';
const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const fmt=x=>Number(x.toPrecision(4));
export function diagrams(e,start,scale,si,markers){
  const radial=samples(200,t=>observerEvent(start*(1-t)+.55*t,start));
  const near=samples(70,t=>observerEvent(2+10**(-6+6*t),start)).filter(x=>x.r<=start);
  const radiusUnit=si?scale.m:1,timeUnit=si?scale.seconds:1;
  return ['t','v','tau'].map(axis=>{
    const data=(axis==='t'?[...radial.filter(x=>x.r>3),...near].sort((a,b)=>b.r-a.r):radial).filter(x=>x[axis]!==null);
    const lo=Math.min(0,...data.map(x=>x[axis])),hi=Math.max(...data.map(x=>x[axis]),e[axis]??0)+1;
    const X=r=>44+298*r/start,Y=t=>132-110*(t-lo)/(hi-lo),P=(r,t)=>[X(r),Y(t)];
    let body=poly([[44,15],[44,132],[344,132]],'#5c717e')+text(2,20,fmt(hi*timeUnit))+text(4,132,fmt(lo*timeUnit))+text(42,150,'0')+text(270,150,fmt(start*radiusUnit)+(si?' m':' r/m'))+text(60,16,(axis==='tau'?'τ':axis)+(si?' (s)':' / tM'));
    if(markers)for(const [r,name,color,dash] of [[2,'H',red,''],[3,'ph',blue,'2 3'],[6,'ISCO',violet,'5 3']]){
      if(r<=start)body+=poly([P(r,lo),P(r,hi)],color,dash)+text(Math.min(X(r)+2,325),128,name);
    }
    body+=poly(data.map(x=>P(x.r,x[axis])),gold);
    if(e[axis]!==null){
      if(axis==='v'){
        const dt=Math.min(4,(hi-lo)/6), f=1-2/e.r;
        body+=poly([P(e.r,e.v),P(Math.max(0,e.r-2),e.v)],blue,'4 2');
        // Integrate outgoing null ray in advanced time; exact generator at r=2.
        let rr=e.r,v=e.v;const ray=[P(rr,v)];
        for(let i=0;i<60;i++){const h=dt/60, k=(1-2/rr)/2,mid=rr+h*k/2;if(mid<=.1)break;
          rr+=h*(1-2/mid)/2;v+=h;if(rr<=.1||v>hi||rr>start)break;ray.push(P(rr,v));}
        body+=poly(ray,aqua)+poly([P(e.r,e.v),P(e.r+f*dt/4,e.v+dt/2)],aqua,'2 2');
      }
      if(axis==='t'){
        const star=r=>r+2*Math.log((r-2)/2);
        for(const sign of [-1,1]){
          const pts=samples(48,u=>{const r=e.r+sign*u*(sign<0?Math.min(2,(e.r-2)*.9):2);return [r,e.t+sign*(star(r)-star(e.r))];}).filter(([r,t])=>r<=start&&t<=hi);
          body+=poly(pts.map(([r,t])=>P(r,t)),sign<0?blue:aqua,sign<0?'4 2':'');
        }
      }
      body+=dot(...P(e.r,e[axis]));
    }else body+=text(156,32,'t → ∞ at horizon');
    return '<figure data-axis="'+axis+'"><figcaption>r – '+(axis==='tau'?'τ':axis)+'</figcaption>'+svg(body)+'</figure>';
  }).join('');
}
export function collapsePlots(ball,eta,mode,t){
  const s=ball.at(eta), R=x=>x*118/ball.R0, cx=165,cy=135;
  function sphere(radius,color,dash=''){
    const rr=R(radius);let out='';
    for(const angle of [0,.55,1.1,1.57,2.25]){
      const pts=samples(72,u=>{const a=2*Math.PI*u,X=rr*Math.cos(a)*Math.cos(angle),Y=rr*Math.cos(a)*Math.sin(angle),Z=rr*Math.sin(a);return [cx+X,cy-(.9*Z+.435*Y)];});
      out+=poly(pts,color,dash);
    }
    return out+'<circle cx="'+cx+'" cy="'+cy+'" r="'+rr+'" fill="none" stroke="'+color+'" stroke-dasharray="'+dash+'"/>';
  }
  let shells=sphere(2,'#8895a4','2 5');
  if(mode!=='exterior') for(const k of [.25,.5,.75])shells+=sphere(ball.at(eta,ball.chi0*k).R,'#426678','2 4');
  shells+=sphere(s.R,gold);
  if(s.horizon!==null)shells+=sphere(s.horizon,red);
  if(s.marginal!==null)shells+=sphere(s.marginal,violet,'5 3');
  const shellFig='<figure><figcaption>'+t('物质壳层 · 空间切片','Dust shells · spatial slice')+'</figcaption>'+svg(shells,'0 0 330 270')+'</figure>';
  const X=chi=>42+210*chi/ball.chi0,Y=n=>245-215*n/Math.PI;
  let diagram=poly([[42,25],[42,245],[280,245]],'#68808d')+text(45,20,'η')+text(280,247,'χ');
  diagram+=poly([[X(ball.chi0),Y(0)],[X(ball.chi0),Y(ball.stop)]],gold);
  const line=(fn,color,dash='')=>poly(samples(240,k=>{const n=k*ball.stop;return [fn(n),n];}).filter(([chi])=>chi>=0&&chi<=ball.chi0).map(([chi,n])=>[X(chi),Y(n)]),color,dash);
  diagram+=line(n=>n-ball.formation,red)+line(n=>(Math.PI-n)/2,violet,'5 3');
  for(const sign of [-1,1])diagram+=line(n=>ball.chi0*.5+sign*(n-eta),sign<0?blue:aqua,sign<0?'3 4':'');
  diagram+=poly([[X(0),Y(eta)],[X(ball.chi0),Y(eta)]],'#fafafa','2 3')+dot(X(ball.chi0),Y(eta));
  const causalFig='<figure><figcaption>'+t('尘埃内部的径向光线','Radial light in the dust')+'</figcaption>'+svg(diagram,'0 0 330 270')+'</figure>';
  // Compact interior null labels independently, preserving null slopes.
  const comp=x=>Math.atan(x/2), P=(u,v)=>[54+122*(comp(v)-comp(u)),239-86*(comp(u)+comp(v))];
  const boundary=samples(120,k=>P(k*Math.PI-ball.chi0,k*Math.PI+ball.chi0));
  const singularEnd=boundary.at(-1);
  let pen=poly(samples(80,k=>P(k*Math.PI,k*Math.PI)),'#778794')+poly(boundary,gold)+poly(samples(80,k=>P(Math.PI-k*ball.chi0,Math.PI+k*ball.chi0)),red,'3 2');
  const surfaceH=P(ball.formation,ball.crossing+ball.chi0);
  pen+=poly(samples(90,k=>{const n=Math.max(0,ball.formation)+(ball.crossing-Math.max(0,ball.formation))*k;return P(ball.formation,2*n-ball.formation);}),red);
  // Exterior continuation in compact double-null coordinates: U fixed on H,
  // future null infinity at constant V, singular endpoint at timelike infinity.
  const vInf=2.5,uH=comp(ball.formation),ext=(u,v)=>[54+122*(v-u),239-86*(v+u)];
  const future=ext(uH,vInf);
  pen+=poly([surfaceH,future],red)+poly([singularEnd,future],red,'3 2')+poly([ext(-.50,vInf),future],blue)+text(future[0]+3,future[1]+12,'i⁺')+text((future[0]+ext(-.50,vInf)[0])/2,(future[1]+ext(-.50,vInf)[1])/2+14,'ℐ⁺');
  pen+=dot(...P(eta-ball.chi0,eta+ball.chi0))+text(45,255,t('中心','centre'));
  const penFig='<figure><figcaption>'+t('坍缩因果图 · 单一外部（示意）','Collapse Penrose diagram · single exterior (schematic)')+'</figcaption>'+svg(pen,'0 -60 445 330')+'</figure>';
  if(mode==='interior'||mode==='exterior'){
    const inside=mode==='interior',rr=inside?s.R:Math.max(ball.R0*1.5,3);
    const profile=samples(100,k=>{
      if(inside){const x=ball.chi0*k;return [35+255*k,227-185*ball.at(eta,x).mass];}
      const r=s.R+(rr-s.R)*k;return [35+255*k,227-185*(s.R/r)**6];
    });
    const legend=inside?'m(χ) / M':'K(r) / K(surface⁺)';
    const graph=poly([[35,33],[35,227],[292,227]],'#657885')+poly(profile,inside?aqua:gold)+text(38,20,legend)+text(38,248,inside?'0':'Rsurface')+text(262,248,inside?'χ₀':fmt(rr)+' m');
    return shellFig+'<figure><figcaption>'+t(inside?'内部质量分布':'外部真空曲率',inside?'Enclosed dust mass':'Exterior vacuum curvature')+'</figcaption>'+svg(graph,'0 0 330 270')+'</figure>';
  }
  if(mode==='penrose')return penFig;if(mode==='diagram')return causalFig;
  return mode==='split'?shellFig+causalFig+penFig:shellFig;
}
