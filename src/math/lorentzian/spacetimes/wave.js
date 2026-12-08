import {registerModel,modelRuntime} from './catalog.js';
import {unwrap} from '../results.js';
import {rk4} from '../rk4StepDoubling.js';
export const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
export const four=fn=>Array.from({length:4},(_,i)=>fn(i));
const three=fn=>Array.from({length:3},(_,i)=>fn(i));
const sign=[-1,1,1,1],matrix=fn=>four(i=>four(j=>fn(i,j)));
export const eta=matrix((i,j)=>i===j?sign[i]:0);
export const defaults={amplitude:1e-21,frequency:100,phase:0,theta:0,phi:0,psi:0,ratio:0,crossOnly:0,cycles:5};
export function basis({theta,phi,psi}){
  const n=[Math.sin(theta)*Math.cos(phi),Math.sin(theta)*Math.sin(phi),Math.cos(theta)];
  const a=[Math.cos(theta)*Math.cos(phi),Math.cos(theta)*Math.sin(phi),-Math.sin(theta)],b=[-Math.sin(phi),Math.cos(phi),0];
  const p=three(i=>Math.cos(psi)*a[i]+Math.sin(psi)*b[i]),q=three(i=>-Math.sin(psi)*a[i]+Math.cos(psi)*b[i]);
  return {n,p,q,plus:three(i=>three(j=>p[i]*p[j]-q[i]*q[j])),cross:three(i=>three(j=>p[i]*q[j]+q[i]*p[j]))};
}
// Tuples give value, first and second derivative with respect to retarded time.
export function packet(u,p){
  const T=p.cycles/p.frequency;
  if(u<=0||u>=T)return {plus:[0,0,0],cross:[0,0,0]};
  const k=Math.PI/T,w=2*Math.PI*p.frequency,s=Math.sin(k*u),c=Math.cos(k*u),v=w*u+p.phase;
  const env=s**4,de=4*k*s**3*c,dde=4*k*k*(3*s*s*c*c-s**4);
  const mode=(x,y,amp)=>[amp*env*x,amp*(de*x+env*w*y),amp*((dde-w*w*env)*x+2*w*de*y)];
  return {plus:mode(Math.cos(v),-Math.sin(v),p.crossOnly?0:p.amplitude),cross:p.crossOnly?mode(Math.cos(v),-Math.sin(v),p.amplitude):mode(Math.sin(v),Math.cos(v),p.amplitude*p.ratio)};
}
export function spatialTensor(w,b,order=0){
  return three(i=>three(j=>b.plus[i][j]*w.plus[order]+b.cross[i][j]*w.cross[order]));
}
export function jets(w,b){
  const k=[1,...b.n.map(x=>-x)],extend=order=>{const h=spatialTensor(w,b,order);return matrix((i,j)=>i&&j?h[i-1][j-1]:0);};
  const h=extend(0),d=extend(1),dd=extend(2);
  return {h,dh:four(a=>matrix((i,j)=>k[a]*d[i][j])),ddh:four(a=>four(b=>matrix((i,j)=>k[a]*k[b]*dd[i][j])))};
}
// Input jets can represent a general symmetric perturbation, independent of TT gauge.
export function linearized({h,dh,ddh}){
  const trace=m=>sign.reduce((v,s,i)=>v+s*m[i][i],0);
  const reverse=m=>matrix((i,j)=>m[i][j]-.5*eta[i][j]*trace(m));
  const gamma=four(r=>matrix((i,j)=>.5*sign[r]*(dh[i][r][j]+dh[j][r][i]-dh[r][i][j])));
  const R=four(r=>four(s=>matrix((m,n)=>.5*sign[r]*(ddh[m][s][r][n]-ddh[n][s][r][m]-ddh[m][r][n][s]+ddh[n][r][m][s]))));
  const ricci=matrix((s,n)=>sign.reduce((v,_,r)=>v+R[r][s][r][n],0)),scalar=trace(ricci);
  const dbar=dh.map(reverse),box=matrix((i,j)=>sign.reduce((v,s,a)=>v+s*ddh[a][a][i][j],0));
  return {trace:trace(h),bar:reverse(h),gamma,R,ricci,scalar,einstein:matrix((i,j)=>ricci[i][j]-.5*eta[i][j]*scalar),
    divergence:four(j=>sign.reduce((v,s,i)=>v+s*dbar[i][i][j],0)),box:reverse(box)};
}
export const validWave=p=>Object.keys(defaults).every(k=>Number.isFinite(p[k]))&&p.frequency>0&&p.cycles>=1&&p.cycles<=20&&Math.abs(p.ratio)<=1&&p.amplitude>=0&&p.amplitude<=.01;
const local=(q,p)=>{const b=basis(p);return jets(packet(q[0]-dot(b.n,q.slice(1)),p),b);};
const chart={id:'tt',name:{en:'TT Cartesian',zh:'TT 直角坐标'},axes:['t','x','y','z'].map((id,i)=>({id,label:id,role:i?'space':'time',unit:'geometric',toInternal:x=>x,fromInternal:x=>x})),
  domain:q=>({valid:q.every(Number.isFinite)}),metricAt(q,p){const h=local(q,p).h;return matrix((i,j)=>eta[i][j]+h[i][j]);},
  metricDerivativeAt:(q,p)=>local(q,p).dh,futureTimelikeAt:()=>[1,0,0,0]};
registerModel({id:'linear-tt',name:{en:'Weak TT packet',zh:'弱场 TT 波包'},dimension:4,signature:sign,charts:[chart],defaultChartId:chart.id,
  transitions:[],experiments:[],initialConditions:()=>[],parameters:Object.entries(defaults).map(([id,value])=>({id,default:value,unit:id==='frequency'?'Hz':'1'})),validateParameters:validWave});
export const waveRuntime=p=>unwrap(modelRuntime('linear-tt',{parameters:p}));

// First-order Jacobi response. Integrate displacement away from the identity
// to preserve strains many orders of magnitude below machine epsilon.
export function deviations(start,end,count,sample,initial=[0,0,0,0]){
  const step=(end-start)/count,values=[initial];let state=initial;
  const rhs=(t,y)=>{const w=sample(t);return [y[2],y[3],w.plus[2]/2,w.cross[2]/2];};
  for(let i=0;i<count;i++){state=rk4(start+i*step,start+(i+1)*step,state,rhs);values.push(state);}
  return values;
}
export function properChange(unit,h){
  const strain=dot(unit,h.map(r=>dot(r,unit)));
  return strain/(1+Math.sqrt(1+strain));
}
