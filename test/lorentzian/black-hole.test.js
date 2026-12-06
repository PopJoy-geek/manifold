import test from 'node:test';
import assert from 'node:assert/strict';
import { changeChart, classifyTangent } from '../../src/math/lorentzian/index.js';
import { unwrap } from '../../src/math/lorentzian/results.js';
import { schwarzschildRuntime, exteriorCurvature } from '../../src/math/lorentzian/spacetimes/schwarzschild.js';
const rt = unwrap(schwarzschildRuntime()), ef = rt.inChart('ingoing-ef');
const near = (a,b,tol) => assert.ok(Math.abs(a-b)<=tol, a+' vs '+b);
test('regular EF horizon, inverse, determinant, vacuum and tidal curvature on both sides', () => {
  for (const r of [.55,1,2,3,6]) {
    const theta=.9, q=[1,r,theta,2], {g,inverse,determinant,signature}=unwrap(ef.at(q));
    assert.deepEqual(signature,[-1,1,1,1]); near(determinant,-(r**4)*Math.sin(theta)**2,1e-10);
    near(g[0][0],2/r-1,1e-14); assert.equal(g[0][1],1);assert.equal(g[1][1],0);
    assert.equal(inverse[0][0],0);assert.equal(inverse[1][0],1);near(inverse[1][1],1-2/r,1e-14);
    const c=unwrap(exteriorCurvature(ef,ef.event(q)));
    near(c.K/(48/r**6),1,2e-7); near(c.scalar,0,2e-6);
    c.ricci.flat().forEach(v=>near(v,0,1e-6));
  }
  assert.equal(ef.at([0,0,1,0]).ok,false);
  assert.equal(rt.at([0,2,1,0]).ok,false);
});
test('chart round trip preserves wrapped-angle history, tangent, signed norm and time orientation', () => {
  for(const r of [2.21,4,15]){
    const e=rt.event([3,r,1.2,8]), f=1-2/r;
    const u=[1/f,-Math.sqrt(2/r),0,0], tangent={baseEvent:e,components:u};
    const moved=unwrap(changeChart(rt,e,[tangent],ef.chartId));
    near(moved.event.q[0],3+r+2*Math.log(r/2-1),1e-12);
    near(moved.vectorList[0].components[0],1/(1+Math.sqrt(2/r)),1e-12);
    const c=unwrap(classifyTangent(ef,moved.event,moved.vectorList[0]));
    assert.equal(c.orientation,'future'); near(c.normSquared,-1,1e-12);
    const back=unwrap(changeChart(ef,moved.event,moved.vectorList,'static'));
    back.event.q.forEach((v,i)=>near(v,e.q[i],1e-12)); back.vectorList[0].components.forEach((v,i)=>near(v,u[i],1e-12));
  }
  assert.equal(changeChart(ef,ef.event([0,1,1,0]),[],'static').ok,false);
});

import { blackHoleExperiment, criticalImpact, integrateEF } from '../../src/labs/spacetime/experiments/blackHole.js';
import { compute, continueEF, defaults, preset } from '../../src/labs/schwarzschild/session.js';
import { switchChart } from '../../src/labs/schwarzschild/history.js';
import { properTime } from '../../src/math/lorentzian/index.js';
const experiment=(id, options={})=>blackHoleExperiment(ef,{...defaults,experiment:id,...preset(id,1),...options});
const samples=line=>line.segments.flatMap(s=>s.samples);
test('E=1 radial infall matches the independent proper-time solution across the horizon', () => {
  const line=experiment('horizon'), points=samples(line);
  assert.equal(line.integrationStatus,'partial');assert.equal(line.termination.details.boundaryId,'singularity-safety-limit');
  assert.ok(points.some(s=>s.event.q[1]>2) && points.some(s=>s.event.q[1]<2));
  for(const s of points){
    const r=s.event.q[1];
    near(s.lambda,2*(4**1.5-r**1.5)/(3*Math.sqrt(2)),2e-8);
    near(s.properTime,s.lambda,1e-12);near(s.u[1],-Math.sqrt(2/r),1e-7);
    assert.ok(r>.5);assert.equal(s.causal.orientation,'future');
  }
  const clock=properTime(ef,{segments:line.segments[0].dense,coveredRange:line.coveredRange},{expectedClass:'timelike',quadrature:{subdivisions:1}});
  assert.equal(clock.status,'completed');near(clock.value.valueInternal,points.at(-1).properTime,2e-8);
});
test('both future null families outside, on and inside the horizon', () => {
  const incoming=samples(experiment('radial-ef',{r:3,duration:2}));
  for(const s of incoming){near(s.event.q[0],0,1e-12);near(s.event.q[1],3-s.lambda,1e-11);assert.equal(s.causal.kind,'null');}
  for(const r of [1.5,2,2.5]){
    const points=samples(experiment('radial-ef',{r,direction:1,duration:.5}));
    for(const s of points){near(s.u[1]/s.u[0],(1-2/s.event.q[1])/2,1e-10);assert.equal(s.causal.orientation,'future');}
    assert.equal(Math.sign(points.at(-1).event.q[1]-r),Math.sign(r-2));
  }
});
test('unstable circular photon orbit and both radial displacements against the effective potential', () => {
  const circular=experiment('photon',{duration:12}), last=samples(circular).at(-1);
  near(circular.first.L/circular.first.E,3*Math.sqrt(3),1e-12);
  near(last.event.q[1],3,1e-11);near(last.event.q[3],12/Math.sqrt(3),1e-10);
  assert.equal(last.causal.kind,'null'); near(last.normSquared,0,1e-11);
  for(const perturb of [-.03,.03]){
    const l=experiment('photon',{perturb,duration:7}), p=samples(l).at(-1);
    assert.equal(l.integrationStatus,'completed');assert.ok((p.event.q[1]-3)/perturb>10);
    near(p.u[1]**2+(1-2/p.event.q[1])*(l.first.L/p.event.q[1])**2,1,1e-8);
  }
});
// Independent closest-approach root and full unbound-orbit angle quadrature.
function referenceDeflection(b) {
  let lo=1,hi=b/3;
  for(let i=0;i<60;i++){
    const x=(lo+hi)/2;
    if(1-x*x+2*x**3/b>0) lo=x; else hi=x;
  }
  const x0=(lo+hi)/2,n=512;
  let sum=0;
  for(let i=0;i<=n;i++){
    const z=i/n, z2=z*z;
    sum+=(i===0||i===n?1:i%2?4:2)*2/Math.sqrt(2-z2-2*x0/b*(3-3*z2+z2*z2));
  }
  return 2*sum/(3*n)-Math.PI;
}
test('null scattering: strong, weak, critical approach and capture', () => {
  const strong=experiment('bending',{impact:6});
  near(strong.deflection,referenceDeflection(6),2e-7);
  const weak=experiment('bending',{impact:60,r:300,duration:620});
  near(weak.deflection,referenceDeflection(60),2e-7);near(weak.deflection/(4/60),1,.06);
  const capture=experiment('bending',{impact:4,r:20,duration:40});
  assert.equal(capture.outcome,'captured');assert.equal(capture.deflection,undefined);
  const critical=experiment('bending',{impact:criticalImpact(1),r:12,duration:23});
  assert.ok(Math.abs(samples(critical).at(-1).event.q[1]-3)<.01);
});
test('switching a running history preserves IDs, affine sample, norm and proper time', () => {
  const s=compute({...defaults,experiment:'horizon',...preset('horizon',1)});
  assert.equal(s.chartId,'static');
  const line=s.worldlinesById.horizon, i=55, ref={id:'horizon',segment:0,sample:line.segments[0].samples[i]};
  s.selectedEvent=ref;const original=s.history;
  switchChart(s,'ingoing-ef');
  assert.equal(s.history,original);assert.equal(s.selectedEvent.sample.lambda,ref.sample.lambda);
  assert.equal(s.selectedEvent.sample.properTime,ref.sample.properTime);
  near(s.selectedEvent.sample.event.q[1],ref.sample.event.q[1],0);
  switchChart(s,'static');assert.equal(s.selectedEvent.sample,ref.sample);
  switchChart(s,'ingoing-ef');s.selectedEvent.sample=s.history.horizon.segments[0].samples.at(-1);
  assert.throws(()=>switchChart(s,'static'));assert.equal(s.chartId,'ingoing-ef');
});
test('append EF evolution to the actual Stage 4 static trajectory endpoint', () => {
  const s=compute({...defaults,experiment:'particle',r:3,ur:-.9,uphi:0,duration:.45});
  const first=s.selectedEvent.sample;switchChart(s,'ingoing-ef');
  const prefix=s.worldlinesById.particle.segments[0];continueEF(s,1.4);
  const [old,tail]=s.history.particle.segments;assert.equal(old,prefix);
  near(old.samples.at(-1).properTime,tail.samples[0].properTime,0);
  assert.deepEqual(tail.samples[0].event.q,old.samples.at(-1).event.q);
  assert.deepEqual(tail.samples[0].u,old.samples.at(-1).u);
  assert.ok(tail.samples.at(-1).event.q[1]<2);assert.equal(s.selectedEvent.sample.lambda,first.lambda);
});
test('budget, cancellation and floating point failure retain their distinct termination and accepted prefix', () => {
  const opts={event:ef.event([0,3,Math.PI/2,0]),role:'light',u:[0,-1,0,0],duration:1};
  const limited=integrateEF(ef,{...opts,maxSteps:2});assert.equal(limited.termination.reason,'budget-exceeded');assert.equal(samples(limited).length,3);
  let polls=0;
  const cancelled=integrateEF(ef,{...opts,signal:{get aborted(){return ++polls>50;}}});
  assert.equal(cancelled.integrationStatus,'cancelled');assert.ok(samples(cancelled).length>0);
  assert.throws(()=>integrateEF(ef,{...opts,signal:AbortSignal.abort()}),e=>e.termination.reason==='cancelled');
  const failed=integrateEF(ef,{...opts,stepSize:Number.MIN_VALUE});assert.equal(failed.termination.reason,'numerical-failure');assert.equal(failed.error.code,'step-underflow');
});

import { emitLight } from '../../src/labs/schwarzschild/session.js';
import { staticClock } from '../../src/labs/spacetime/experiments/staticClocks.js';
test('emitted light shares the observer event and does not replace its history or cursor', () => {
  const s=compute({...defaults,experiment:'horizon',...preset('horizon',1)});
  switchChart(s,'ingoing-ef');
  const history=s.history.horizon, sample=samples(history).find(p=>p.event.q[1]<1.5);
  s.selectedEvent={id:'horizon',segment:0,sample};
  emitLight(s);assert.equal(s.selectedEvent.sample,sample);assert.equal(s.history.horizon,history);
  for(const name of ['γ1-in','γ1-out']){
    const points=samples(s.history[name]);assert.deepEqual(points[0].event,sample.event);
    assert.ok(points.at(-1).event.q[1]<sample.event.q[1]);
    assert.equal(points[0].properTime,0);assert.equal(points[0].causal.orientation,'future');
  }
  for(const r of [1.5,2]) assert.throws(()=>staticClock(ef,'A',r,1));
  const supported=staticClock(ef,'A',4,1);
  near(supported.U[0],Math.SQRT2,1e-12);assert.equal(supported.U[1],0);
});

import { atHistoryTime, historyTime } from '../../src/labs/schwarzschild/history.js';
test('shared timeline orders ingoing v=constant events and synchronizes the parent clock', () => {
  const s=compute({...defaults,experiment:'horizon',...preset('horizon',1)});
  const original=s.selectedEvent.sample;
  const start=historyTime(original.event,1);switchChart(s,'ingoing-ef');
  near(historyTime(s.selectedEvent.sample.event,1),start,1e-12);
  const sample=samples(s.history.horizon).find(p=>p.event.q[1]<1.5);
  s.selectedEvent={id:'horizon',segment:0,sample};emitLight(s);
  const T=historyTime(sample.event,1)+.07;
  const first=atHistoryTime(s.history['γ1-in'],T), second=atHistoryTime(s.history.horizon,T);
  near(historyTime(first.sample.event,1),T,1e-12);near(historyTime(second.sample.event,1),T,1e-12);
  near(first.sample.event.q[0],sample.event.q[0],1e-12);
  near(first.sample.event.q[1],sample.event.q[1]-.07,1e-12);
});
