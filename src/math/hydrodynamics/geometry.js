import {dot,fluid} from './fluid.js';
import {inverseMatrix} from '../matrix.js';
export function fromADM(alpha,beta,gamma){
 const lower=gamma.map(row=>dot(row,beta));
 return [[-(alpha**2)+dot(beta,lower),...lower],...gamma.map((row,i)=>[lower[i],...row])];
}
export function toADM(g){
 const gamma=g.slice(1).map(r=>r.slice(1)),cov=g[0].slice(1),beta=inverseMatrix(gamma).map(row=>dot(row,cov));
 const alpha=Math.sqrt(dot(beta,cov)-g[0][0]);if(!(alpha>0))throw RangeError('Invalid ADM slicing');return {alpha,beta,gamma};
}
export function geometry(id,r,y,m=1,a=0){
 if(!['plane','cylinder','schwarzschild','kerr'].includes(id)||![r,y,m,a].every(Number.isFinite))throw RangeError('无效几何输入 / Invalid geometry');
 if(id==='schwarzschild'&&(y<0||y>Math.PI))throw RangeError('0 ≤ θ ≤ π');
 let g11=1,g12=0,g22=1,w=1,alpha=1,beta=[0,0];
 if(id==='cylinder'){if(r<0)throw RangeError('r ≥ 0');w=r;}
 if(id==='schwarzschild'||id==='kerr'){
   if(!(m>0&&r>0&&Math.abs(a)<=m))throw RangeError('Invalid black-hole geometry');
   g11=1+2*m/r;alpha=1/Math.sqrt(g11);beta=[2*m/(r+2*m),0];
   if(id==='kerr'){g12=-a*g11;g22=r*r+a*a*g11;w=r;}
   else{g22=r*r;w=y===Math.PI?0:r*Math.sin(y);}
 }
 const gamma=[[g11,g12],[g12,g22]],j=Math.sqrt(g11*g22-g12*g12);
 const theta=[[Math.sqrt(g22)/j,-g12/(j*Math.sqrt(g22))],[0,1/Math.sqrt(g22)]];
 // Θ is the upper factor with ΘᵀΘ=γ⁻¹ (paper's positive cross term).
 const chi=w*j,A=beta.map((_,i)=>theta.map(row=>j*alpha*row[i])),C=beta.map(x=>j*x);
 const metric=fromADM(alpha,[...beta,0],[[g11,g12,0],[g12,g22,0],[0,0,w*w]]);
 return {id,alpha,beta,gamma,theta,j,w,chi,A,C,metric};
}
export function stressEnergy(P,g,geom){
 const f=fluid(P,g),{alpha,beta,theta,metric}=geom;
 const coord=[0,1].map(i=>theta[0][i]*P[1]+theta[1][i]*P[2]);
 if(!geom.w)throw RangeError('轴上需使用正则迹 / Axis requires a regular trace');
 const u=[f.L/alpha,...coord.map((x,i)=>f.L*(x-beta[i]/alpha)),0],inv=inverseMatrix(metric);
 const T=u.map((x,i)=>u.map((y,k)=>P[0]*f.h*x*y+P[3]*inv[i][k]));
 return {u,T};
}
export function mappedPoint(r,phi,a,m,bl){
 if(!bl)return [r*Math.cos(phi)-a*Math.sin(phi),r*Math.sin(phi)+a*Math.cos(phi)];
 const root=Math.sqrt(m*m-a*a),outer=m+root;
 if(!(r>outer))return null;
 const angle=root===0?phi+a/(r-m):phi-a/(2*root)*Math.log1p(-2*root/(r-m+root));
 return [r*Math.cos(angle),r*Math.sin(angle)];
}
