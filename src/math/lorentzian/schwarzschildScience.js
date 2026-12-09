import {S,C} from './spacetimes/flrw.js';
import {schwarzschildRuntime} from './spacetimes/schwarzschild.js';
import {unwrap} from './results.js';
import {SPEED_OF_LIGHT as c} from './units.js';
import {precisionOptions} from './precision.js';
import {solveSpacetimeGeodesic} from './geodesic.js';

const G=6.67430e-11, solarGM=1.3271244e20;
export function massScale(value, unit='metres'){
  const factor={solar:solarGM/c**2,kg:G/c**2,metres:1}[unit];
  const m=value*factor;
  if(!Number.isFinite(m)||m<=0)throw RangeError('Mass must be finite and positive');
  const scale={m,kg:m*(c*c/G),solar:m/(solarGM/c**2),seconds:m/c,horizon:2*m,photon:3*m,isco:6*m};
  if(Object.values(scale).some(x=>!Number.isFinite(x)||x<=0))throw RangeError('Mass exceeds representable scale');
  return scale;
}
export const skyRadii=[20,10,6,3,2.5,2.1,2.01,2,1.99,1.5,1];
// Marginally bound radial infall. Integrate regular dv/dr analytically with x=√(r/2).
export function observerEvent(r,start=20){
  if(!(r>0&&r<=start&&Number.isFinite(start)))throw RangeError('Radius outside observer history');
  const x=Math.sqrt(r/2), x0=Math.sqrt(start/2);
  const dv=4*((x0-x)*((x0*x0+x0*x+x*x)/3-(x0+x)/2+1)-Math.log1p((x0-x)/(1+x)));
  const tau=4/3*(x0-x)*(x0*x0+x0*x+x*x);
  const s=1/x,uv=1/(1+s), f=(r-2)/r;
  return {r,v:dv,tau,t:r>2?dv-r-2*Math.log((r-2)/2):null,u:[uv,-s,0,0],outward:[uv,1,0,0],E:f*uv+s,L:0, norm:-f*uv**2-2*uv*s};
}
export function radialBenchmark(mode='interactive',n=8,startRadius=6,endRadius=3){
  const rt=unwrap(schwarzschildRuntime()).inChart('ingoing-ef'), start=observerEvent(startRadius,startRadius), end=observerEvent(endRadius,startRadius);
  const event=rt.event([0,startRadius,Math.PI/2,0]),stepSize=end.tau/n || 1;
  const opts=precisionOptions(mode);
  const run=solveSpacetimeGeodesic(rt,{event,tangent:{baseEvent:event,components:start.u},expectedClass:'timelike',parameterKind:'proper-time',
    lambdaRange:[0,end.tau],stepSize,tolerances:{norm:1e-5},...opts});
  const {diagnostics,samples,lastAccepted}=run.value;
  const energy=Math.max(...samples.map(({event:{q},u})=>Math.abs((1-2/q[1])*u[0]-u[1]-1)));
  const error=Math.abs(lastAccepted.event.q[1]-end.r);
  return {n,stepSize,result:lastAccepted.event.q[1],reference:end.r,error,relative:error/end.r,energy,diagnostics,
    inverse:unwrap(rt.at(lastAccepted.event.q)).inverseResidual,covered:run.value.coveredRange,reason:run.termination.reason};
}
export function convergence(n=8){
  let prior;
  return [1,2,4,8].map(k=>{const v=radialBenchmark('interactive',n*k);
    v.order=prior&&v.error>32*Number.EPSILON*v.reference?Math.log2(prior/v.error):null;prior=v.error;return v;});
}
// Lengths in m=GM/c², so total mass in these equations is 1.
export function dustBall(R0){
  if(!Number.isFinite(R0)||R0<=2)throw RangeError('R₀/m > 2');
  const chi0=Math.asin(Math.sqrt(2/R0)), A=R0/Math.sin(chi0);
  const crossing=Math.PI-2*chi0, formation=crossing-chi0;
  // Stop before a/a_max = 10^-8; also resolve surface crossing for compact stars.
  const stop=Math.PI-Math.min(.0002,chi0/10);
  if(!Number.isFinite(A)||stop>=Math.PI||crossing>=stop||!Number.isFinite(A**3))
    throw RangeError('Initial radius exceeds the resolved Float64 collapse domain');
  function at(eta,chi=chi0){
    if(!(eta>=0&&eta<=stop&&chi>=0&&chi<=chi0))throw RangeError('Outside dust history');
    const a=A*Math.cos(eta/2)**2,adot=-Math.tan(eta/2),addot=-A/(2*a*a);
    const sin=S(1,chi),cos=C(1,chi),R=a*sin,Rdot=adot*sin;
    const rho=3*A/(8*Math.PI*a**3),mass=A*sin**3/2;
    const ahChi=(Math.PI-eta)/2,ehChi=eta-formation;
    const marginal=eta>=crossing?a*S(1,ahChi):null;
    const horizon=eta>=crossing?2:eta>=formation?a*S(1,Math.min(chi0,Math.max(0,ehChi))):null;
    return {eta,chi,tau:A*(eta+Math.sin(eta))/2,a,adot,addot,R,Rdot,rho,mass,p:0,
      K:15*A**2/a**6,exteriorK:48/(a*S(1,chi0))**6,ehChi,ahChi,horizon,marginal,
      expansion:R>0?2*(adot*sin+cos)/R:null,friedmann:adot**2+1-8*Math.PI*rho*a*a/3};
  }
  function matching(eta){
    const s=at(eta), r=s.R, f=(r-2)/r,E=Math.sqrt(1-2/R0), w=s.Rdot;
    const v=1/(E-w), acc=s.addot*S(1,chi0), vdot=acc*v*v;
    const radialAcceleration=acc+f*v*v/r**2-2*v*w/r**2;
    const vAcceleration=vdot+v*v/r**2;
    const normalR=-w+f*v;
    return {angularMetric:r*r-(R0*Math.cos(eta/2)**2)**2,properTime:-f*v*v+2*v*w+1,
      extrinsicAngular:r*(C(1,chi0)-normalR),extrinsicTime:-w*vAcceleration+v*radialAcceleration,
      mass:s.mass-1,geodesic:acc+1/r**2,energy:E*E-w*w-f};
  }
  return {R0,A,chi0,crossing,formation,stop,at,matching};
}
