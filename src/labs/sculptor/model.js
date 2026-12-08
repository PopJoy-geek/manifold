import { createMetricKernel } from '../../math/metricKernel.js';
import { createChristoffelEngine } from '../../math/christoffelEngine.js';
import { computeRiemannCurvature } from '../../math/curvatureEngine.js';

export const extent = 3, maxControls = 48;
export const presets = ['flat','hill','well','saddle','ridge','multi'];
export const defaultBrush = {radius:.7, intensity:1, mode:'raise'};
const bump = (u,v,A,sigma) => ({u,v,A,sigma});
export function preset(id) {
  if (!presets.includes(id)) throw RangeError('Unknown preset');
  const hills = {hill:[bump(0,0,1.35,.9)],well:[bump(0,0,-1.35,.9)],
    multi:[bump(-1,-.35,1.2,.7),bump(1,.5,.95,.55),bump(.2,-1,-.75,.65)]};
  return {version:1,domain:[-extent,extent,-extent,extent],base:['saddle','ridge'].includes(id)?id:'flat',
    points:hills[id]??[],brush:{...defaultBrush}};
}
const bounded = (x,lo,hi) => Number.isFinite(x)&&x>=lo&&x<=hi;
export function validateShape(raw) {
  if(raw?.version!==1 || !Array.isArray(raw.domain) || JSON.stringify(raw.domain)!==JSON.stringify([-3,3,-3,3])
    || !['flat','ridge','saddle'].includes(raw.base) || !Array.isArray(raw.points) || raw.points.length>maxControls)
    throw RangeError('曲面格式无效 / Invalid surface schema or domain');
  const points=Array.from(raw.points,p=>{
    if(!p||!bounded(p.u,-3,3)||!bounded(p.v,-3,3)||!bounded(p.A,-3,3)||!bounded(p.sigma,.25,1.6))
      throw RangeError('控制点超出范围 / Invalid deformation control');
    return bump(p.u,p.v,p.A,p.sigma);
  });
  const b=raw.brush;
  if(!b||!bounded(b.radius,.25,1.6)||!bounded(b.intensity,.1,2)||!['raise','lower','smooth'].includes(b.mode))
    throw RangeError('画笔参数无效 / Invalid brush');
  return {...preset('flat'),base:raw.base,points,brush:{radius:b.radius,intensity:b.intensity,mode:b.mode}};
}
// Each jet contains f, fu, fv, fuu, fuv, fvv in this order.
export function gaussian(u,v,c,out) {
  const x=u-c.u,y=v-c.v,k=1/(c.sigma*c.sigma),a=c.A*Math.exp(-(x*x+y*y)*k/2);
  out[0]+=a;out[1]-=a*k*x;out[2]-=a*k*y;out[3]+=a*k*(k*x*x-1);out[4]+=a*k*k*x*y;out[5]+=a*k*(k*y*y-1);
}
export function jet(s,u,v,out=new Float64Array(6)) {
  out.fill(0);
  if(s.base==='saddle'){out[0]=.19*(u*u-v*v);out[1]=.38*u;out[2]=-.38*v;out[3]=.38;out[5]=-.38;}
  if(s.base==='ridge'){const a=1.25*Math.exp(-u*u/2);out[0]=a;out[1]=-u*a;out[3]=(u*u-1)*a;}
  for(const p of s.points)gaussian(u,v,p,out);
  return out;
}
export function shapeFields(j) {
  const [,a,b,c,d,e]=j,det=1+a*a+b*b,root=Math.sqrt(det);
  const K=(c*e-d*d)/(det*det),H=((1+b*b)*c-2*a*b*d+(1+a*a)*e)/(2*root*det);
  const gap=Math.sqrt(Math.max(0,H*H-K));
  return {K,H,det,principal:[H+gap,H-gap],normal:[-a/root,-b/root,1/root],second:[[c/root,d/root],[d/root,e/root]]};
}
export function surfaceRuntime(shape) {
  let last,atU,atV;
  const at=([u,v])=>{if(!last||u!==atU||v!==atV){last=jet(shape,u,v);atU=u;atV=v;}return last;};
  const metric=createMetricKernel(q=>{const [,a,b]=at(q);return [[1+a*a,a*b],[a*b,1+b*b]];},{dimension:2});
  function derivativeAt(q){
    const [,a,b,c,d,e]=at(q);return [[ [2*a*c,c*b+a*d],[c*b+a*d,2*b*d] ],[ [2*a*d,d*b+a*e],[d*b+a*e,2*b*e] ]];
  }
  const christoffel=createChristoffelEngine(metric,{derivativeAt});
  const embedding=q=>[...q,at(q)[0]],tangentVelocity=(q,[x,y])=>[x,y,at(q)[1]*x+at(q)[2]*y];
  function validateCoordinates(q){if(q.length!==2||!q.every(x=>bounded(x,-extent,extent)))throw RangeError('曲面边界 / Patch boundary');return q;}
  function inspect(q){
    const j=at(q),fields=shapeFields(j),g=metric.at(q),curv=computeRiemannCurvature({metric,christoffel,coordinates:q});
    const ricci=[0,1].map(i=>[0,1].map(k=>curv.riemann[0][i][0][k]+curv.riemann[1][i][1][k]));
    const scalar=g.inverse.reduce((sum,row,i)=>sum+row.reduce((v,x,k)=>v+x*ricci[i][k],0),0);
    return {...fields,...curv,ricci,scalar,g:g.components,inverse:g.inverse,gamma:christoffel.at(q),position:embedding(q),basis:[[1,0,j[1]],[0,1,j[2]]]};
  }
  return {definition:{dimension:2},metric,christoffel,embedding,tangentVelocity,validateCoordinates,derivativeAt,inspect};
}
export function sculpt(base,q,amount,brush,index=-1) {
  const previous=base.points[index];
  if(!previous&&base.points.length>=maxControls)throw RangeError('已到 48 个控制点 / 48-control limit');
  let a=amount*brush.intensity;
  if(brush.mode==='smooth'){
    const r=brush.radius,h=jet(base,...q)[0];
    const mean=[[r,0],[-r,0],[0,r],[0,-r]].reduce((sum,[x,y])=>sum+jet(base,q[0]+x,q[1]+y)[0]/4,0);
    a=(mean-h)*Math.min(1,Math.abs(a));
  }
  if(Math.abs(a)<1e-8)return base;
  if(previous){
    const points=base.points.slice();points[index]={...previous,A:Math.max(-3,Math.min(3,previous.A+a))};
    return {...base,points};
  }
  a=Math.max(-3,Math.min(3,a));
  return {...base,brush:{...brush},points:Math.abs(a)<1e-8?base.points:[...base.points,bump(...q,a,brush.radius)]};
}
