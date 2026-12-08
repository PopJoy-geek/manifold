import test from 'node:test';
import assert from 'node:assert/strict';
import * as lab from '../../src/math/lorentzian/index.js';
import { ok, near, chart, definition, runtime, basis, tangent, rindler, reference, rindlerRun, curve, maxError, completed } from '../../test-support/lorentzian-fixtures.js';

function straight(rt, u, extra = {}) {
  const event = rt.event([0, 0, 0, 0]);
  return lab.solveSpacetimeGeodesic(rt, { event, tangent: tangent(event, u), lambdaRange: [0, 1], stepSize: .125, ...extra });
}
const sizes = [.125, .0625, .03125];
test('Rindler global trajectory is fourth order and local signed estimator tracks the fine error', t => {
  const rt = runtime(definition([rindler]));
  const global = [], local = [], estimates = [];
  for (const h of sizes) {
    const full = completed(rindlerRun(rt, h));
    const target = reference(1), last = full.lastAccepted;
    const error = maxError([...last.event.q, ...last.u], [...target.q, ...target.u]);
    global.push(error);
    assert.equal(full.diagnostics.stepDoublingCount, Math.round(1 / h));
    const one = completed(rindlerRun(rt, h, h));
    const exact = reference(h);
    const actual = [...exact.q, ...exact.u].map((x, i) => x - [...one.lastAccepted.event.q, ...one.lastAccepted.u][i]);
    const { localErrorEstimate: e, normalizedError, scales } = one.diagnostics.stepErrors[0];
    local.push(Math.max(...actual.map(Math.abs))); estimates.push(Math.max(...e.map(Math.abs)));
    near(normalizedError, Math.hypot(...e.map((v, i) => v / scales[i])) / Math.sqrt(8), 1e-12);
    assert.ok(maxError(actual, e) < .15 * local.at(-1));
    t.diagnostic(JSON.stringify({
      reference: 'X=2,T=lambda', h, global: error, actualLocal: actual, estimate: e,
      estimateMinusActual: e.map((v, i) => v - actual[i]), normalizedError, maxNormDrift: full.diagnostics.maxAbsoluteDrift
    }));
  }
  for (let i = 1; i < sizes.length; i++) {
    const globalRatio = global[i - 1] / global[i], localRatio = local[i - 1] / local[i];
    assert.ok(Math.log2(globalRatio) > 3.5 && Math.log2(globalRatio) < 4.5);
    assert.ok(Math.log2(localRatio) > 4.6 && Math.log2(localRatio) < 5.4);
    t.diagnostic(JSON.stringify({ h: sizes[i], globalRatio, globalOrder: Math.log2(globalRatio), localRatio, estimatedRatio: estimates[i - 1] / estimates[i] }));
  }
});

test('error scales, decimated diagnostics, terminal record and fixed-grid budget warnings', () => {
  const rt = runtime(definition([rindler]));
  const policy = { absoluteTolerance: { q: [1e-15, 2e-15, 3e-15, 4e-15], u: [5e-15, 6e-15, 7e-15, 8e-15] }, relativeTolerance: 0, recordEvery: 3 };
  const result = rindlerRun(rt, .125, 1, { errorPolicy: policy }); const d = completed(result).diagnostics;
  assert.equal(d.acceptedSteps, 8); assert.equal(d.stepDoublingCount, 8); assert.equal(d.stepErrors.length, 3);
  assert.equal(d.stepErrors.at(-1).lambdaEnd, 1); assert.deepEqual(d.stepErrors[0].scales, [...policy.absoluteTolerance.q, ...policy.absoluteTolerance.u]);
  assert.ok(result.warnings.some(w => w.code === 'local-error-budget'));
  assert.equal(rindlerRun(rt, .125, 1, { errorPolicy: { absoluteTolerance: { q: [0, 0, 0, 0], u: [1, 1, 1, 1] } } }).status, 'failed');
});

test('Cartesian affine solutions, causal constraint and parameter normalization', () => {
  const rt = runtime();
  for (const [u, kind] of [[[1.25, .75, 0, 0], 'timelike'], [[1, 1, 0, 0], 'null'], [basis(1), 'spacelike']]) {
    const data = completed(straight(rt, u, { expectedClass: kind }));
    near(maxError(data.lastAccepted.event.q, u), 0); near(data.diagnostics.maxAbsoluteDrift, 0);
    if (kind === 'null') assert.equal(data.diagnostics.maxRelativeDrift, null);
  }
  for (const [u, parameterKind] of [[basis(1), 'proper-time'], [[2, 0, 0, 0], 'proper-time'], [[1, 1, 0, 0], 'proper-time'], [[0, 0, 0, 0], 'affine']]) {
    const r = straight(rt, u, { parameterKind }); assert.equal(r.status, 'failed'); assert.equal(r.value, null);
  }
});

test('proper time on accepted trajectories, SI seconds, accelerated path, null, and reversed integration', t => {
  const rt = runtime(definition(), { lengthUnitMeters: 299792458 });
  for (const [u, kind, want] of [[basis(0), 'timelike', 1], [[1, .6, 0, 0], 'timelike', .8], [[1, 1, 0, 0], 'null', 0]]) {
    const path = ok(lab.pathFromTrajectory(rt, straight(rt, u, { expectedClass: kind })));
    for (const lambdaRange of [[0, 1], [1, 0]]) {
      const value = completed(lab.properTime(rt, path, { expectedClass: kind, lambdaRange }));
      near(value.valueInternal, want); near(value.seconds, want);
      t.diagnostic(JSON.stringify({ u, lambdaRange, want, residual: value.valueInternal - want, quadratureError: value.estimatedError }));
    }
  }
  const accelerated = curve(rt, t => ({ q: [Math.sinh(t), Math.cosh(t), 0, 0], u: [Math.cosh(t), Math.sinh(t), 0, 0] }));
  near(completed(lab.properTime(rt, accelerated)).valueInternal, 1);
  const r = runtime(definition([rindler]));
  const path = ok(lab.pathFromTrajectory(r, rindlerRun(r, .03125)));
  const tau = completed(lab.properTime(r, path)); near(tau.valueInternal, 1, 2e-8);
  t.diagnostic(JSON.stringify({ reference: 'Rindler numerical worldline, tau=1', residual: tau.valueInternal - 1, quadrature: tau.estimatedError }));
});

test('parallel transport of Cartesian timelike, spacelike and null vectors preserves all components', () => {
  const rt = runtime(), e = rt.event([0, 0, 0, 0]), path = curve(rt, t => ({ q: [t, 0, 0, 0], u: basis(0) }));
  for (const v of [basis(0), basis(1), [1, 1, 0, 0]]) {
    const d = completed(lab.transportVector(rt, { initial: tangent(e, v), path, stepSize: .125 }));
    assert.deepEqual(d.lastAccepted.V, v); near(d.diagnostics.maxAbsoluteDrift, 0);
  }
});

test('Rindler forward and reverse transport against a Cartesian constant vector', t => {
  const rt = runtime(definition([rindler])), path = curve(rt, reference);
  // Push forward Cartesian (dT,dX)=(0,1) by inverse Rindler Jacobian.
  const exact = t => [-t / (4 - t * t), 2 / Math.sqrt(4 - t * t), 0, 0];
  let previous;
  for (const h of sizes) {
    const options = { path, stepSize: h, tolerances: { norm: 1e-3 } };
    const f = completed(lab.transportVector(rt, { ...options, initial: tangent(rt.event(reference(0).q), exact(0)) }));
    const b = completed(lab.transportVector(rt, { ...options, lambdaRange: [1, 0], initial: tangent(f.lastAccepted.event, f.lastAccepted.V) }));
    const error = maxError(f.lastAccepted.V, exact(1)), reverse = maxError(b.lastAccepted.V, exact(0));
    assert.ok(error < 1e-5 && reverse < 2e-6);
    if (previous) assert.ok(Math.log2(previous / error) > 3.5 && Math.log2(previous / error) < 4.5);
    t.diagnostic(JSON.stringify({
      reference: 'Cartesian constant (0,1,0,0)', h, error, ratio: previous ? previous / error : null, reverse,
      signedNormDrift: f.diagnostics.maxAbsoluteDrift
    }));
    previous = error;
  }
});

test('geodesic failures preserve only accepted states and distinguish all termination reasons', () => {
  const rt = runtime();
  function status(result, s, reason) { assert.equal(result.status, s); assert.equal(result.termination.reason, reason); return result.value; }
  assert.equal(status(straight(rt, basis(0), { stepSize: 0 }), 'failed', 'invalid-input'), null);
  assert.equal(status(straight(rt, basis(0), { signal: { aborted: true } }), 'cancelled', 'cancelled'), null);
  assert.equal(status(straight(rt, basis(0), { maxSteps: 2 }), 'partial', 'budget-exceeded').lastAccepted.lambda, .25);
  let reads = 0;
  const cancelled = straight(rt, basis(0), { signal: { get aborted() { return ++reads > 22; } } });
  assert.ok(status(cancelled, 'cancelled', 'cancelled').samples.length >= 2);
  const bounded = runtime(definition([chart('limited', { domain: ([t]) => ({ valid: t < .4 }) })]));
  const edge = straight(bounded, basis(0)); const partial = status(edge, 'partial', 'domain-boundary');
  assert.ok(partial.lastAccepted.lambda < .4 && partial.lastAccepted.lambda > .3999999);
  const broken = runtime(definition([chart('broken', {
    metricDerivativeAt: ([t]) => {
      if (t > .15) throw Error('intermediate derivative failed'); return fourZero();
    }
  })]));
  function fourZero() { return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => [0, 0, 0, 0])); }
  const fail = straight(broken, basis(0)); assert.equal(status(fail, 'partial', 'numerical-failure').lastAccepted.lambda, .125);
  assert.equal(fail.termination.details.stage, 'k2');
  const drift = rindlerRun(runtime(definition([rindler])), .25, 1, { tolerances: { norm: 1e-15 } });
  assert.ok(status(drift, 'partial', 'constraint-violation').lastAccepted.lambda < 1);
  assert.ok(drift.termination.details.stepError);
});

test('quadrature and transport partial results, invalid paths and cancellation', () => {
  const rt = runtime(), path = curve(rt, t => ({ q: [t, 0, 0, 0], u: t > .5 ? basis(1) : basis(0) }));
  const r = lab.properTime(rt, path);
  assert.equal(r.status, 'partial'); assert.equal(r.error.code, 'not-timelike'); near(r.value.valueInternal, .5);
  const invalid = lab.properTime(rt, curve(rt, t => ({ q: [t, 0, 0, 0], u: basis(1) })));
  assert.equal(invalid.status, 'failed'); assert.equal(invalid.value, null);
  assert.equal(lab.properTime(rt, path, { signal: { aborted: true } }).status, 'cancelled');
  const v = tangent(rt.event([0, 0, 0, 0]), basis(0));
  const tr = lab.transportVector(rt, { path, initial: v, stepSize: .1, maxSteps: 2 });
  assert.equal(tr.status, 'partial'); near(tr.value.lastAccepted.lambda, .2);
  assert.equal(lab.transportVector(rt, { path, initial: v, stepSize: .1, signal: { aborted: true } }).status, 'cancelled');
  assert.equal(lab.transportVector(rt, { path, initial: tangent(rt.event([1, 0, 0, 0]), basis(0)), stepSize: .1 }).status, 'failed');
});
