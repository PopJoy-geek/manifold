import { clockSnapshot } from '../../src/labs/spacetime/clockPlayback.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { boostMatrix, inertialEndpoint, minkowskiRuntime } from '../../src/math/lorentzian/spacetimes/minkowski.js';
import { changeChart, classifyTangent, curvatureAt, signedProduct } from '../../src/math/lorentzian/index.js';
import { matrixMultiply, matrixVectorMultiply, transposeMatrix } from '../../src/math/matrix.js';
import { clockVelocity, runClock } from '../../src/labs/spacetime/selectors.js';
import { createSpacetimeStore } from '../../src/labs/spacetime/store.js';

function ok(r) { assert.ok(r.ok, JSON.stringify(r.error)); return r.value; }
const near = (a, b, tol = 1e-11) => assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b);
const eta = [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];

test('registered Minkowski model has the Cartesian metric, inverse, signature and all zero curvature tensors in both frames', () => {
  const rt = ok(minkowskiRuntime());
  for (const id of ['cartesian', 'boosted']) {
    const local = rt.inChart(id), at = local.event([2, -1, 4, 7]);
    const metric = ok(local.at(at.q));
    assert.deepEqual(metric.g, eta); assert.deepEqual(metric.inverse, eta);
    assert.deepEqual(metric.signature, [-1, 1, 1, 1]);
    assert.ok(ok(local.connectionAt(at.q)).gamma.flat(2).every(x => x === 0));
    const tensors = ok(curvatureAt(local, at));
    for (const name of ['riemann', 'ricci', 'einstein']) assert.ok(tensors[name].flat(Infinity).every(x => x === 0));
    assert.equal(tensors.scalar, 0);
    assert.equal(local.at([1, 0, NaN, 0]).ok, false);
  }
});

test('signed boosts match independent reference and preserve four-vector norms, time orientation and event round trips', t => {
  const q = [5, 3, 2, -1], u = [1.25, .75, 0, 0];
  let maxInterval = 0, maxRoundTrip = 0;
  for (const beta of [0, .6, -.45, .99, -.99, .9999]) {
    const rt = ok(minkowskiRuntime(beta)), event = rt.event(q);
    const transformed = ok(changeChart(rt, event, [{ baseEvent: event, components: u }], 'boosted'));
    const gamma = 1 / Math.sqrt(1 - beta ** 2);
    near(transformed.event.q[0], gamma * (5 - beta * 3), 1e-9);
    near(transformed.event.q[1], gamma * (3 - beta * 5), 1e-9);
    const matrix = boostMatrix(beta);
    const metric = matrixMultiply(transposeMatrix(matrix), matrixMultiply(eta, matrix));
    metric.flat().forEach((x, i) => near(x, eta.flat()[i]));
    const dst = rt.inChart('boosted'), tangent = { baseEvent: transformed.event, components: transformed.event.q };
    const squared = ok(signedProduct(dst, transformed.event, tangent, tangent));
    maxInterval = Math.max(maxInterval, Math.abs(squared + 11));
    near(squared, -11, 1e-8);
    for (const vector of [u, [1, 1, 0, 0], [-1, -1, 0, 0]]) {
      const expectedClass = vector === u ? 'timelike' : 'null';
      const c = ok(classifyTangent(dst, transformed.event, { baseEvent: transformed.event, components: matrixVectorMultiply(matrix, vector) }, { expectedClass }));
      assert.equal(c.orientation, vector[0] > 0 ? 'future' : 'past');
    }
    const back = ok(changeChart(dst, transformed.event, transformed.vectorList, 'cartesian'));
    back.event.q.forEach((x, i) => { maxRoundTrip = Math.max(maxRoundTrip, Math.abs(x - q[i])); near(x, q[i], 1e-8); });
    assert.deepEqual(event.q, q);
  }
  t.diagnostic(JSON.stringify({ maxInterval, maxRoundTrip }));
  for (const beta of [-1, 1, 1.2, NaN, Infinity]) { assert.throws(() => boostMatrix(beta)); assert.equal(minkowskiRuntime(beta).ok, false); }
});

test('Stage 1 quadrature and geodesic samples agree with analytical inertial clocks and arbitrary initial positions', t => {
  const rt = ok(minkowskiRuntime()), q = [-1, 2, 3, 4];
  for (const speed of [0, .6, -.8, .99]) {
    const U = clockVelocity(speed), clock = ok(runClock(rt, q, U, 5));
    near(clock.properSeconds, 5 * Math.sqrt(1 - speed * speed));
    near(clock.analyticalSeconds, clock.properSeconds);
    for (const sample of clock.samples) {
      const reference = ok(inertialEndpoint(q, [1, speed, 0, 0], sample.lambda));
      sample.event.q.forEach((v, i) => near(v, reference[i]));
    }
    t.diagnostic(JSON.stringify({ speed, tau: clock.properSeconds, endpointError: clock.diagnostics.endpointResidual, clockError: clock.diagnostics.clockResidual }));
  }
  const transverse = ok(runClock(rt, q, [1.25, 0, .75, 0], 5));
  near(transverse.properSeconds, 4); near(transverse.samples.at(-1).event.q[2], 6);
  assert.equal(runClock(rt, q, [-1, 0, 0, 0], 5).ok, false);
  assert.equal(runClock(rt, q, [2, 0, 0, 0], 5).ok, false);
  assert.equal(runClock(rt, q, [1, 0, 0, 0], 0).ok, false);
});

test('frame, boost and event selection retain canonical physical identity and reject invalid changes atomically', () => {
  const store = createSpacetimeStore(), initial = store.getState();
  ok(store.update({ type: 'frame', chartId: 'boosted' }));
  assert.equal(store.getState().canonicalEvent, initial.canonicalEvent);
  near(store.getState().frames.boosted.event[0], 4);
  ok(store.update({ type: 'boost', beta: -.4 }));
  const changed = store.getState();
  assert.notEqual(changed.modelRevision, initial.modelRevision);
  assert.equal(changed.experiment, initial.experiment); assert.equal(changed.canonicalEvent, initial.canonicalEvent);
  near(changed.frames.interval, -16); near(changed.frames.boostedInterval, -16);
  assert.equal(store.update({ type: 'boost', beta: Infinity }).ok, false); assert.equal(store.getState(), changed);
  ok(store.update({ type: 'select', selected: 'departure' })); near(store.getState().frames.interval, 0);
  ok(store.update({ type: 'select', selected: 'arrival' })); assert.equal(store.getState().canonicalEvent, initial.canonicalEvent);
});

test('clock playback compares the same lab-time events in both charts and interpolates accepted samples', () => {
  const store = createSpacetimeStore();
  ok(store.update({ type: 'experiment', speed: -.8, duration: 10, beta: .6, initial: [2, 3, 0, 0] }));
  ok(store.update({ type: 'select', selected: 'departure' }));
  const state = store.getState();
  const p = clockSnapshot(state, .37);
  near(p.elapsed, 3.7);
  near(p.moving.cartesian[0], 5.7); near(p.moving.cartesian[1], .04);
  near(p.stationary.cartesian[0], 5.7); near(p.stationary.cartesian[1], 3);
  near(p.moving.boosted[0], 1.25 * (5.7 - .6 * .04));
  near(p.stationary.boosted[0], 1.25 * (5.7 - .6 * 3));
  near(p.moving.properSeconds, 2.22); near(p.stationary.properSeconds, 3.7);
  near(state.frames.arrivalInterval * .37 ** 2, -(2.22 ** 2));
  assert.deepEqual(clockSnapshot(state, 0).moving.cartesian, [2,3,0,0]);
  assert.deepEqual(clockSnapshot(state, 1).moving.boosted, state.frames.boosted.moving.at(-1));
});
