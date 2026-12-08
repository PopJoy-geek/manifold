import test from 'node:test';
import assert from 'node:assert/strict';
import * as lab from '../../src/math/lorentzian/index.js';
import { ok, near, completed, runtime, definition, chart, curve, basis, tangent, zeroDG, diag, rindler, rindlerRun } from '../../test-support/lorentzian-fixtures.js';

test('axis conversions with a reference length preserve seconds, metres and radians; periodic trajectories stay unwrapped', () => {
  const c = chart('periodic'), period = 2 * Math.PI;
  Object.assign(c.axes[0], lab.coordinateUnits.seconds);
  Object.assign(c.axes[1], lab.coordinateUnits.metres);
  Object.assign(c.axes[2], lab.coordinateUnits.radians, { period });
  c.domain = q => ({ valid: q[2] >= 0 && q[2] < period });
  const rt = runtime(definition([c]), { lengthUnitMeters: 100 });
  const display = [2, 150, .3, 4], q = ok(rt.coordinatesFromDisplay(display));
  near(q[0], 2 * lab.SPEED_OF_LIGHT / 100); near(q[1], 1.5); near(q[2], .3);
  ok(rt.coordinatesToDisplay(q)).forEach((v, i) => near(v, display[i]));
  const e = rt.event([0, 0, period - .05, 0]);
  const result = completed(lab.solveSpacetimeGeodesic(rt, {
    event: e, tangent: tangent(e, [1, 0, 1, 0]), expectedClass: 'null',
    lambdaRange: [0, 1], stepSize: .125
  }));
  near(result.lastAccepted.event.q[2], period + .95);
});

test('rescaling the Rindler spatial coordinate and its absolute tolerances preserves normalized RK error', () => {
  const rt = runtime(definition([rindler]));
  const makePolicy = factor => ({ relativeTolerance: 1e-7, absoluteTolerance: { q: [1e-9, 1e-9 * factor, 1e-9, 1e-9], u: [1e-9, 1e-9 * factor, 1e-9, 1e-9] } });
  const h = .125, base = completed(rindlerRun(rt, h, h, { errorPolicy: makePolicy(1) }));
  const k = 8, c = chart('rescaled', {
    metricAt: ([, X]) => diag(-((X / k) ** 2), 1 / (k * k), 1, 1),
    metricDerivativeAt: ([, X]) => { const d = zeroDG(); d[1][0][0] = -2 * X / (k * k); return d; },
    futureTimelikeAt: ([, X]) => [k / X, 0, 0, 0]
  });
  const measured = runtime(definition([c])), e = measured.event([0, 2 * k, 0, 0]);
  const result = completed(lab.solveSpacetimeGeodesic(measured, {
    event: e, tangent: tangent(e, [.5, 0, 0, 0]), expectedClass: 'timelike',
    lambdaRange: [0, h], stepSize: h, errorPolicy: makePolicy(k), tolerances: { norm: 1e-3 }
  }));
  const a = base.diagnostics.stepErrors[0], b = result.diagnostics.stepErrors[0];
  near(a.normalizedError, b.normalizedError, 1e-12);
  near(b.localErrorEstimate[1], a.localErrorEstimate[1] * k, 1e-16);
});

test('transport can fail at an intermediate path point; cancellation preserves only committed panels and vectors', () => {
  const rt = runtime(), e = rt.event([0, 0, 0, 0]);
  const path = curve(rt, t => ({ q: [t, 0, 0, 0], u: basis(0) }));
  const broken = curve(rt, t => ({ q: [t, 0, 0, 0], u: t > .3 ? [NaN, 0, 0, 0] : basis(0) }));
  const fail = lab.transportVector(rt, { path: broken, initial: tangent(e, basis(1)), stepSize: .25 });
  assert.equal(fail.status, 'partial'); assert.equal(fail.termination.reason, 'numerical-failure');
  near(fail.value.lastAccepted.lambda, .25); assert.equal(fail.termination.stage, 'k2');
  for (const kind of ['clock', 'vector']) {
    const signal = { aborted: false };
    const p = curve(rt, t => { if (t > .55) signal.aborted = true; return { q: [t, 0, 0, 0], u: basis(0) }; });
    const result = kind === 'clock' ? lab.properTime(rt, p, { signal }) :
      lab.transportVector(rt, { path: p, initial: tangent(e, basis(1)), stepSize: .25, signal });
    assert.equal(result.status, 'cancelled'); near(result.value.coveredRange[1], .5);
    assert.equal(result.termination.reason, 'cancelled'); assert.equal(result.error, null);
  }
  const clock = lab.properTime(rt, path, { quadrature: { maxPanels: 1 } });
  assert.equal(clock.termination.reason, 'budget-exceeded'); near(clock.value.valueInternal, .25);
});

test('curvature compatibility detects an incorrect symmetric analytical derivative independently', () => {
  const d = definition([chart('inconsistent', {
    metricDerivativeAt: () => {
      const dg = zeroDG(); dg[0][1][1] = .2; return dg;
    }
  })]);
  const rt = runtime(d), e = rt.event([0, 0, 0, 0]);
  const result = lab.curvatureAt(rt, e, { precisionBudget: 1e-7 });
  assert.equal(result.ok, false); near(result.error.details.metricCompatibility, .2);
});

test('chart step-domain guard brackets a forbidden band between RK sample points', () => {
  const c = chart('gap', {
    domain: ([x]) => ({ valid: x < .30 || x > .31 }),
    stepDomain: ({ start, end }) => ({ valid: end[0] < .30 || start[0] > .31, boundaryId: 'gap' })
  });
  const rt = runtime(definition([c])), e = rt.event([0, 0, 0, 0]);
  const result = lab.solveSpacetimeGeodesic(rt, { event: e, tangent: tangent(e, basis(0)), lambdaRange: [0, 1], stepSize: 1 });
  assert.equal(result.status, 'partial'); assert.equal(result.termination.reason, 'domain-boundary');
  assert.ok(result.value.lastAccepted.lambda < .30 && .30 - result.value.lastAccepted.lambda < 1e-8);
});

test('a disconnected later segment cannot silently contribute to elapsed proper time', () => {
  const rt = runtime();
  const first = curve(rt, t => ({ q: [t, 0, 0, 0], u: basis(0) }), [0, 1]);
  const second = curve(rt, t => ({ q: [t, 3, 0, 0], u: basis(0) }), [1, 2]);
  const result = lab.properTime(rt, { segments: [...first.segments, ...second.segments] });
  assert.equal(result.status, 'partial'); near(result.value.valueInternal, 1);
  assert.equal(result.error.where, 'path.junction');
});

test('a numerical light ray retains its declared class in the sampled path', () => {
  const rt = runtime(), event = rt.event([0, 0, 0, 0]);
  const ray = lab.solveSpacetimeGeodesic(rt, { event, tangent: tangent(event, [1, 1, 0, 0]), expectedClass: 'null', lambdaRange: [0, 1], stepSize: .125 });
  const path = ok(lab.pathFromTrajectory(rt, ray));
  near(completed(lab.properTime(rt, path)).seconds, 0);
});
