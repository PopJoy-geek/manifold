import {initial,models} from '../labs/tensorCalculator/models.js';
import {displayedState} from '../labs/spacetime/referenceFrame.js';
import {motionObjects,motionSample} from '../labs/appearance/motion.js';
import {blackHoleMass} from '../labs/schwarzschild/massState.js';
import {observerEvent,dustBall} from '../math/lorentzian/schwarzschildScience.js';
import {radialEvent} from '../math/lorentzian/spacetimes/kruskal.js';
import {jets,linearized} from '../math/lorentzian/spacetimes/wave.js';

function config(id,q,params={},extra={}){
  if(!q||!Array.from(q).every(Number.isFinite))return null;
  return {...initial(id),id,q:Array.from(q),params:{...models[id]?.params,...params},...extra};
}
function path(s){
  const event=s.selectedEvent?.sample?.event;
  return event&&config(event.chartId,event.q,s.runtime.parameters,{scale:s.runtime.lengthUnitMeters});
}
const kruskal=(m,p)=>p&&config('schwarzschild-extension',radialEvent(p),{m});
export const geometryCapabilities={
 geometry(s,v){
   if(!s.point)return null;
   if(s.manifoldId!=='sphere')return config(s.manifoldId,s.point.coordinates,s.geometry.parameters);
   const params={radius:s.geometry.radius};
   return s.coordinates.chart==='stereographic'?config('stereo',v.comparison?.uv,params):config('sphere',[s.point.theta,s.point.phi],params);
 },
 sculptor:(s,v)=>config('sculpted',v.exp?.runs[0].samples[v.i]?.coordinates??s.q,{}, {axes:['u','v'],shape:s.work.shape,line:'du^2+dv^2+df^2'}),
 spacetime:(s,v)=>config(s.chartId,v.clock.moving[s.chartId],{beta:s.beta},{scale:s.runtime.lengthUnitMeters}),
 navigator:s=>path(displayedState(s)),schwarzschild:path,
 whitehole:(s,v)=>kruskal(s.m,v.point),
 wormhole(s,v){const p=v.probe??v.sample?.q;return s.model==='er'?kruskal(s.a/2,p):config('ellis',p,{a:s.a,alpha:s.alpha});},
 kerr:(s,v)=>config('kerr',v.probe??v.sample?.slice(0,4)??[0,s.radius*s.m,s.latitude*Math.PI/180,0],{m:s.m,chi:s.chi}),
 appearance(s,v){
   const obj=motionObjects(s.motion).find(o=>o.id===s.motion.selected),e=obj&&motionSample(obj,s.motion.time,s.motion.timeAxis)?.event;
   return config(e?.chartId??'static',e?.q??[0,v.observerRadius,s.inclination*Math.PI/180,0],{m:1},{scale:blackHoleMass.metres});
 },
 schwarzschildScience(s){
   if(s.tab==='dust'){
     const b=dustBall(s.R0),a='(A*cos(eta/2)^2)^2';
     return config('custom',[s.eta,b.chi0,Math.PI/2,0],{A:b.A},{axes:['eta','chi','theta','phi'],sampleBounds:{0:[0,b.stop],1:[0,b.chi0],2:[0,Math.PI]},line:'a^2(-d\\eta^2+d\\chi^2+\\sin^2\\chi\\,d\\Omega^2)',
       expressions:['-'+a,a,a+'*sin(chi)^2',a+'*sin(chi)^2*sin(theta)^2'].map((v,i)=>Array.from({length:4},(_,j)=>i===j?v:'0'))});
   }
   return config('ingoing-ef',[observerEvent(s.r,s.start).v,s.r,Math.PI/2,0],{m:1},{scale:blackHoleMass.metres});
 },
 cosmology:(s,v)=>config('flrw',v.q,s.p),
 waves(s,v){
   if(!v.event.wave)return null;
   const jet=jets(v.event.wave,v.model.b),g=linearized(jet);
   return {linear:true,t:v.event.t,h:jet.h,dg:jet.dh,gamma:g.gamma,ricci:g.ricci,riemann:g.R,tidal:g.R.slice(1).map(r=>r[0].slice(1).map(row=>row[0])),einstein:g.einstein,scalar:g.scalar};
 },
 hydrodynamics:(s,v)=>fluidGeometry(v)
};
export function fluidGeometry({id,x,y,time,m=1,a=0}){
 if(id==='plane')return config('cartesian',[time,x,y,0]);
 if(id==='cylinder')return config('custom',[time,x,y,0],{}, {axes:['t','r','z','phi'],line:'-dt^2+dr^2+dz^2+r^2d\\phi^2',expressions:[['-1','0','0','0'],['0','1','0','0'],['0','0','1','0'],['0','0','0','r^2']]});
 if(id==='schwarzschild')return config('ks',[time,x,y,0],{m});
 if(id==='kerr')return config('kerrKS',[time,x,Math.PI/2,y],{m,chi:a/m});
 return null;
}
export function tensorCapabilities(c){
 const exact=Boolean(c&&!c.linear),linear=Boolean(c?.linear),dimensions=c?.q?.length??(linear?4:0);
 return {dimensions,metric:exact||linear,inverse:exact,metricDerivatives:exact||linear,christoffel:exact||linear,
   christoffelDerivatives:exact,riemann:exact||linear,ricci:exact||linear,scalar:exact||linear,einstein:exact||linear,
   invariants:exact,effectiveSource:exact&&dimensions===4,gaussian:exact&&dimensions===2,spatialField:exact};
}
export function availableQuantities(c){
 const available=tensorCapabilities(c);if(!available.spatialField)return [];
 return ['scalar',...(available.gaussian?['gaussian']:[]),'kretschmann','riemann','ricci','einstein',...(available.effectiveSource?['energy']:[])];
}
