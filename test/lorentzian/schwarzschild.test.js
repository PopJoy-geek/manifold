import test from 'node:test';
import assert from 'node:assert/strict';
import { schwarzschildRuntime, exteriorCurvature, integrationFloor } from '../../src/math/lorentzian/spacetimes/schwarzschild.js';
import { staticClock } from '../../src/labs/spacetime/experiments/staticClocks.js';
import { exteriorTrajectory, particleVelocity } from '../../src/labs/spacetime/experiments/schwarzschildGeodesics.js';
import { atTime } from '../../src/labs/spacetime/timeNavigation.js';
import { unwrap } from '../../src/math/lorentzian/results.js';
import { gram } from '../../src/math/lorentzian/metric.js';

const runtime = m => unwrap(schwarzschildRuntime(m));
const near = (x, y, budget) => assert.ok(Math.abs(x - y) <= budget, x + ' vs ' + y + ' ± ' + budget);
const initial = [0, 6, Math.PI / 2, 0];
const ray = (rt, options) => exteriorTrajectory(rt, { role: 'light', initial, duration: 1, ...options });
const particle = (rt, options) => exteriorTrajectory(rt, { role: 'particle', initial, duration: 3, ur: -.15, ...options });
const samples = line => line.segments[0].samples;

test('exterior signature, inverse, determinant, nonzero connection and periodic azimuth', () => {
  for (const m of [.5, 1, 2]) {
    const rt = runtime(m), r = 5 * m, theta = .8, q = [0, r, theta, -.3];
    const f = 1 - 2 * m / r, g = unwrap(rt.at(q)), gamma = unwrap(rt.connectionAt(q)).gamma;
    const d = [-f, 1/f, r*r, r*r*Math.sin(theta)**2];
    assert.deepEqual(g.signature, [-1,1,1,1]);
    for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
      near(g.g[i][j], i===j ? d[i] : 0, 1e-12);
      near(g.inverse[i][j], i===j ? 1/d[i] : 0, 1e-12);
    }
    near(g.determinant, -(r**4) * Math.sin(theta)**2, 1e-10);
    near(rt.local(q)[3], 2*Math.PI-.3, 1e-12);
    near(gamma[0][0][1], m/(r*r*f), 1e-12);
    near(gamma[1][0][0], m*f/(r*r), 1e-12);
    near(gamma[1][1][1], -m/(r*r*f), 1e-12);
    near(gamma[1][3][3], -r*f*Math.sin(theta)**2, 1e-12);
    near(gamma[3][2][3], 1/Math.tan(theta), 1e-12);
  }
});
test('finite parameters, exterior and polar boundaries, conditioning', () => {
  for (const m of [0, -1, NaN, Infinity]) assert.equal(schwarzschildRuntime(m).ok, false);
  const rt = runtime(1);
  for (const [r,theta,id] of [[0,1,'static-chart-boundary'],[2,1,'static-chart-boundary'],[2+1e-8,1,'horizon-conditioning'],
    [3,0,'polar-axis'],[3,Math.PI,'polar-axis'],[3,1e-8,'polar-conditioning']]) {
    assert.equal(rt.at([0,r,theta,0]).error.details.boundaryId,id);
    assert.equal(exteriorCurvature(rt,rt.event([0,r,theta,0])).ok,false);
  }
  assert.equal(rt.at([0,3,1,NaN]).ok,false);
  assert.equal(rt.at([0,1e8,1,0]).error.code,'ill-conditioned');
  assert.equal(rt.at([0,2.1,1,0]).ok,true);
  const nearPole = exteriorCurvature(rt,rt.event([0,6,.001,0]));
  assert.ok(nearPole.warnings.includes('limited-curvature-precision'));
  assert.ok(nearPole.warnings.includes('kretschmann-precision'));
  assert.equal(nearPole.value.K, null);
});
test('supported clocks at fixed r/m are normalized and integrate proper time in internal and SI units', () => {
  for (const m of [.4, 1, 3]) {
    const rt = runtime(m);
    const clocks = [4, 10].map((ratio,i) => staticClock(rt,String(i),ratio*m,3));
    for (const [i,line] of clocks.entries()) {
      const last = samples(line).at(-1), expected = Math.sqrt(1-2/[4,10][i]);
      near(gram(unwrap(rt.at(last.event.q)).g,line.U,line.U),-1,1e-14);
      near(last.properTime,3*expected,1e-13);
      near(rt.seconds(last.properTime),3*expected*1000/299792458,1e-17);
      assert.equal(last.event.q[0],3);
      near(atTime(line,1.25).sample.properTime,1.25*expected,1e-13);
    }
    assert.ok(samples(clocks[1]).at(-1).properTime > samples(clocks[0]).at(-1).properTime);
    near(rt.chart.axes[1].fromInternal(2*m,rt.lengthUnitMeters),2000*m,1e-12);
  }
});
for (const direction of [-1,1]) test('null trajectory, exact t(r), dr/dt and RK refinement, direction ' + direction, () => {
  const rt = runtime(1), errors = [];
  for (const stepSize of [.1,.05,.025]) {
    const l = ray(rt, { direction, stepSize });
    assert.equal(l.integrationStatus,'completed');
    let worst = 0;
    for (const s of samples(l)) {
      assert.equal(s.causal.orientation,'future'); assert.equal(s.causal.kind,'null');
      near(s.normSquared,0,1e-8); near(s.properTime,0,0);
      const [t,r,theta,phi] = s.event.q;
      near(r,6+direction*s.lambda,3e-9); near(theta,initial[2],1e-14); near(phi,0,1e-14);
      near(s.u[1]/s.u[0],direction*(1-2/r),2e-9);
      worst = Math.max(worst, Math.abs(t-direction*(r-6+2*Math.log((r-2)/4))));
    }
    errors.push(worst);
    const picked = atTime(l,.5);
    if (stepSize === .1) assert.equal(picked, null); // coarse Hermite derivative fails the null tolerance
    else near(picked.sample.event.q[0], .5, 1e-12);
  }
  assert.ok(errors[0]/errors[1]>14 && errors[1]/errors[2]>12);
});
test('ingoing ray preserves the exterior prefix and distinguishes boundary, constraint and budget', () => {
  const rt = runtime(1), q = [0,2.4,1,0];
  const l = ray(rt,{ initial:q,direction:-1,stepSize:.00625 });
  assert.equal(l.integrationStatus,'partial'); assert.equal(l.termination.reason,'domain-boundary');
  assert.equal(l.termination.details.boundaryId,'near-horizon-integration-limit');
  assert.ok(samples(l).every(s=>s.event.q[1]>integrationFloor(1)));
  near(samples(l).at(-1).event.q[1],2.2,2e-8);
  assert.equal(ray(rt,{maxSteps:2}).termination.reason,'budget-exceeded');
  const coarse = ray(rt,{ initial:[0,2.5,1,0],direction:-1,stepSize:.2 });
  assert.equal(coarse.termination.reason,'constraint-violation');
  assert.equal(coarse.error.code,'constraint-violation');
  const underflow = ray(rt,{ stepSize:Number.MIN_VALUE });
  assert.equal(underflow.termination.reason,'numerical-failure');
  assert.equal(underflow.error.code,'step-underflow');
  assert.throws(()=>ray(rt,{initial:[0,2,1,0]}));
  assert.throws(()=>ray(rt,{initial:[0,2.1,1,0]}));
  assert.throws(()=>ray(rt,{direction:0}));
});
for (const uphi of [0,.055]) test('equatorial particle conservation, elapsed clock, reverse at Uφ=' + uphi, () => {
  const rt = runtime(1), line = particle(rt,{uphi}), last=samples(line).at(-1);
  assert.equal(line.integrationStatus,'completed');
  for(const s of samples(line)) {
    assert.equal(s.causal.orientation,'future'); assert.equal(s.causal.kind,'timelike');
    near(s.normSquared,-1,1e-9); near(s.event.q[2],Math.PI/2,1e-12);
    near(s.properTime,s.lambda,1e-9);
    near((1-2/s.event.q[1])*s.u[0],line.first.E,1e-9);
    near(s.event.q[1]**2*s.u[3],36*uphi,1e-9);
  }
  assert.equal(last.event.q[3] !== 0, Boolean(uphi));
  const reverse=particle(rt,{initial:last.event.q,velocity:last.u,duration:-3});
  assert.equal(reverse.integrationStatus,'completed');
  samples(reverse).at(-1).event.q.forEach((v,i)=>near(v,initial[i],2e-10));
  near(samples(reverse).at(-1).properTime,3,1e-9);
});
test('particle initial data rejected and maximum-step prefix retained', () => {
  const rt = runtime(1), u=particleVelocity(rt,initial,0,0);
  for(const velocity of [[-u[0],0,0,0],[0,2,0,0],[2,0,0,0],[u[0],0,1,0]]) assert.throws(()=>particle(rt,{velocity}));
  assert.throws(()=>particle(rt,{initial:[0,6,1,0]}));
  const l=particle(rt,{maxSteps:3});
  assert.equal(l.termination.reason,'budget-exceeded'); assert.equal(samples(l).length,4);
  near(samples(l).at(-1).properTime,l.coveredRange[1],1e-10);
});
test('vacuum tensor, contraction, permutation symmetries and mass scaling at nine exterior events', () => {
  for(const m of [.5,1,2]) for(const [ratio,theta] of [[4,.7],[6,1.2],[10,2]]) {
    const rt=runtime(m), q=[1,ratio*m,theta,.44];
    const c=unwrap(exteriorCurvature(rt,rt.event(q)));
    c.ricci.flat().forEach(v=>near(v,0,2e-8)); near(c.scalar,0,1e-8);
    near(c.K*m**4/(48/ratio**6),1,2e-8);
    assert.ok(c.diagnostics.riemannSymmetry<5e-6 && c.diagnostics.bianchi<1e-9);
  }
});
test('second-order centered connection differentiation', () => {
  const rt=runtime(1), event=rt.event([0,6,1.2,0]);
  const errors=[.001,.0005,.00025].map(h=>Math.abs(unwrap(exteriorCurvature(rt,event,h)).K/(48/6**6)-1));
  for(let i=1;i<errors.length;i++) assert.ok(errors[i-1]/errors[i]>3.8 && errors[i-1]/errors[i]<4.2);
});
