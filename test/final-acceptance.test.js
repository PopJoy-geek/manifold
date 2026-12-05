import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { metricSignedAngle } from '../src/math/genericHolonomy.js';
import { createEquatorLoopSamples, parallelTransportSpherePath } from '../src/math/sphereTransport.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';
import { inspectorValues } from '../src/ui/formulaPanel.js';

test('torus transport around a drawn rectangle agrees with its oriented curvature integral', () => {
  const store = createStore();
  const vertices = [[0, 0.23], [1.1, 0.23], [1.1, 0.81], [0, 0.81]];
  store.dispatch({ type: 'manifold/select', id: 'torus' });
  store.dispatch({ type: 'point/coordinates', coordinates: vertices[0] });
  for (const [i, coordinates] of vertices.entries()) {
    store.dispatch({ type: i ? 'path/append' : 'path/begin', coordinates });
  }
  store.dispatch({ type: 'path/close' });
  const result = createModelSelector()(store.getState()).parallelTransport;
  const expected = 1.1 * (Math.sin(0.81) - Math.sin(0.23));
  assert.ok(result.holonomyCompleted);
  assert.ok(Math.abs(result.holonomyAngle - expected) < 1e-8);
  assert.ok(result.relativeNormDrift < 1e-8);
});

test('signed metric angle is independent of vector magnitude at extreme finite scales', () => {
  for (const scale of [1e90, 1e-90, 1e200, 1e-200]) {
    assert.ok(Math.abs(metricSignedAngle([scale, 0], [scale, scale], [[1, 0], [0, 1]]) - Math.PI / 4) < 1e-14);
  }
});

test('a closed prefix of an incomplete sphere source provides no final holonomy or area comparison', () => {
  const result = parallelTransportSpherePath({
    radius: 1, samples: createEquatorLoopSamples({ radius: 1 }),
    initialAmbientVector: [0, 0, 1], sourcePathStatus: 'step-limit',
  });
  assert.equal(result.closed, true);
  assert.equal(result.completed, false);
  assert.equal(result.holonomyAngle, null);
  assert.equal(result.signedArea, null);
  assert.equal(result.holonomyDifferenceModuloTwoPi, null);
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: 1, phi: 0 });
  const model = createModelSelector()(store.getState());
  const fields = inspectorValues({ ...model, parallelTransport: result }, 1);
  assert.match(fields.holonomy, /unavailable/i);
});

test('transport rejects nonfinite metric diagnostics at the last accepted time', () => {
  const result = solveParallelTransport({
    christoffel: { at: () => [[[0]]], metric: { at: ([x]) => ({ components: [[x < 0.5 ? 1 : 1e308]] }) } },
    curve: t => ({ coordinates: [t], velocity: [1] }),
    initialVector: [2], duration: 1, stepSize: 0.25,
  });
  assert.equal(result.status, 'numerical-failure');
  assert.equal(result.diagnostics.integratedDuration, 0.25);
  assert.equal(result.samples.at(-1).time, 0.25);
});

test('reject an unevaluable saddle point before replacing the last valid selection', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'saddle' });
  store.dispatch({ type: 'point/coordinates', coordinates: [1, 0] });
  store.dispatch({ type: 'point/coordinates', coordinates: [1e170, 2] });
  assert.deepEqual(store.getState().point.coordinates, [1, 0]);
});

test('horizontal saddle ray with symmetric roots picks the positive intersection', async () => {
  const { saddleRayParameters } = await import('../src/math/saddleGeometry.js');
  assert.deepEqual(saddleRayParameters([0, 0, 2], [1, 0, 0], 1), [2]);
});

test('each drawn saddle sample reports speed in the metric at that sample', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'saddle' });
  store.dispatch({ type: 'point/coordinates', coordinates: [0, 0] });
  store.dispatch({ type: 'path/begin', coordinates: [0, 0] });
  store.dispatch({ type: 'path/append', coordinates: [1, 0] });
  store.dispatch({ type: 'path/finish' });
  const { renderedPathSamples } = createModelSelector()(store.getState()).parallelTransport;
  for (const sample of renderedPathSamples) {
    assert.ok(Math.abs(sample.speedSquared - Math.hypot(...sample.ambientVelocity) ** 2) < 1e-12);
  }
});

test('a nonzero null tangent has absolute energy drift but no relative baseline', async () => {
  const { createManifoldRuntime } = await import('../src/math/manifolds/index.js');
  const { solveGenericGeodesic } = await import('../src/math/geodesicEngine.js');
  const flat = createManifoldRuntime('plane');
  const manifold = { ...flat, metric: { at: () => ({ components: [[1, 0], [0, -1]] }) } };
  const { diagnostics } = solveGenericGeodesic({
    manifold, initialCoordinates: [0, 0], initialVelocity: [1, 1], duration: 1,
  });
  assert.equal(diagnostics.initialSpeedSquared, 0);
  assert.equal(diagnostics.maxAbsoluteSpeedSquaredDrift, 0);
  assert.equal(diagnostics.maxRelativeSpeedSquaredDrift, null);
});
