// Spherical reduction of past-directed null geodesics. Lengths use r0;
// u=atan(ell/r0) compactifies both asymptotic ends. E is scaled to one.
import {interpolateEmission} from '../appearance/emitters.js';
const half=Math.PI/2;
const opticalRadius=(u,alpha)=>Math.exp(-alpha*Math.cos(u)**2)/Math.cos(u);
export function segment(u,v,b,alpha,n=64,time=false){
  let angle=0,dt=0;
  if(u===v)return {angle,dt};
  for(let i=0;i<n;i++){
    const x=Math.PI*(i+.5)/n, at=u+(v-u)*Math.sin(x/2)**2,c=Math.cos(at),inv=Math.exp(-2*alpha*c*c);
    const weight=Math.abs(v-u)*Math.PI*Math.sin(x)/(2*n*Math.sqrt(Math.max(1e-26,inv-b*b*c*c)));
    angle+=b*weight;if(time)dt+=inv*weight/(c*c);
  }
  return {angle,dt};
}
export function skyRay(l,eta,alpha,n=96){
  const u=Math.atan(l),b=Math.sin(eta)*opticalRadius(u,alpha),dir=Math.cos(eta)>=0?1:-1;
  const critical=Math.exp(-alpha),inward=l*dir<0;
  if((inward||Math.abs(l)<1e-12)&&Math.abs(b-critical)<1e-11)return {status:'unresolved',b};
  let side=dir,angle;
  if(inward && b>critical){
    let lo=0,hi=Math.abs(u);
    for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(opticalRadius(mid,alpha)<b)lo=mid;else hi=mid;}
    const turning=Math.sign(l)*(lo+hi)/2;side=Math.sign(l);
    angle=segment(u,turning,b,alpha,n).angle+segment(turning,side*half,b,alpha,n).angle;
  }else if(inward)angle=segment(u,0,b,alpha,n).angle+segment(0,side*half,b,alpha,n).angle;
  else angle=segment(u,side*half,b,alpha,n).angle;
  return {status:angle<8*Math.PI?'resolved':'unresolved',angle,b,side,order:Math.floor(angle/(2*Math.PI))};
}
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export const sphere=([,,t,p])=>[Math.sin(t)*Math.cos(p),Math.sin(t)*Math.sin(p),Math.cos(t)];
export function axes(q){
  const [,,t,p]=q;return [sphere(q),[Math.cos(t)*Math.cos(p),Math.cos(t)*Math.sin(p),-Math.sin(t)],[-Math.sin(p),Math.cos(p),0]];
}
export function skyDirection(q,n,angle){
  const [er,et,ep]=axes(q),s=Math.hypot(n[1],n[2]);
  return er.map((x,i)=>x*Math.cos(angle)+(s?(et[i]*n[1]+ep[i]*n[2])/s:0)*Math.sin(angle));
}
export function pastRay(basis,direction){
  const k=basis[0].map((x,i)=>-x+direction.reduce((s,d,j)=>s+d*basis[j+1][i],0));
  return {n:k.slice(1).map(x=>x/(-k[0])),frequency:-k[0]};
}
export function sight(yaw,pitch,fov,x,y,aspect){
  const k=Math.tan(fov/2),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const v=[-cp*cy-x*k*aspect*sy+y*k*sp*cy,-sp-y*k*cp,cp*sy-x*k*aspect*cy-y*k*sp*sy];
  const norm=Math.hypot(...v);return v.map(k=>k/norm);
}
// Earliest direct radial-monotone image. Intersect the reception light cone
// with the accepted timelike emitter history. Other object images are unresolved.
export function directImage(history,obs,basis,a,alpha){
  if(!history?.length)return null;
  const [tr,lr]=obs,ur=Math.atan(lr/a),ro=opticalRadius(ur,alpha);
  const oe=axes(obs);
  function connect(t){
    const row=interpolateEmission(history,t);if(!row)return null;
    const q=row.slice(0,4),ue=Math.atan(q[1]/a),es=sphere(q),cos=Math.max(-1,Math.min(1,dot(oe[0],es)));
    const sep=Math.acos(cos),sgn=Math.sign(q[1]-lr);
    if(!sgn)return null;
    let lo=0,hi=Math.min(ro,opticalRadius(ue,alpha));
    if(ur*ue<=0)hi=Math.exp(-alpha);
    if(sep>1e-7){
      if(segment(ur,ue,hi,alpha).angle<sep)return null;
      for(let i=0;i<25;i++){const mid=(lo+hi)/2;if(segment(ur,ue,mid,alpha,32).angle<sep)lo=mid;else hi=mid;}
    }else hi=0;
    const b=(lo+hi)/2,sin=b/ro,ang=Math.sin(sep);
    const n=[sgn*Math.sqrt(Math.max(0,1-sin*sin)),...oe.slice(1).map(v=>ang>1e-7?sin*dot(v,es)/ang:0)];
    const delay=a*segment(ur,ue,b,alpha,96,true).dt;
    return {row,n,b,delay,residual:t+delay-tr};
  }
  let lo=history[0][0],hi=Math.min(tr,history.at(-1)[0]);
  if(hi<=lo)return null;
  let left=connect(lo),right=connect(hi);
  if(!left||left.residual>0||!right||right.residual<0)return null;
  for(let i=0;i<24;i++){const mid=(lo+hi)/2,ray=connect(mid);if(!ray)return null;if(ray.residual>0)hi=mid;else lo=mid;}
  const ray=connect((lo+hi)/2);if(!ray)return null;
  const {row,n,b,delay}=ray;
  // Local null vector (-1,n) converted into observer-rest-frame spatial direction.
  const norm=basis[0][0]+dot(n,basis[0].slice(1));
  const direction=basis.slice(1).map(v=>(v[0]+dot(v.slice(1),n))/norm);
  const q=row.slice(0,4),r=Math.hypot(a,q[1]),re=opticalRadius(Math.atan(q[1]/a),alpha);
  const se=b/re,ae=axes(q),angle=Math.acos(Math.max(-1,Math.min(1,dot(ae[0],oe[0]))));
  const nEmit=[Math.sign(q[1]-lr)*Math.sqrt(Math.max(0,1-se*se)),...ae.slice(1).map(v=>angle>1e-7?-se*dot(v,oe[0])/Math.sin(angle):0)];
  const lapseE=Math.exp(alpha*(a/r)**2),lapseR=Math.exp(alpha/(1+(lr/a)**2));
  const denom=lapseE*row[4]+dot(nEmit,[row[5],r*row[6],r*Math.sin(q[2])*row[7]]);
  return {direction,emission:q,reception:obs,delay,g:norm*lapseE/(lapseR*denom),residual:ray.residual};
}
