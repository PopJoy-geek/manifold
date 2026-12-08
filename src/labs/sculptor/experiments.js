import {solveGenericGeodesic} from '../../math/geodesicEngine.js';
import {solveParallelTransport} from '../../math/parallelTransport.js';
import {metricSignedAngle} from '../../math/genericHolonomy.js';
import {innerProduct} from '../../math/tensor.js';

export function unit(rt,q,angle){
  const v=[Math.cos(angle),Math.sin(angle)],norm=Math.sqrt(innerProduct(rt.metric.at(q).components,v,v));return v.map(x=>x/norm);
}
export function geodesic(rt,q,angle,duration=2.3,stepSize=.025){
  return solveGenericGeodesic({manifold:rt,initialCoordinates:q,initialVelocity:unit(rt,q,angle),duration,stepSize});
}
export function neighboring(rt,q,angle,offset,delta,duration=2.3,step=.025){
  const g=rt.metric.at(q).components,t=unit(rt,q,angle),cov=g.map(row=>row[0]*t[0]+row[1]*t[1]);
  const n=[-cov[1],cov[0]],length=Math.sqrt(innerProduct(g,n,n));
  const q2=q.map((x,i)=>x+offset*n[i]/length);rt.validateCoordinates(q2);
  return [geodesic(rt,q,angle,duration,step),geodesic(rt,q2,angle+delta,duration,step)];
}
export function separation(rt,a,b){
  const delta=a.coordinates.map((x,i)=>b.coordinates[i]-x),g=rt.metric.at(a.coordinates).components;
  return {delta,length:Math.sqrt(innerProduct(g,delta,delta))};
}
export function transport(rt,q,angle,path='circle',radius=.65){
  // All paths start at P. Choose the side of the circle toward the interior.
  const sx=q[0]>0?-1:1,sy=q[1]>0?-1:1,span=path==='arc'?Math.PI:2*Math.PI;
  const ry=path==='ellipse'?.5*radius:radius;
  const curve=t=>({coordinates:[q[0]+sx*radius*(1-Math.cos(t)),q[1]+sy*ry*Math.sin(t)],
    velocity:[sx*radius*Math.sin(t),sy*ry*Math.cos(t)]});
  for(let i=0;i<=64;i++)rt.validateCoordinates(curve(span*i/64).coordinates);
  const result=solveParallelTransport({christoffel:rt.christoffel,curve,initialVector:unit(rt,q,angle),duration:span,stepSize:span/150});
  const samples=result.samples.map(v=>({...v,position:rt.embedding(v.coordinates),ambientVelocity:rt.tangentVelocity(v.coordinates,v.vector)}));
  const angleClosed=result.status==='completed'&&path!=='arc'?metricSignedAngle(samples[0].vector,samples.at(-1).vector,rt.metric.at(q).components):null;
  return {...result,samples,angleClosed};
}
