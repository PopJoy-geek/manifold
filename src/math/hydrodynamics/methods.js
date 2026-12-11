import {cone,dot} from './fluid.js';
export function legendre(n,x){let prev=1,p=x;if(!n)return prev;for(let k=2;k<=n;k++){const next=((2*k-1)*x*p-(k-1)*prev)/k;prev=p;p=next;}return p;}
export function gll(n){
 if(!Number.isInteger(n)||n<1||n>12)throw RangeError('GLL degree 1…12');
 const nodes=Array.from({length:n+1},(_,i)=>{
   if(i===0)return -1;if(i===n)return 1;let x=-Math.cos(Math.PI*i/n);
   for(let k=0;k<32;k++){const p=legendre(n,x),delta=(x*p-legendre(n-1,x))/((n+1)*p);x-=delta;if(Math.abs(delta)<1e-15)break;}return x;
 });
 const weights=nodes.map(x=>2/(n*(n+1)*legendre(n,x)**2));
 const D=nodes.map((x,i)=>nodes.map((y,j)=>i===j?0:legendre(n,x)/(legendre(n,y)*(x-y))));
 D.forEach((row,i)=>{row[i]=-row.reduce((a,b)=>a+b,0);});
 const Q=D.map((row,i)=>row.map(d=>d*weights[i]));
 const residual=Math.max(...Q.flatMap((row,i)=>row.map((q,j)=>Math.abs(q+Q[j][i]-(i===j?(i===0?-1:i===n?1:0):0)))));
 return {nodes,weights,D,Q,residual};
}
export function axisRepair(W,chi,weights,D){
 const positive=chi.map((c,i)=>c>0?i:-1).filter(i=>i>=0),axis=chi.map((c,i)=>c===0?i:-1).filter(i=>i>=0);
 const den=positive.reduce((s,i)=>s+weights[i],0);if(!(den>0))throw RangeError('Zero-volume line');
 const defect=W[0].map((_,k)=>axis.reduce((s,i)=>s+weights[i]*W[i][k],0)/den);
 const repaired=W.map((u,i)=>u.map((x,k)=>chi[i]>0?x+defect[k]:0));
 const traces=axis.map(i=>{const denominator=dot(D[i],chi);if(!denominator)throw RangeError('Axis zero must be simple');
 return repaired[0].map((_,k)=>dot(D[i],repaired.map(row=>row[k]))/denominator);});
 return {repaired,traces};
}
export function weightedPCP(W,chi,weights,eta=.1){
 if(chi.some(x=>!(x>0))||weights.some(w=>!(w>0))||!(eta>=0&&eta<1))throw RangeError('Positive quadrature and geometry required');
 const den=dot(chi,weights);
 const anchor=W[0].map((_,k)=>dot(weights,W.map(row=>row[k]))/den);
 const R=u=>Math.hypot(...u.slice(0,3)),q=cone(anchor);
 if(!(anchor[0]>0&&q>0))throw RangeError('Invalid cell anchor');
 const delta=eta*q/(anchor[3]+R(anchor)),A=W.map((row,i)=>row.map(v=>v/chi[i])),theta=[];
 function scale(fn,floor,onlyDensity){
   const base=fn(anchor),min=Math.min(...A.map(fn)),s=min>=floor?1:(base-floor)/(base-min);
   theta.push(s);for(const row of A)for(let k=0;k<(onlyDensity?1:4);k++)row[k]=anchor[k]+s*(row[k]-anchor[k]);
 }
 scale(u=>u[0],Math.min(1e-11,anchor[0]),true);
 scale(cone,Math.min(1e-11,q),false);
 scale(u=>(1-delta)*u[3]-(1+delta)*R(u),0,false);
 return {anchor,theta,W:A.map((row,i)=>row.map(v=>v*chi[i]))};
}
export function ssprk3(U,dt,rhs,certify){
 const stage=(u,w,a,b)=>{const k=rhs(w);const out=u.map((v,i)=>a*v+b*(w[i]+dt*k[i]));return certify(out);};
 const a=stage(U,U,0,1),b=stage(U,a,.75,.25);
 return stage(U,b,1/3,2/3);
}
