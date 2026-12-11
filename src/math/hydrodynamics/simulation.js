import {fluid,recover,cone,dot} from './fluid.js';
import {geometry} from './geometry.js';
import {initialState} from './initial.js';
import {ssprk3} from './methods.js';
const speed=(g,d)=>Math.abs(g.beta[d])+g.alpha*Math.hypot(g.theta[0][d],g.theta[1][d]);
function face(P,Q,g,dir,gam,farField=false){
 if(g.chi===0)return [0,0,0,0];
 const a=fluid(P,gam),b=fluid(Q,gam),normal=g.theta.map(row=>g.alpha*row[dir]);
 function projected(f){
   const v=f.P.slice(1,3),un=dot(v,normal)-g.beta[dir];
   return f.U.map((x,k)=>x*un+(k===1||k===2?normal[k-1]*f.P[3]:k===3?dot(v,normal)*f.P[3]:0));
 }
 const F=projected(a),G=projected(b),s=speed(g,dir);
 if(farField){
   // HLL boundary Riemann problem with relativistic normal acoustic speeds.
   const waves=f=>{const vn=f.P[dir+1],v2=f.P[1]**2+f.P[2]**2,cs2=f.cs**2;
     const spread=f.cs*Math.sqrt((1-v2)*(1-vn*vn-cs2*(v2-vn*vn))),base=vn*(1-cs2);
     return [(base-spread)/(1-v2*cs2),(base+spread)/(1-v2*cs2)];};
   const left=waves(a),right=waves(b),lo=Math.min(0,left[0],right[0]),hi=Math.max(0,left[1],right[1]);
   return F.map((v,k)=>g.chi*(hi*v-lo*G[k]+lo*hi*(b.U[k]-a.U[k]))/(hi-lo));
 }
 return F.map((v,k)=>g.chi*(v+G[k]-s*(b.U[k]-a.U[k]))/2);
}
export function geometricSource(P,g,gam,dg,divA,divC){
 if(!dg)return [0,0,0,0];
 const {L,h}=fluid(P,gam),v=g.theta[0].map((_,i)=>P[1]*g.theta[0][i]+P[2]*g.theta[1][i]);
 const u=[L/g.alpha,...v.map((x,i)=>L*(x-g.beta[i]/g.alpha)),0];
 // (p/2) g^ab ∂g_ab = p ∂log(αχ), including suppressed direction.
 const covariant=dg.map(({matrix,logVolume})=>{
   let contraction=0;for(let i=0;i<4;i++)for(let j=0;j<4;j++)contraction+=u[i]*u[j]*matrix[i][j];
   return g.alpha*g.chi*(.5*P[0]*h*contraction+P[3]*logVolume);
 });
 const f=fluid(P,gam),[[a,b],[,d]]=g.theta,s2=f.U[2]/d,s1=(f.U[1]-b*s2)/a;
 const momentum=g.theta.map((row,k)=>dot(row,covariant)+dg.reduce((acc,grad,i)=>{
   const adv=g.alpha*v[i]-g.beta[i],F=[s1,s2].map((s,j)=>g.chi*(adv*s+(i===j?g.alpha*P[3]:0)));
   return acc+dot(grad.dTheta[k],F);
 },0));
 // V·S = D( v·div(αχΘ) − div(χβ) ). Match the coefficient
 // differences to the same faces used by the FV flux (including zero-area faces).
 const velocity=P.slice(1,3);
 return [0,...momentum,dot(velocity,momentum)-P[3]*(dot(velocity,divA)-divC)];
}
export function geometryDerivatives(geom,x,y,steps){
 return steps.map((h,d)=>{
   const p=geom(x+(d?0:h),y+(d?h:0)),m=geom(x-(d?0:h),y-(d?h:0));
   return {
    dTheta:p.theta.map((row,a)=>row.map((v,j)=>(v-m.theta[a][j])/(2*h))),
    matrix:p.metric.map((row,i)=>row.map((v,k)=>(v-m.metric[i][k])/(2*h))),
    logVolume:(Math.log(p.alpha*p.chi)-Math.log(m.alpha*m.chi))/(2*h),
    partialA:p.A[d].map((v,k)=>(p.w*v-m.w*m.A[d][k])/(2*h)),
    partialC:(p.w*p.C[d]-m.w*m.C[d])/(2*h)
   };
 });
}
export function simulation(c,nx=24,ny=nx){
 if(!Number.isInteger(nx)||!Number.isInteger(ny)||Math.min(nx,ny)<2||Math.max(nx,ny)>128)throw RangeError('Grid: 2…128');
 const [[x0,x1],[y0,y1]]=c.domain,dx=(x1-x0)/nx,dy=(y1-y0)/ny;
 const geom=(x,y)=>geometry(c.geometryId,x,y,c.parameters.M??1,c.parameters.a??0);
 const gx=(i,f=.5)=>x0+(i+f)*dx,gy=(j,f=.5)=>y0+(j+f)*dy;
 const cells=[],xf=[],yf=[];let rate=0,U=[],t=0,dt=0,rejections=0,steps=0;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const x=gx(i),y=gy(j),g=geom(x,y);
   const grad=c.geometryId==='plane'?null:geometryDerivatives(geom,x,y,[dx,dy].map(width=>Math.min(width,1)*1e-4));
   cells.push({g,grad});U.push(...fluid(initialState(c,x,y),c.eos).U.map(v=>v*g.chi));
 }
 for(let j=0;j<ny;j++)for(let i=0;i<=nx;i++)xf.push(geom(gx(i,0),gy(j)));
 for(let j=0;j<=ny;j++)for(let i=0;i<nx;i++)yf.push(geom(gx(i),gy(j,0)));
 cells.forEach((cell,k)=>{
   const i=k%nx,j=Math.floor(k/nx),x=j*(nx+1)+i;
   const pairs=[[xf[x],xf[x+1],dx],[yf[k],yf[k+nx],dy]];
   cell.divA=[0,1].map(a=>pairs.reduce((sum,[l,r,h],axis)=>sum+(r.w*r.A[axis][a]-l.w*l.A[axis][a])/h,0));
   cell.divC=pairs.reduce((sum,[l,r,h],axis)=>sum+(r.w*r.C[axis]-l.w*l.C[axis])/h,0);
 });
 rate=Math.max(...xf.map(g=>speed(g,0)))/dx+Math.max(...yf.map(g=>speed(g,1)))/dy;
 const baseMass=U.reduce((s,x,i)=>s+(i%4===0?x:0),0)*dx*dy;
 const primitives=state=>cells.map(({g},i)=>recover(state.slice(4*i,4*i+4).map(v=>v/g.chi),c.eos));
 function rhs(state){
   const P=primitives(state);
   function read(i,j){
     if(c.id==='wave')return P[(j+ny)%ny*nx+(i+nx)%nx];
     if(c.geometryId==='kerr')j=(j+ny)%ny;
     const inside=P[Math.max(0,Math.min(ny-1,j))*nx+Math.max(0,Math.min(nx-1,i))];
     if(c.id==='jet'){
       if(i<0)return [inside[0],-inside[1],inside[2],inside[3]];
       if(j<0)return gx(i)<=c.parameters.radius?c.parameters.beam:c.parameters.ambient;
       if(i>=nx)return c.parameters.ambient;
       return inside;
     }
     if(j<0||j>=ny)return c.parameters.bubble||c.geometryId==='schwarzschild'?[inside[0],inside[1],-inside[2],inside[3]]:inside;
     if(c.parameters.bubble&&i>=nx)return c.parameters.post;
     if(c.id==='michel'&&(i<0||i>=nx))return initialState(c,i<0?x0:x1,gy(j));
     if(i>=nx&&(c.geometryId==='kerr'||(c.id==='m1a'&&Math.cos(gy(j))<0)))return initialState(c,x1,gy(j));
     return inside;
   }
   const Fx=xf.map((g,k)=>{const i=k%(nx+1),j=Math.floor(k/(nx+1));return face(read(i-1,j),read(i,j),g,0,c.eos,c.id==='jet'&&i===nx);});
   const Fy=yf.map((g,k)=>{const i=k%nx,j=Math.floor(k/nx);if(c.geometryId==='schwarzschild'&&(j===0||j===ny))return [0,0,0,0];return face(read(i,j-1),read(i,j),g,1,c.eos);});
   return cells.flatMap(({g,grad,divA,divC},k)=>{const s=geometricSource(P[k],g,c.eos,grad,divA,divC),i=k%nx,j=Math.floor(k/nx),f=j*(nx+1)+i;
     return s.map((x,b)=>x-(Fx[f+1][b]-Fx[f][b])/dx-(Fy[k+nx][b]-Fy[k][b])/dy);});
 }
 function step(until=c.finalTime){
   if(until<=t)return;
   let trial=Math.min(.4/rate,until-t);
   for(let retry=0;retry<15;retry++){try{
     const next=ssprk3(U,trial,rhs,v=>{primitives(v);return v;});U=next;t+=trial;dt=trial;steps++;return;
   }catch(e){rejections++;trial/=2;if(retry===14)throw e;}}
 }
 function snapshot(){
   const P=primitives(U),stats={rhoMin:Infinity,pMin:Infinity,maxV:0,margin:Infinity,entropy:0,mass:0};
   const errors=[0,0,0],norms=[0,0,0];
   P.forEach((p,i)=>{const f=fluid(p,c.eos),w=cells[i].g.chi*dx*dy;
     stats.rhoMin=Math.min(stats.rhoMin,p[0]);stats.pMin=Math.min(stats.pMin,p[3]);stats.maxV=Math.max(stats.maxV,Math.hypot(p[1],p[2]));stats.margin=Math.min(stats.margin,cone(f.U));stats.mass+=w*f.U[0];stats.entropy+=w*f.eta;
     if(c.id==='wave'||c.id==='michel'){const exact=initialState(c,gx(i%nx),gy(Math.floor(i/nx)),t)[0],d=Math.abs(p[0]-exact);
       errors[0]+=w*d;errors[1]+=w*d*d;errors[2]=Math.max(errors[2],d);norms[0]+=w*exact;norms[1]+=w*exact*exact;norms[2]=Math.max(norms[2],exact);}
   });
   return {P,nx,ny,t,dt,steps,rejections,stats:{...stats,massChange:stats.mass-baseMass},errors:norms[0]?[errors[0]/norms[0],Math.sqrt(errors[1]/norms[1]),errors[2]/norms[2]]:null,method:'FV · LLF · SSPRK(3,3)',cfl:.4};
 }
 return {step,snapshot,get time(){return t;}};
}
