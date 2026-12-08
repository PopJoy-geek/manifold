import {SPEED_OF_LIGHT as c} from '../units.js';
export {c};
export const solarSeconds=4.9254909476412675e-6,mpcSeconds=3.085677581491367e22/c;
export const binaryDefaults={m1:32,m2:22,r0:22,distance:100,inclination:.55};
export const cutRatio=12;
// Observer basis x,y, with the line of sight along z. The initial
// separation lies on the projected y axis. Contract the STF quadrupole
// acceleration with the two TT basis tensors (adiabatic circular orbit).
export function quadrupole(o,mu,D,inclination){
  const ci=Math.cos(inclination),si=Math.sin(inclination),s=Math.sin(o.phase),c=Math.cos(o.phase);
  const radial=[-s,c*ci,c*si],tangent=[-c,-s*ci,-s*si],factor=4*mu*o.R**2*o.omega**2/D;
  const projected=(i,j)=>factor*(tangent[i]*tangent[j]-radial[i]*radial[j]);
  return [(projected(0,0)-projected(1,1))/2,projected(0,1)];
}
export function binary(p){
  if(!Object.keys(binaryDefaults).every(k=>Number.isFinite(p[k]))||p.m1<=0||p.m2<=0||p.r0<=cutRatio||p.distance<=0)throw RangeError('m₁,m₂,D > 0; R₀/M > 12');
  const a=p.m1*solarSeconds,b=p.m2*solarSeconds,M=a+b,mu=a*b/M,eta=mu/M,Mc=M*eta**.6;
  const R0=p.r0*M,limit=cutRatio*M,D=p.distance*mpcSeconds,B=64*mu*M*M/5;
  const duration=(R0**4-limit**4)/(4*B),f0=Math.sqrt(M/R0**3)/Math.PI,fmax=Math.sqrt(M/limit**3)/Math.PI;
  if(D<100*Math.max(R0,1/f0))throw RangeError('D must exceed 100 initial wavelengths and separations');
  function orbit(t){
    if(t<0||t>duration)return null;
    const x=-4*B*t/R0**4,R=R0*Math.exp(Math.log1p(x)/4),omega=Math.sqrt(M/R**3);
    // Exact integral of Omega dt using dt=-R^3 dR/B.
    const phase=-2*Math.sqrt(M)*R0**2.5*Math.expm1(.625*Math.log1p(x))/(5*B);
    const z=B/R**4,A=4*mu*M/(R*D),f=omega/Math.PI;
    return {R,omega,phase,f,A,z,df:1.5*z*f,energy:-mu*M/(2*R),radiated:mu*M/2*(1/R-1/R0),power:32/5*mu**2*M**3/R**5};
  }
  function strain(t){const o=orbit(t);if(!o)return null;
    const {A,z,omega,phase}=o,w=2*omega,alpha=1.5*z*w,cs=Math.cos(2*phase),sn=Math.sin(2*phase),ci=Math.cos(p.inclination);
    const mode=(v,d,scale)=>[A*scale*v,A*scale*(z*v+w*d),A*scale*((5*z*z-w*w)*v+(2*z*w+alpha)*d)];
    const plus=mode(cs,-sn,(1+ci*ci)/2),cross=mode(sn,cs,ci);
    [plus[0],cross[0]]=quadrupole(o,mu,D,p.inclination);
    return {plus,cross};
  }
  function farField(referenceRadius,offset,radius){
    if(!Number.isFinite(radius)||radius<100*Math.max(R0,1/f0))return {status:'near-zone'};
    const emission=(referenceRadius-radius)+offset,wave=strain(emission);
    if(!wave)return {status:emission<0?'before':'limit',emission};
    return {status:'received',emission,plus:wave.plus[0]*D/radius,cross:wave.cross[0]*D/radius};
  }
  return {M,mu,eta,Mc,D,R0,duration,f0,fmax,orbit,strain,farField};
}
// Keep the large epoch and the subsecond offset separate. Adding them as doubles
// at extragalactic distances would destroy the phase of the received waveform.
export function reception(model,epoch,offset,localDelay=0){
  const emission=epoch==='arrival'?offset-localDelay:offset-model.D-localDelay;
  const wave=model.strain(emission);
  return {emission,wave,status:emission<0?'before':wave?'received':'limit'};
}
export function antenna(b,angle){
  const u=[Math.cos(angle),Math.sin(angle),0],v=[-Math.sin(angle),Math.cos(angle),0];
  const project=(arm,e)=>arm.reduce((sum,x,i)=>sum+x*e[i].reduce((s,y,j)=>s+y*arm[j],0),0)/2;
  const U=[project(u,b.plus),project(u,b.cross)],V=[project(v,b.plus),project(v,b.cross)];
  return {u,v,U,V,F:U.map((x,i)=>x-V[i]),D:u.map((x,i)=>u.map((y,j)=>(x*y-v[i]*v[j])/2))};
}
export function detector(arms,plus,cross,length,laserNm,frequency){
  if(!(length>0&&laserNm>0&&frequency>0))throw RangeError('Positive detector scales required');
  const ratio=length*frequency/c;
  if(ratio>.01)return {status:'long-wave-limit',ratio};
  const response=a=>length*(a[0]*plus+a[1]*cross);
  const du=response(arms.U),dv=response(arms.V),diff=du-dv,phase=4*Math.PI*diff/(laserNm*1e-9);
  return {status:'valid',ratio,du,dv,diff,strain:diff/length,phase,darkPort:Math.sin(phase/2)**2};
}
