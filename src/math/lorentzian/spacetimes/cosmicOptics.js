import {S,C} from './flrw.js';
const dot=(u,v)=>u.reduce((sum,x,i)=>sum+x*v[i],0);
const norm=v=>Math.hypot(...v);
function radial(v){const r=norm(v);return [r,r?v.map(x=>x/r):[0,0,1]];}
function inverseHalf(K,x){
  if(!K)return x;
  const k=Math.sqrt(Math.abs(K));return (K>0?Math.asin(Math.min(1,x*k)):Math.asinh(x*k))/k;
}
// Constant-curvature cosine law in a cancellation-resistant half-angle form.
// Return the bearing in a parallel-transported local basis at the observer.
export function separation(K,from,to){
  const [r,u]=radial(from),[s,v]=radial(to),mu=Math.min(1,Math.max(-1,dot(u,v)));
  const halfAngle=v.reduce((n,x,i)=>n+(x-u[i])**2/4,0);
  const chi=2*inverseHalf(K,Math.sqrt(Math.max(0,S(K,(r-s)/2)**2+S(K,r)*S(K,s)*halfAngle)));
  const radialPart=C(K,r)*S(K,s)*mu-S(K,r)*C(K,s);
  const delta=v.map((x,i)=>radialPart*u[i]+S(K,s)*(x-mu*u[i])),length=norm(delta);
  return {chi,bearing:length?delta.map(x=>x/length):[0,0,0]};
}
export function distanceMeasures(bg,ae,ao,chi){
  if(!(ao>=ae&&ae>0&&chi>=0))return {status:'invalid'};
  if(bg.K>0&&chi>=Math.PI/Math.sqrt(bg.K)-1e-8)return {status:'caustic'};
  const ratio=ao/ae,dm=S(bg.K,chi),da=ae*dm;
  return {status:'received',chi,dm,da,dl:ratio**2*da,proper:ao*chi,z:ratio-1,frequency:1/ratio,
    travel:bg.at(ao).t-bg.at(ae).t,ae,ao};
}
export function signal(bg,ae,chi){
  if(!(Number.isFinite(chi)&&chi>=0&&ae>bg.low&&ae<bg.high))return {status:'invalid'};
  try{
  const emission=bg.at(ae),target=emission.eta+chi;
  const ao=bg.atEta(target);
  if(ao)return distanceMeasures(bg,ae,Math.max(ae,ao),chi);
  const horizon=bg.horizons(ae).event;
  if(horizon.status==='finite'&&chi>=horizon.value)return {status:'unreachable',ae,chi};
  return {status:horizon.status==='undetermined'?'branch-limit':'outside-table',ae,chi};
  }catch{return {status:'numerical-failure',ae,chi};}
}
export function received(bg,ao,chi){
  if(!(Number.isFinite(chi)&&chi>=0&&ao>bg.low&&ao<bg.high))return {status:'invalid'};
  try{
  const emission=bg.atEta(bg.at(ao).eta-chi);
  if(!emission){const limit=bg.horizons(ao).particle;
    return {status:limit.status==='finite'&&chi>=limit.value?'beyond-particle':'outside-table'};}
  return distanceMeasures(bg,Math.min(ao,emission),ao,chi);
  }catch{return {status:'numerical-failure'};}
}
export function triangle(K,side){
  const halfBase=inverseHalf(K,S(K,side)*.5),base=2*halfBase;
  // Angle at the tip of a right half-triangle (right angle at the base midpoint).
  const beta=Math.acos(Math.min(1,Math.max(-1,C(K,side)*S(K,halfBase)/(S(K,side)*C(K,halfBase)))));
  return {base,beta,sum:Math.PI/3+2*beta,circumference:2*Math.PI*S(K,side)};
}
