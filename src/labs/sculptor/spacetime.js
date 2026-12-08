import {registerSpacetime,createSpacetimeRuntime,solveSpacetimeGeodesic} from '../../math/lorentzian/index.js';
import {unwrap} from '../../math/lorentzian/results.js';
import {unit} from './experiments.js';

export function worldline(surface,q,angle,kind) {
  // The four-dimensional engine works on the direct product with a flat spectator axis.
  // w=0 and dw/dλ=0 is an exact invariant 2+1 slice.
  const matrix=fn=>Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>fn(i,j)));
  const spatial=i=>i===1||i===2;
  const axes=['t','u','v','w'].map((id,i)=>({id,label:id,unit:'geometric',role:i?'space':'time',toInternal:x=>x,fromInternal:x=>x}));
  const chart={id:'static',name:{zh:'静态乘积',en:'Static product'},axes,
    domain:x=>({valid:x.every(Number.isFinite)&&x.slice(1,3).every(v=>Math.abs(v)<=3)}),futureTimelikeAt:()=>[1,0,0,0],
    metricAt:x=>{const g=surface.metric.at(x.slice(1,3)).components;return matrix((i,j)=>spatial(i)&&spatial(j)?g[i-1][j-1]:i===j?(i===0?-1:1):0);},
    metricDerivativeAt:x=>{const dg=surface.derivativeAt(x.slice(1,3));return axes.map((_,k)=>matrix((i,j)=>spatial(k)&&spatial(i)&&spatial(j)?dg[k-1][i-1][j-1]:0));}};
  const models=new Map(),id='sculpted-product';
  unwrap(registerSpacetime(models,{id,name:chart.name,dimension:4,signature:[-1,1,1,1],defaultChartId:'static',parameters:[],charts:[chart],initialConditions:()=>[],transitions:[],experiments:[]}));
  const rt=unwrap(createSpacetimeRuntime(models,id)),event=rt.event([0,...q,0]),v=unit(surface,q,angle);
  const tangent={baseEvent:event,components:[kind==='null'?1:Math.SQRT2,...v,0]};
  const r=solveSpacetimeGeodesic(rt,{event,tangent,lambdaRange:[0,2.3],stepSize:.03,expectedClass:kind,parameterKind:kind==='null'?'affine':'proper-time',tolerances:{model:1e-8}});
  if(!r.value?.samples.length)throw Error(r.error?.message||r.status);
  const samples=r.value.samples.map(s=>{const coordinates=s.event.q.slice(1,3);
    return {coordinates,position:surface.embedding(coordinates),ambientVelocity:surface.tangentVelocity(coordinates,s.u.slice(1,3)),
      t:s.event.q[0],time:s.lambda,signed:s.normSquared,w:s.event.q[3]};});
  return {status:r.status,causal:r.value.samples[0].causal.kind,samples};
}
