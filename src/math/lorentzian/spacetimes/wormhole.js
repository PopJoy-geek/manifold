// Morris–Thorne shape b=a²/r, in the signed proper radial coordinate ell.
import {registerModel,modelRuntime} from './catalog.js';
import {unwrap,requireValue} from '../results.js';
import {curvatureAt,contractRiemann} from '../curvature.js';
import {constructObserverFrame} from '../observerFrame.js';
import {solveSpacetimeGeodesic} from '../geodesic.js';
import {kruskalRuntime,regionEvent} from './kruskal.js';
import {launch,trace} from './kruskalExperiments.js';

const diag=v=>v.map((x,i)=>v.map((_,j)=>i===j?x:0));
const id=x=>x;
export function shape(l,{a,alpha}){
  const r=Math.hypot(l,a),phi=alpha*(a/r)**2;
  return {r,phi,b:a*a/r,lapse:Math.exp(phi),dPhi:-2*phi*l/(r*r)};
}
const chart={
  id:'proper-radial',name:{en:'Proper radial coordinates',zh:'固有径向坐标'},
  axes:['t','ℓ','θ','φ'].map((idName,i)=>({id:idName,label:idName,unit:i<2?'geometric':'rad',role:i?'space':'time',
    toInternal:id,fromInternal:id,...(i===3?{period:2*Math.PI}:{})})),
  domain:([,l,theta])=>({valid:Number.isFinite(l)&&theta>0&&theta<Math.PI&&Math.sin(theta)>1e-7,boundaryId:'angular-chart-axis'}),
  metricAt:([,l,theta],p)=>{const {r,lapse}=shape(l,p);return diag([-lapse*lapse,1,r*r,(r*Math.sin(theta))**2]);},
  inverseMetricAt(q,p){return diag(chart.metricAt(q,p).map((row,i)=>1/row[i]));},
  metricDerivativeAt:([,l,theta],p)=>{
    const {r,lapse,dPhi}=shape(l,p);
    return [[0,0,0,0],[-2*lapse*lapse*dPhi,0,2*l,2*l*Math.sin(theta)**2],
      [0,0,0,r*r*Math.sin(2*theta)],[0,0,0,0]].map(diag);
  },
  futureTimelikeAt:([,l],p)=>[1/shape(l,p).lapse,0,0,0]
};
registerModel({id:'morris-thorne',name:{en:'Morris–Thorne wormhole',zh:'莫里斯–索恩虫洞'},dimension:4,
  signature:[-1,1,1,1],charts:[chart],defaultChartId:chart.id,transitions:[],experiments:[],initialConditions:()=>[],
  parameters:[{id:'a',default:1,unit:'geometric'},{id:'alpha',default:0,unit:'1'}],
  validateParameters:({a,alpha})=>a>0 && Math.abs(alpha)<=.35});
export const wormholeRuntime=(a=1,alpha=0)=>unwrap(modelRuntime('morris-thorne',{parameters:{a,alpha}}));

export function embedding(model,h,az,a){
  // For Flamm use z=2a h, r=a(1+h²), a=2M. Both meshes share a regular throat ring.
  const r=model==='er'?a*(1+h*h):a*Math.hypot(1,h);
  return [r*Math.cos(az),r*Math.sin(az),model==='er'?2*a*h:a*Math.asinh(h)];
}

export function fieldData(rt,q){
  const event=rt.event(q),metric=unwrap(rt.at(q)),connection=unwrap(rt.connectionAt(q));
  const result=curvatureAt(rt,event,{derivativePolicy:{outerStep:2e-5}});
  const c=unwrap(result),K=contractRiemann(c.lowered,metric.inverse);
  // Static orthonormal frame of the diagonal metric. Full tensor comes from Riemann.
  const [rho,pr,pt]=[0,1,2].map(i=>c.einstein[i][i]/(8*Math.PI*Math.abs(metric.g[i][i])));
  const nec=rho+pr,tangential=rho+pt,eps=2e-8*Math.max(Math.abs(rho),Math.abs(pr),Math.abs(pt));
  const NEC=Math.min(nec,tangential)>=-eps;
  return {g:metric.g,inverse:metric.inverse,det:metric.determinant,gamma:connection.gamma,ricci:c.ricci,
    einstein:c.einstein,R:c.scalar,K,rho,pr,pt,tension:-pr,nec,NEC,WEC:NEC&&rho>=-eps,
    SEC:NEC&&rho+pr+2*pt>=-eps,DEC:rho+eps>=Math.max(Math.abs(pr),Math.abs(pt)),warnings:result.warnings};
}

export function constants(q,u,p){
  const {r,lapse}=shape(q[1],p);
  return {E:lapse*lapse*u[0],L:r*r*Math.hypot(u[2],Math.sin(q[2])*u[3]),Lz:r*r*Math.sin(q[2])**2*u[3]};
}
export function initialVelocity(q,p,{kind,speed,L,direction=-1}){
  const {lapse,r}=shape(q[1],p),nullRay=kind==='null';
  requireValue(speed>0&&speed<1 && [-1,1].includes(direction),'launch','Invalid speed or direction.');
  const gamma=nullRay?1/lapse:1/Math.sqrt(1-speed*speed);
  // For null rays E=1, so L is the signed impact parameter. Initial transverse
  // velocity is along the local azimuth; non-equatorial launches rotate in 4D.
  const radial=gamma*gamma-(nullRay?0:1)-(L/r)**2;
  requireValue(radial>=-1e-12,'angular momentum','Angular momentum exceeds local launch energy.');
  return [gamma/lapse,direction*Math.sqrt(Math.max(0,radial)),0,L/(r*r*Math.sin(q[2]))];
}
export function integrate(rt,q,u,kind,duration,step=rt.parameters.a*.035){
  const event=rt.event(q);
  let result;
  for(let refinement=0;refinement<=5;refinement++){
    result=solveSpacetimeGeodesic(rt,{event,tangent:{baseEvent:event,components:u},expectedClass:kind,
    parameterKind:kind==='null'?'affine':'proper-time',lambdaRange:[0,duration],stepSize:step,
    tolerances:{norm:1e-6},errorPolicy:{recordEvery:25}});
    if(result.value)result.value.diagnostics.refinements=refinement;
    if(result.termination.reason!=='constraint-violation')break;
    step/=2;
  }
  return result;
}
export function bridgeAttempt(a,side,kind){
  const rt=kruskalRuntime(a/2),q=regionEvent(side<0?'III':'I');
  return trace(rt,q,launch(rt,q,kind,.75,side<0?1:-1),kind,{duration:4*a,step:.003*a});
}

export function cameraFrame(rt,q,u){
  const event=rt.event(q), scales=[shape(q[1],rt.parameters).lapse,1,shape(q[1],rt.parameters).r,shape(q[1],rt.parameters).r*Math.sin(q[2])];
  const vector=components=>({baseEvent:event,components});
  // Normalize only the tiny accumulated numerical drift before constructing the tetrad.
  const norm=Math.hypot(...u.slice(1).map((x,i)=>x*scales[i+1]));
  const timeComponent=Math.hypot(1,norm)/scales[0];
  requireValue(Math.abs(u[0]-timeComponent)<1e-5*Math.max(1,timeComponent),'camera','Camera requires a future unit timelike velocity.');
  const U=vector([timeComponent,...u.slice(1)]);
  const seeds=[1,2,3].map(i=>vector([0,1,2,3].map(j=>i===j?1/scales[i]:0)));
  const {frame,diagnostics}=unwrap(constructObserverFrame(rt,event,{U,seeds}));
  return {basis:[frame.U,frame.e1,frame.e2,frame.e3].map(v=>v.components.map((x,i)=>x*scales[i])),diagnostics};
}
