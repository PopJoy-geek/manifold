import {registerModel,modelRuntime} from './catalog.js';
import {curvatureAt,contractRiemann} from '../curvature.js';
import {constructObserverFrame} from '../observerFrame.js';
import {solveSpacetimeGeodesic} from '../geodesic.js';
import {unwrap} from '../results.js';
import {evolution,presets,valid} from './friedmann.js';
const histories=new WeakMap();
export function background(parameters){
  if(!histories.has(parameters))histories.set(parameters,evolution(parameters));
  return histories.get(parameters);
}
export function S(K,x){
  if(Math.abs(K*x*x)<1e-8)return x*(1-K*x*x/6);
  const k=Math.sqrt(Math.abs(K));return (K>0?Math.sin(k*x):Math.sinh(k*x))/k;
}
export function C(K,x){const k=Math.sqrt(Math.abs(K));return K>0?Math.cos(k*x):Math.cosh(k*x);}
const diagonal=v=>v.map((x,i)=>v.map((_,j)=>i===j?x:0));
function geometry(q,p){
  const bg=background(p),a=bg.atTime(q[0]);if(!a)throw RangeError('Cosmic time outside evolution table');
  return {a,H:bg.states(a).H,s:S(bg.K,q[1]),c:C(bg.K,q[1]),sin:Math.sin(q[2])};
}
const chart={id:'cosmic-polar',name:{en:'Cosmic time and comoving radius',zh:'宇宙时和共动半径'},
  axes:['t','χ','θ','φ'].map((id,i)=>({id,label:id,unit:i<2?'geometric':'rad',role:i?'space':'time',
    toInternal:x=>x,fromInternal:x=>x,...(i===3?{period:2*Math.PI}:{})})),
  domain:([t,x,theta],p)=>{
    const bg=background(p),[lo,hi]=bg.timeRange;
    if(t<lo||t>hi)return {valid:false,boundaryId:'expansion-table-limit'};
    return {valid:x>1e-7&&theta>1e-7&&theta<Math.PI-1e-7&&(!(bg.K>0)||x<Math.PI/Math.sqrt(bg.K)-1e-7),boundaryId:'polar-chart-limit'};
  },
  metricAt(q,p){const {a,s,sin}=geometry(q,p);return diagonal([-1,a*a,(a*s)**2,(a*s*sin)**2]);},
  inverseMetricAt(q,p){return diagonal(chart.metricAt(q,p).map((row,i)=>1/row[i]));},
  metricDerivativeAt(q,p){const {a,H,s,c,sin}=geometry(q,p),b=a*a;
    return [[0,2*H*b,2*H*b*s*s,2*H*b*(s*sin)**2],[0,0,2*b*s*c,2*b*s*c*sin*sin],
      [0,0,0,b*s*s*Math.sin(2*q[2])],[0,0,0,0]].map(diagonal);},
  futureTimelikeAt:()=>[1,0,0,0]
};
registerModel({id:'flrw',name:{en:'FLRW universe',zh:'FLRW 宇宙'},dimension:4,signature:[-1,1,1,1],
  charts:[chart],defaultChartId:chart.id,transitions:[],experiments:[],initialConditions:()=>[],
  parameters:Object.entries({h0:70,...presets.lcdm}).map(([id,value])=>({id,default:value,unit:id==='h0'?'km/s/Mpc':'1'})),validateParameters:valid});
export const flrwRuntime=p=>unwrap(modelRuntime('flrw',{parameters:p}));
export function tensors(rt,q){
  const e=rt.event(q),metric=unwrap(rt.at(q)),connection=unwrap(rt.connectionAt(q)),result=curvatureAt(rt,e);
  const data=unwrap(result);
  return {...data,g:metric.g,inverse:metric.inverse,gamma:connection.gamma,kretschmann:contractRiemann(data.lowered,metric.inverse),warnings:result.warnings};
}
export function launch(rt,q,kind,speed=.55,angle=0,duration=.3,step=.018){
  const event=rt.event(q),g=unwrap(rt.at(q)).g,vector=components=>({baseEvent:event,components});
  const {frame}=unwrap(constructObserverFrame(rt,event,{U:vector([1,0,0,0]),seeds:[1,2,3].map(i=>vector(g.map((row,j)=>i===j?1/Math.sqrt(row[i]):0)))}));
  const nullRay=kind==='null',gamma=nullRay?1:1/Math.sqrt(1-speed**2),v=nullRay?1:speed;
  const u=frame.U.components.map((x,i)=>gamma*(x+v*(Math.cos(angle)*frame.e1.components[i]+Math.sin(angle)*frame.e3.components[i])));
  let run;
  for(let refinement=0;refinement<=8;refinement++){
    run=solveSpacetimeGeodesic(rt,{event,tangent:vector(u),expectedClass:kind,parameterKind:nullRay?'affine':'proper-time',
    lambdaRange:[0,duration],stepSize:step,tolerances:{norm:1e-6}});
    if(run.value)run.value.diagnostics.refinements=refinement;
    if(run.termination.reason!=='constraint-violation')break;
    step/=2;
  }
  return run;
}
