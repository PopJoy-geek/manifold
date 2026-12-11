export const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
export const cone=([D,m,n,E])=>E-Math.hypot(D,m,n);
function checkGamma(g){if(!(g>1&&g<=2))throw RangeError('EOS: 1 < Γ ≤ 2');}
// Primitive order is fixed by paper §6.2. Velocities are orthonormal.
export function fluid(P,g){
  checkGamma(g);const [rho,x,y,p]=P,v2=x*x+y*y;
  if(P.length!==4||!P.every(Number.isFinite)||!(rho>0&&p>0&&v2<1))throw RangeError('ρ,p > 0; |v| < 1');
  const L=1/Math.sqrt(1-v2),h=1+g*p/((g-1)*rho),cs=Math.sqrt(g*p/(rho*h)),D=L*rho,Z=rho*h*L*L;
  const U=[D,Z*x,Z*y,Z-p],s=Math.log(p)-g*Math.log(rho),eta=-D*s/(g-1),zeta=rho/p;
  if(!U.every(Number.isFinite)||cone(U)<=0)throw RangeError('双精度下不可分辨的可容许状态 / Unresolved admissibility');
  return {P,U,L,h,cs,s,eta,V:[(g-s)/(g-1)+zeta,zeta*L*x,zeta*L*y,-zeta*L],margin:cone(U),mach:L*Math.sqrt(v2*(1-cs**2))/cs};
}
export function recover(U,g){
  checkGamma(g);const [D,m,n,E]=U;
  if(U.length!==4||!U.every(Number.isFinite)||D<=0||cone(U)<=0)throw RangeError('不可容许守恒态 / Inadmissible conservative state');
  const residual=p=>{const z=E+p,invL=Math.sqrt(1-(m/z)**2-(n/z)**2);return z*invL**2-D*invL-g*p/(g-1);};
  let lo=0,hi=E;
  if(residual(hi)>0)throw RangeError('压力根未括住 / Unbracketed pressure');
  for(let it=0;it<72;it++){const mid=(lo+hi)/2;if(residual(mid)>0)lo=mid;else hi=mid;if(hi-lo<=2e-13*Math.max(hi,Number.MIN_VALUE))break;}
  const p=(lo+hi)/2,x=m/(E+p),y=n/(E+p);
  return [D*Math.sqrt(1-x*x-y*y),x,y,p];
}
export function flux(P,g,d){const {U}=fluid(P,g),v=P[d+1];return [U[0]*v,U[1]*v+(d===0?P[3]:0),U[2]*v+(d===1?P[3]:0),U[d+1]];}
const mean=(a,b)=>(a+b)/2;
function logMean(a,b){const x=(b-a)/(b+a);return Math.abs(x)<1e-4?mean(a,b)*(1-x*x/3-4*x**4/45):(b-a)/(Math.log(b)-Math.log(a));}
// Fu & Liu, Appendix B. The time state and both spatial fluxes share means.
export function entropyPair(left,right,g,axis){
  const l=fluid(left,g),r=fluid(right,g),z1=left[0]/left[3],z2=right[0]/right[3],z=mean(z1,z2);
  const rho=mean(left[0],right[0]),rhoLog=logMean(left[0],right[0]),a=1+1/((g-1)*logMean(z1,z2));
  const L=mean(l.L,r.L),v=[1,2].map(i=>mean(left[i],right[i])),K=[1,2].map(i=>mean(l.L*left[i],r.L*right[i]));
  if(axis===-1){const E=(a*rhoLog*L*L+rho/z*dot(K,K))/(L*L-dot(K,K));return [rhoLog*L,...K.map(k=>k/L*(E+rho/z)),E];}
  const chi=v.map(x=>2*x/((1/l.L)*(1/r.L)*(1/l.L+1/r.L)));
  const R=L*L+L*dot(v,chi)-dot(K,chi),D=rhoLog*K[axis];
  const m=chi.map((c,b)=>(a*z*c*D+rho*((axis===b?R:0)+K[axis]*c))/(z*R));
  return [D,...m,(a*D+dot(K,m))/L];
}
export function llf(P,Q,g,d){const a=fluid(P,g),b=fluid(Q,g),f=flux(P,g,d),other=flux(Q,g,d);return f.map((v,k)=>(v+other[k]-(b.U[k]-a.U[k]))/2);}
