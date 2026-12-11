import {gll,legendre} from './methods.js';
import {inverseMatrix} from '../matrix.js';
import {dot} from './fluid.js';
// Elements contain regular local conservative states, x-node fastest.
// Return regular states. Multiplying by chi recovers the stored conservative state.
export function dampElements(elements,{nx,ny,degree=2,widths=[1,1],speed=[1,1],strength=.02,dt=.01,normalization='cross',periodic=[false,false]}){
 const {nodes,weights,D}=gll(degree),n=nodes.length,mu=nodes.flatMap((_,j)=>nodes.map((_,i)=>weights[i]*weights[j]));
 const num=elements[0].U[0].length;
 const range=es=>Array.from({length:num},(_,k)=>{
  let den=0,sum=0,min=Infinity,max=-Infinity;
  for(const e of es)for(let l=0;l<n*n;l++){const x=e.U[l][k];sum+=mu[l]*x;den+=mu[l];min=Math.min(x,min);max=Math.max(x,max);}
  const mean=sum/den;return Math.max(max-mean,mean-min);
 });
 const global=range(elements),rows=Array.from({length:ny},(_,j)=>range(elements.slice(j*nx,(j+1)*nx))),cols=Array.from({length:nx},(_,i)=>range(elements.filter((_,k)=>k%nx===i)));
 let largest=0;for(const e of elements)for(const u of e.U)largest=Math.max(largest,Math.hypot(...u));
 const cutoff=Math.max(1e-8*largest,1000*Number.EPSILON);
 const traces=elements.map(e=>[0,1].map(axis=>{
  let V=e.U;const out=[];
  for(let m=0;m<=degree;m++){
   const index=(along,cross)=>axis?along*n+cross:cross*n+along;
   out.push([0,n-1].map(side=>nodes.map((_,l)=>V[index(side,l)])));
   if(m<degree)V=V.map((u,k)=>u.map((_,b)=>dot(D[axis?Math.floor(k/n):k%n],nodes.map((_,s)=>V[index(s,axis?k%n:Math.floor(k/n))][b]))*2/widths[axis]));
  }return out;
 }));
 return elements.map(({U,chi},index)=>{
  const delta=Array(degree+1).fill(0),i=index%nx,j=Math.floor(index/nx);
  for(const axis of [0,1]){
   const line=axis?cols[i]:rows[j],size=axis?ny:nx,loc=axis?j:i;
   for(let m=0,factorial=1;m<=degree;m++){if(m)factorial*=m;
    const jump=Array(num).fill(0);
    for(const side of [0,1]){
     let adj=loc+(side?1:-1);if(periodic[axis])adj=(adj+size)%size;if(adj<0||adj>=size)continue;
     const next=axis?adj*nx+i:j*nx+adj,own=traces[index][axis][m][side],other=traces[next][axis][m][1-side];
     jump.forEach((_,k)=>{jump[k]+=Math.sqrt(weights.reduce((s,w,l)=>s+.5*w*(own[l][k]-other[l][k])**2,0));});
    }
    const sigma=Math.max(...jump.map((v,k)=>{const den=normalization==='global'?global[k]:Math.max(line[k],1e-6*global[k]);
     return global[k]>cutoff&&den>1000*Number.EPSILON?(2*m+1)*widths[axis]**m*v/(2*factorial*den):0;}));
    delta[m]+=speed[axis]*(2*degree+1)*sigma/widths[axis];
   }
  }
  const mass=mu.map((w,k)=>w*chi[k]),den=mass.reduce((s,v)=>s+v,0);
  const anchor=U[0].map((_,b)=>dot(mass,U.map(row=>row[b]))/den);
  let previous=U.map(()=>anchor),out=U.map(()=>anchor.slice()),cumulative=delta[0];
  for(let r=1;r<=degree;r++){
   cumulative+=delta[r];const retention=Math.exp(-strength*dt*cumulative);let projected=U;
   if(r<degree){
    const basis=Array.from({length:(r+1)**2},(_,a)=>nodes.flatMap(y=>nodes.map(x=>legendre(a%(r+1),x)*legendre(Math.floor(a/(r+1)),y))));
    const gram=basis.map(p=>basis.map(q=>dot(mass,p.map((v,l)=>v*q[l])))),inverse=inverseMatrix(gram);
    const rhs=basis.map(p=>anchor.map((_,b)=>dot(mass,p.map((v,l)=>v*U[l][b]))));
    const coeff=inverse.map(row=>anchor.map((_,b)=>dot(row,rhs.map(v=>v[b]))));
    projected=U.map((u,l)=>u.map((_,b)=>dot(basis.map(v=>v[l]),coeff.map(v=>v[b]))));
   }
   out=out.map((u,l)=>u.map((v,b)=>v+retention*(projected[l][b]-previous[l][b])));previous=projected;
  }
  return {U:out,delta,anchor};
 });
}
