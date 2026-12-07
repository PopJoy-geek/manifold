// Dimensionless Kruskal coordinates. The angles are kept in the full 4D metric.
import { registerModel, modelRuntime } from './catalog.js';
import { contractRiemann, curvatureAt } from '../curvature.js';
import { atomic, fault, finite, positive, requireValue, unwrap } from '../results.js';

const diag = values => values.map((v,i) => values.map((_,j) => i === j ? v : 0));
const identity = x => x;
const equator = Math.PI / 2;
export const radialEvent = ([T,X]) => [T,X,equator,0];

export function locate(T,X) {
  finite(T,'T'); finite(X,'X');
  const U = T-X, V = T+X, s = finite(-U*V,'Kruskal product');
  if (s <= -1) fault('domain-boundary','Kruskal','At or beyond the curvature singularity.',{boundaryId:'singularity'},'domain-boundary');
  const region = U === 0 || V === 0 ? 'horizon' : U < 0 ? (V > 0 ? 'I' : 'IV') : (V > 0 ? 'II' : 'III');
  const horizon = region === 'horizon' ? (T > 0 ? 'future' : T < 0 ? 'past' : 'bifurcation') : null;
  return {U,V,s,region,horizon};
}

// Solve x = r/(2M). Near r=0 evaluate 1+(x-1)e^x by its integral series,
// avoiding cancellation between two nearly equal unit numbers.
export function radiusRatio(s, maxIterations = 90) {
  finite(s,'Kruskal product');
  requireValue(s > -1,'radius','No positive areal radius.');
  if (s === 0) return 1;
  const logForm = s > 1;
  let lo = s > 0 ? 1 : 0, hi = logForm ? 2+Math.log(s) : s > 0 ? 2 : 1;
  let x = (lo+hi)/2;
  for (let i=0;i<maxIterations;i++) {
    let f, derivative;
    if (logForm) {
      f = x+Math.log(x-1)-Math.log(s);
      derivative = x/(x-1);
    } else {
      derivative = x*Math.exp(x);
      if (x < .25) {
        let term=x*x/2, sum=term;
        for (let n=0;n<18;n++) { term *= x*(n+2)/((n+1)*(n+3)); sum += term; }
        f = sum-(1+s);
      } else f = (x-1)*Math.exp(x)-s;
    }
    if (f === 0 || Math.abs(f/derivative) <= 4*Number.EPSILON*x) return x;
    if (f > 0) hi=x; else lo=x;
    if (hi-lo <= 4*Number.EPSILON*x) return (lo+hi)/2;
    const candidate = x-f/derivative;
    x = candidate > lo && candidate < hi ? candidate : (lo+hi)/2;
  }
  fault('radius-convergence','radius','Bracketed radius inversion exhausted its iteration budget.',{s,lo,hi},'numerical-failure');
}

export function geometry(T,X,m) {
  positive(m,'mass');
  const location = locate(T,X), x = radiusRatio(location.s);
  const r=2*m*x, C=finite(16*m*m*Math.exp(-x)/x,'radial conformal factor');
  const dxds=Math.exp(-x)/x;
  return {...location,r,C,x,dxT:-2*T*dxds,dxX:2*X*dxds};
}

export function toKruskal(t,r,m,region='I') {
  positive(m,'mass'); positive(r,'r'); finite(t,'t');
  const d=(r-2*m)/(2*m);
  requireValue(d !== 0 && (d>0 ? ['I','III'] : ['II','IV']).includes(region),'region','Choose a patch compatible with the radius.');
  const h=(1+d+Math.log(Math.abs(d)))/2;
  const U=(['I','IV'].includes(region)?-1:1)*Math.exp(h-t/(4*m));
  const V=(['III','IV'].includes(region)?-1:1)*Math.exp(h+t/(4*m));
  const T=(V+U)/2, X=(V-U)/2;
  const back=locate(T,X);
  requireValue(back.region===region && Math.abs(back.U/U-1)<1e-8 && Math.abs(back.V/V-1)<1e-8,
    'coordinate precision','T and X cannot resolve both null coordinates.');
  return {T,X,U,V};
}

export function toSchwarzschild(T,X,m) {
  const {U,V,r,region,horizon}=geometry(T,X,m);
  requireValue(!horizon,'Schwarzschild time','Schwarzschild time is undefined on the horizon.');
  return {t:2*m*(Math.log(Math.abs(V))-Math.log(Math.abs(U))),r,region};
}

export function compact(T,X) {
  const p=Math.atan(T-X), q=Math.atan(T+X);
  return [(q+p)/2,(q-p)/2];
}
export function expand(t,x) {
  requireValue(Math.abs(t-x)<equator && Math.abs(t+x)<equator && Math.abs(t)<Math.PI/4,
    'Penrose','Select a finite event inside the diagram.');
  const U=Math.tan(t-x), V=Math.tan(t+x);
  return [(V+U)/2,(V-U)/2];
}

const chart = {
  id:'kruskal', name:{zh:'克鲁斯卡尔坐标',en:'Kruskal–Szekeres coordinates'},
  axes:['T','X','θ','φ'].map((id,i)=>({id,label:id,unit:i<2?'1':'rad',role:i?'space':'time',
    toInternal:identity,fromInternal:identity,...(i===3?{period:2*Math.PI}:{})})),
  domain:([T,X,theta])=>{
    if (!(theta>0 && theta<Math.PI && Math.sin(theta)>1e-6)) return {valid:false,boundaryId:'polar-axis'};
    const s=-(T-X)*(T+X);
    return {valid:Number.isFinite(s) && s > -1,boundaryId:s<=-1?'singularity':'coordinate-overflow'};
  },
  // Preserve the last accepted event at a documented integration safety surface.
  stepDomain:({start,end})=>({valid:[start,end].every(([T,X])=>locate(T,X).s > -.8*Math.exp(.2)),boundaryId:'radial-cutoff'}),
  metricAt:([T,X,theta],{m})=>{
    const {r,C}=geometry(T,X,m);
    return diag([-C,C,r*r,(r*Math.sin(theta))**2]);
  },
  inverseMetricAt(q,p) { return diag(chart.metricAt(q,p).map((row,i)=>1/row[i])); },
  metricDerivativeAt:([T,X,theta],{m})=>{
    const {x,r,C,dxT,dxX}=geometry(T,X,m);
    const angular=Math.sin(theta)**2;
    const derivatives=[dxT,dxX].map(dx=>{
      const dc=-C*(1+1/x)*dx, dr2=4*m*r*dx;
      return diag([-dc,dc,dr2,angular*dr2]);
    });
    return [...derivatives,diag([0,0,0,r*r*Math.sin(2*theta)]),diag([0,0,0,0])];
  },
  futureTimelikeAt:([T,X],{m})=>[1/Math.sqrt(geometry(T,X,m).C),0,0,0]
};
const presets={I:[0,.8],II:[.65,.3],III:[0,-.8],IV:[-.65,.3]};
export const regionEvent = id => radialEvent(presets[id]);
const initialConditions=({m})=>Object.entries(presets).map(([id,pair])=>{
  const q=radialEvent(pair), event={chartId:chart.id,q};
  return {id,event,tangent:{baseEvent:event,components:chart.futureTimelikeAt(q,{m})},
    expectedClass:'timelike',parameterKind:'proper-time',lambda0:0};
});
registerModel({id:'schwarzschild-extension',name:{zh:'史瓦西最大延拓',en:'Maximal Schwarzschild extension'},
  dimension:4,signature:[-1,1,1,1],defaultChartId:chart.id,charts:[chart],transitions:[],
  parameters:[{id:'m',default:1,unit:'geometric'}],validateParameters:({m})=>m>0,
  initialConditions,experiments:Object.keys(presets).map(id=>({id,initialDataId:id,allowedCharts:[chart.id],name:{zh:id,en:id}}))});
export const kruskalRuntime = m => unwrap(modelRuntime('schwarzschild-extension',{parameters:{m}}));

export function inspectEvent(rt,q) {
  return atomic('Kruskal inspector',warnings=>{
    const {m}=rt.parameters;
    const at=unwrap(rt.at(q)), connection=unwrap(rt.connectionAt(q));
    const result=curvatureAt(rt,rt.event(q),{derivativePolicy:{outerStep:1e-5}});
    const curvature=unwrap(result);
    warnings.push(...result.warnings);
    return {...geometry(q[0],q[1],m),...at,gamma:connection.gamma,...curvature,
      K:contractRiemann(curvature.lowered,at.inverse)};
  });
}
