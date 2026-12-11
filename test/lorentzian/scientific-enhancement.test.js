import test from 'node:test';
import assert from 'node:assert/strict';
import {massScale,convergence,radialBenchmark,dustBall,observerEvent,skyRadii} from '../../src/math/lorentzian/schwarzschildScience.js';
import {traceSkyRay,skyImage} from '../../src/math/lorentzian/infallOptics.js';
import {calculationTrace,traceRanks} from '../../src/math/lorentzian/schwarzschildTrace.js';
import {unwrap} from '../../src/math/lorentzian/results.js';
import {schwarzschildRuntime,schwarzschildCurvature} from '../../src/math/lorentzian/spacetimes/schwarzschild.js';
import {solveSpacetimeGeodesic} from '../../src/math/lorentzian/geodesic.js';
import {precisionOptions} from '../../src/math/lorentzian/precision.js';
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,JSON.stringify({a,b,tol}));
const rt=unwrap(schwarzschildRuntime()),ef=rt.inChart('ingoing-ef');
test('step refinement and scaled adaptive local control on a nonlinear connection',()=>{
  const rows=convergence();for(const row of rows.slice(1))assert.ok(row.order>3.9&&row.order<4.1);
  const high=radialBenchmark('high'), verification=radialBenchmark('verification');
  for(const v of [high,verification]){assert.equal(v.reason,'completed');assert.ok(v.diagnostics.rejectedSteps>0);assert.ok(v.diagnostics.maxNormalizedError<=1);assert.ok(v.energy<1e-8);}
  assert.ok(high.error<rows[0].error/500);assert.ok(verification.error<high.error/50);
});
test('SI and nominal solar mass scale over 18 orders of magnitude',()=>{
  for(const n of [1e-9,1,1e9]){
    const s=massScale(n,'solar');near(s.m/n,1476.6250380501249,1e-10);
    near(massScale(s.kg,'kg').solar/n,1,1e-15);near(s.seconds*299792458/s.m,1,2e-16);
    const k=m=>48*m*m/(6*m)**6;near(k(s.m)/k(2*s.m),16,1e-13);
  }
  for(const x of [0,-1,NaN,Infinity])assert.throws(()=>massScale(x));
});
test('closed dust Friedmann equation, null expansion, junction and independent EF boundary geodesic',()=>{
  for(const R of [2.1,4,8,40]){
    const b=dustBall(R);near(b.at(0).R,R,2e-14);near(b.at(0).Rdot,0,0);
    for(const eta of [.1,b.crossing,b.crossing+.3*(b.stop-b.crossing)]){
      const s=b.at(eta);near(s.friedmann,0,2e-13);near(s.rho*s.a**3,3*b.A/(8*Math.PI),1e-13);
      for(const residual of Object.values(b.matching(eta)))near(residual,0,5e-12);
      if(eta>=b.crossing){const v=b.at(eta,Math.min(b.chi0,s.ahChi));near(v.R,2*v.mass,2e-13);near(v.expansion,0,1e-11);}
    }
    const mid=(b.crossing+Math.max(0,b.formation))/2,eh=b.at(mid);
    near((b.at(mid+.0001).ehChi-eh.ehChi)/.0001,1,1e-11);near(b.at(b.crossing).horizon,2,1e-14);
    const endpoint=b.at(b.crossing), event=ef.event([0,R,Math.PI/2,0]);
    const run=solveSpacetimeGeodesic(ef,{...precisionOptions('verification'),event,tangent:{baseEvent:event,components:[1/Math.sqrt(1-2/R),0,0,0]},lambdaRange:[0,endpoint.tau],stepSize:endpoint.tau/70,expectedClass:'timelike',parameterKind:'proper-time'});
    assert.equal(run.status,'completed');near(run.value.lastAccepted.event.q[1],endpoint.R,2e-8);near(run.value.lastAccepted.u[1],endpoint.Rdot,3e-9);
    assert.throws(()=>b.at(Math.PI));assert.ok(b.at(b.stop).a>0);
  }
  assert.ok(dustBall(2.1).formation<0);assert.throws(()=>dustBall(2));
});
test('regular EF frame and independently integrated events on both sides of the horizon',()=>{
  const dot=(a,b,f)=>-f*a[0]*b[0]+a[0]*b[1]+a[1]*b[0];
  for(const r of skyRadii){
    const e=observerEvent(r),f=1-2/r;near(dot(e.u,e.u,f),-1,1e-14);near(dot(e.outward,e.outward,f),1,1e-14);near(dot(e.outward,e.u,f),0,1e-14);
    const run=radialBenchmark('verification',75,20,r);assert.equal(run.reason,'completed');near(run.result,r,1e-9);
    const curv=unwrap(schwarzschildCurvature(ef,ef.event([0,r,Math.PI/2,0])));near(curv.K/curv.reference,1,3e-8);
    assert.equal(Number.isFinite(e.t),r>2);near(dot([1,f/2],[1,f/2],f),0,0);
  }
  const h=observerEvent(2);near(h.tau,40.8303688022450577599852472591,1e-13);near(h.v,28.5478184095368837867786279350,1e-13);
  for(const r of [1.999999,2.000001]){const v=observerEvent(r);near(v.v,h.v,6e-7);near(v.u[0],.5,1e-7);}
});
test('on-demand index expansions and chart domain',()=>{
  for(const runtime of [rt,ef])for(const r of [3,7]){
    const q=[0,r,1.1,0];for(const [kind,rank] of Object.entries(traceRanks)){
      const ind=({christoffel:[1,0,0],riemann:[1,0,1,0],metric:[1,1],inverse:[0,1],derivative:[1,0,0]})[kind]??Array(rank).fill(0);
      const tr=calculationTrace(runtime,q,kind,ind);if(tr.engine!==null)near(tr.value,tr.engine,1e-12);
      if(tr.reference!==null)near(tr.value,tr.reference,2e-8);
      if(kind==='christoffel'){assert.equal(tr.terms.length,4);near(tr.value,(1-2/r)/r**2,1e-15);}
    }
  }
  assert.throws(()=>calculationTrace(rt,[0,2,1,0],'christoffel',[1,0,0]));
});
test('independent quadrature of the affine null radial potential vs sky ray in azimuth',()=>{
  for(const r of [20,3,2,1.99,1])for(const mu of [.2,.65,.99]){
    const L=r*Math.sqrt(1-mu*mu),E=1+mu*Math.sqrt(2/r);
    const integrand=x=>L/(x*x*Math.sqrt(E*E-(1-2/x)*L*L/(x*x)));
    const n=4096,h=(60-r)/n;let sum=integrand(r)+integrand(60);
    for(let j=1;j<n;j++)sum+=(j%2?4:2)*integrand(r+j*h);
    const ray=traceSkyRay(r,mu);assert.equal(ray.status,'source');near(ray.angle,sum*h/3,5e-8);
    near(ray.shift,Math.sqrt(1-2/60)/E,2e-15);
    const e=observerEvent(r),kv=-e.u[0]+mu*e.outward[0],kr=-e.u[1]+mu;
    near(-(1-2/r)*kv*kv+2*kv*kr+L*L/r**2,0,1e-14);
  }
  assert.equal(traceSkyRay(2,-1).status,'no-source');
  assert.equal(traceSkyRay(3,-Math.sqrt(2/3)).reason,'critical-orbit');
  assert.equal(traceSkyRay(3,.1,{maxAngle:.0001}).status,'unresolved');
  for(const r of [2.001,2,1.999]){const im=skyImage(r,128,32);assert.ok(im.counts.source>80&&im.counts['no-source']>15);}
});

test('centred curvature extrapolation improves independently known vacuum invariants at the horizon',async()=>{
  const {curvatureAt,contractRiemann}=await import('../../src/math/lorentzian/curvature.js');
  for(const r of [1,1.99,2,2.01,6]){
    const e=ef.event([0,r,Math.PI/2,0]), metric=unwrap(ef.at(e.q)),reference=48/r**6;
    const values=[false,true].map(extrapolate=>{
      const c=unwrap(curvatureAt(ef,e,{derivativePolicy:{outerStep:5e-5,extrapolate}}));
      assert.equal(c.diagnostics.extrapolated,extrapolate);
      return [Math.abs(contractRiemann(c.lowered,metric.inverse)/reference-1),Math.max(...c.ricci.flat().map(Math.abs))];
    });
    for(const i of [0,1])assert.ok(values[1][i]<values[0][i]/50);
  }
  assert.throws(()=>dustBall(1e300),/Float64/);
});
test('initially inward, scattered ray hits the emitting shell on the same angular branch as a full EF geodesic',()=>{
  const r=10, mu=-.75;
  const e=observerEvent(r),L=r*Math.sqrt(1-mu*mu);
  // Future-directed photon at reception; integrate backward in the affine parameter.
  const event=ef.event([0,r,Math.PI/2,0]);
  const u=[e.u[0]*(1-mu),e.u[1]-mu,0,-L/r**2];
  const run=solveSpacetimeGeodesic(ef,{...precisionOptions('verification'),event,tangent:{baseEvent:event,components:u},
    lambdaRange:[0,-110],stepSize:.1,expectedClass:'null'});
  assert.equal(run.status,'completed');
  const points=run.value.samples.map(x=>x.event.q);
  assert.ok(Math.min(...points.map(q=>q[1]))<r-.1);
  const i=points.findIndex(q=>q[1]>=60);assert.ok(i>0);
  const [a,b]=points.slice(i-1,i+1),angle=a[3]+(60-a[1])*(b[3]-a[3])/(b[1]-a[1]);
  const ray=traceSkyRay(r,mu);assert.equal(ray.status,'source');near(ray.angle,angle,1e-6);
});
