import { boundaries,geometry } from '../../math/lorentzian/spacetimes/kerr.js';
import { oblate } from '../../math/lorentzian/spacetimes/kerrGeodesics.js';

// Oblate BL coordinates drawn in an auxiliary Euclidean diagram, in units of M.
export function diagram(canvas,s,path,index){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w || !h)return [];
  const dpr=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const a=s.chi,inc=(s.diagramInclination??s.inclination)*Math.PI/180,az=s.diagramAzimuth??s.azimuth, ca=Math.cos(az),sa=Math.sin(az),ci=Math.cos(inc),si=Math.sin(inc);
  const scale=Math.min(w,h)/((s.field/38)*Math.max(9,s.radius*2.4)),picks=[];
  function project([x,y,z]){
    const along=x*ca+y*sa;
    return [w/2+scale*(y*ca-x*sa),h/2-scale*(z*si-along*ci)];
  }
  function line(points,color,width=1){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;
    points.forEach((p,i)=>{const [x,y]=project(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();
  }
  function mark(xyz,label,color,key,sample){
    const [x,y]=project(xyz);ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,4,0,2*Math.PI);ctx.fill();
    ctx.font='12px system-ui';ctx.fillText(label,x+7,y-5);picks.push({x,y,key,sample});
  }
  const {plus,minus}=boundaries(1,a,0),range=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  for(const [rad,col] of [[()=>plus,'#66d3cd'],[()=>minus,'#a690ff'],...(s.ergo?[[h=>boundaries(1,a,h).ergo,'#f3a765']]:[])]){
    for(let j=1;j<8;j++){const h=j*Math.PI/8;line(range(100,t=>oblate(rad(h),h,t*2*Math.PI,a)),col+'99');}
    for(let j=0;j<12;j++)line(range(48,t=>oblate(rad(t*Math.PI),t*Math.PI,j*Math.PI/6,a)),col+'55');
  }
  line(range(96,t=>oblate(0,Math.PI/2,2*Math.PI*t,a)),'#ed739d',2);
  if(s.drag){
    for(const r of [plus+.3,3.3,5.5]){
      for(const theta of [Math.PI/3,Math.PI/2]){
        const angle=geometry(r,theta,1,a).omega*11;
        if(Math.abs(angle)<1e-5)continue;
        for(let j=0;j<6;j++){
          const phi=Math.PI*j/3,pt=t=>oblate(r,theta,phi+t*angle,a);
          line(range(12,pt),'#8ebce0');
          const tip=project(pt(1)),earlier=project(pt(.9)),dir=Math.atan2(tip[1]-earlier[1],tip[0]-earlier[0]);
          ctx.beginPath();ctx.moveTo(...tip);
          for(const delta of [-.5,.5])ctx.lineTo(tip[0]-5*Math.cos(dir+delta),tip[1]-5*Math.sin(dir+delta));
          ctx.fillStyle='#8ebce0';ctx.fill();
        }
      }
    }
  }
  const surfacePoints=[
    ['outerH','r₊',plus,Math.PI/2,az+Math.PI/2,'#66d3cd'],
    ['innerH','r₋',minus,Math.PI/2,az-Math.PI/2,'#a690ff'],
    ['ring','Σ=0',0,Math.PI/2,az,'#ed739d']
  ];
  if(s.ergo)surfacePoints.push(['staticLimit','gₜₜ=0',2,Math.PI/2,az+.96,'#f3a765']);
  for(const [key,label,r,h,phi,color] of surfacePoints)mark(oblate(r,h,phi,a),label,color,key);
  const theta=s.latitude*Math.PI/180;
  mark(oblate(s.radius,theta,az,a),'ω','#8ebce0','probe');
  if(path){
    line(path.xyz,s.subject==='photon'?'#ffd077':'#e6b29c',1.7);
    const xyz=path.xyz[index];
    if(xyz)mark(xyz,s.subject==='photon'?'k':'u','#fff0bf',s.subject,index);
    path.xyz.forEach((p,i)=>{const [x,y]=project(p);picks.push({x,y,key:s.subject,sample:i});});
  }
  return picks;
}
