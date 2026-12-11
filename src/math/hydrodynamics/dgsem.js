import {fluid,recover,entropyPair,llf,flux} from './fluid.js';
import {gll,ssprk3,weightedPCP} from './methods.js';
import {dampElements} from './oe.js';
import {wave} from './initial.js';

// Strong-form tensor-product split DGSEM, restricted to the periodic planar wave.
// No geometry approximation is used here: chi=1 and the geometric source vanishes.
export function planarWaveDG({mesh=8,degree=2,cfl=.8,sOE=0,finalTime=.1}={}){
 if(!Number.isInteger(mesh)||mesh<2||mesh>128||!Number.isInteger(degree)||degree<1||degree>4||!(finalTime>=0&&cfl>0&&cfl<=1&&sOE>=0))throw RangeError('Invalid planar DG configuration');
 const {nodes,weights,D}=gll(degree),n=degree+1,N=n*n,G=5/3,dx=1/mesh,mu=weights.flatMap(y=>weights.map(x=>x*y)),chi=Array(N).fill(1);
 const point=(cell,l)=>[(cell%mesh+(1+nodes[l%n])/2)*dx,(Math.floor(cell/mesh)+(1+nodes[Math.floor(l/n)])/2)*dx];
 const cells=mesh*mesh;let state=Array.from({length:cells},(_,c)=>nodes.flatMap((_,j)=>nodes.flatMap((_,i)=>fluid(wave(...point(c,j*n+i)),G).U))).flat();
 const cellStates=(S,c)=>Array.from({length:N},(_,l)=>S.slice(4*(c*N+l),4*(c*N+l+1)));
 const total=S=>S.reduce((s,v,k)=>s+(k%4===0?v*mu[Math.floor(k/4)%N]:0),0)*dx**2/4;
 const startMass=total(state);let time=0,steps=0,rejections=0;
 function residual(S){
  const prim=Array.from({length:cells},(_,c)=>cellStates(S,c).map(u=>recover(u,G))),out=new Float64Array(S.length);
  for(let c=0;c<cells;c++){
   const ix=c%mesh,iy=Math.floor(c/mesh);
   for(const axis of [0,1]){
    const hi=axis?((iy+1)%mesh)*mesh+ix:iy*mesh+(ix+1)%mesh;
    const idx=(s,l)=>axis?s*n+l:l*n+s;
    for(let l=0;l<n;l++){
     for(let i=0;i<n;i++)for(let j=i;j<n;j++){
      const I=idx(i,l),J=idx(j,l),F=i===j?flux(prim[c][I],G,axis):entropyPair(prim[c][I],prim[c][J],G,axis);
      for(let b=0;b<4;b++){
       out[4*(c*N+I)+b]-=4/dx*D[i][j]*F[b];
       if(i!==j)out[4*(c*N+J)+b]-=4/dx*D[j][i]*F[b];
      }
     }
     const I=idx(degree,l),J=idx(0,l),p=prim[c][I],q=prim[hi][J],F=llf(p,q,G,axis),left=flux(p,G,axis),right=flux(q,G,axis);
     for(let b=0;b<4;b++){
      out[4*(c*N+I)+b]-=2/dx*(F[b]-left[b])/weights[degree];
      out[4*(hi*N+J)+b]+=2/dx*(F[b]-right[b])/weights[0];
     }
    }
   }
  }
  return out;
 }
 while(time<finalTime){
  let dt=Math.min(cfl*dx/(2*degree+1),finalTime-time);
  for(let retry=0;;retry++){
   try{
    const stabilize=S=>{
     let elements=Array.from({length:cells},(_,c)=>({U:cellStates(S,c),chi}));
     if(sOE)elements=dampElements(elements,{nx:mesh,ny:mesh,degree,widths:[dx,dx],strength:sOE,dt,periodic:[true,true]});
     return elements.flatMap(({U})=>weightedPCP(U,chi,mu).W.flat());
    };
    state=ssprk3(state,dt,residual,stabilize);time+=dt;steps++;break;
   }catch(e){if(retry>=12)throw e;dt/=2;rejections++;}
  }
 }
 const sums=[0,0,0],ref=[0,0,0];
 for(let c=0;c<cells;c++)cellStates(state,c).forEach((u,l)=>{
  const truth=wave(...point(c,l),time)[0],err=Math.abs(recover(u,G)[0]-truth),w=mu[l]*dx**2/4;
  sums[0]+=w*err;sums[1]+=w*err**2;sums[2]=Math.max(sums[2],err);
  ref[0]+=w*truth;ref[1]+=w*truth**2;ref[2]=Math.max(ref[2],truth);
 });
 return {geometry:'planar',method:'EC split DGSEM / classical LLF / SSPRK(3,3) / weighted PCP',mesh,degree,cfl,sOE,time,steps,rejections,massChange:total(state)-startMass,error:[sums[0]/ref[0],Math.sqrt(sums[1]/ref[1]),sums[2]/ref[2]]};
}
