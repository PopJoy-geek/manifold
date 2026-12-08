import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createMetricKernel } from '../src/math/metricKernel.js';
import { createChristoffelEngine } from '../src/math/christoffelEngine.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';
import { rodriguesRotate } from '../src/math/rodrigues.js';
import { createSphereAtlas } from '../src/math/sphereCharts.js';
import { parallelTransportSpherePath, sampleSphereCurve } from '../src/math/sphereTransport.js';
import { tangentBasis, tangentVelocity } from '../src/math/sphere.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { signedSphericalPolygonArea } from '../src/math/sphericalArea.js';

const near = (actual, expected, tolerance = 1e-7) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);

test('acceptance: metric boundary is dimension-independent and admits Lorentzian geometry', () => {
  const minkowski = [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const classification = createMetricKernel(minkowski).at([0, 0, 0, 0]);
  assert.equal(classification.dimension, 4);
  assert.equal(classification.kind, 'lorentzian');
  assert.throws(() => createMetricKernel([[1, 0], [0, 0]]).at([0, 0]), /degenerate/);
});

test('acceptance: production Christoffel transport matches an independent Rodrigues oracle', () => {
  const radius = 2.2;
  const engine = createChristoffelEngine(([theta]) => [
    [radius ** 2, 0],
    [0, radius ** 2 * Math.sin(theta) ** 2],
  ], { relativeStep: 1e-6, absoluteStep: 1e-7 });
  const duration = 2.1;
  const result = solveParallelTransport({
    christoffel: engine,
    curve: (time) => ({ coordinates: [Math.PI / 2, time / radius], velocity: [0, 1 / radius] }),
    initialVector: [0, 1],
    duration,
    stepSize: 0.002,
  });
  assert.equal(result.status, 'completed');
  const last = result.samples.at(-1);
  const produced = tangentVelocity(radius, ...last.coordinates, ...last.vector);
  const expected = rodriguesRotate(tangentVelocity(radius, Math.PI / 2, 0, 0, 1), [0, 0, 1], duration / radius);
  produced.forEach((value, i) => near(value, expected[i], 2e-7));
});

test('acceptance: sphere atlas crosses both poles and a latitude loop has nonzero holonomy', () => {
  const radius = 1.6;
  const atlas = createSphereAtlas(radius);
  assert.equal(atlas.chartIdForPosition([0, 0, radius]), 'south');
  assert.equal(atlas.chartIdForPosition([0, 0, -radius]), 'north');
  const polePath = sampleSphereCurve({
    radius,
    duration: 2 * Math.PI,
    stepSize: 0.03,
    positionAt: (time) => [radius * Math.sin(time), 0, radius * Math.cos(time)],
    velocityAt: (time) => [radius * Math.cos(time), 0, -radius * Math.sin(time)],
  });
  const poleResult = parallelTransportSpherePath({ radius, samples: polePath, initialAmbientVector: [0, 1, 0] });
  assert.equal(poleResult.status, 'completed');
  assert.deepEqual([...new Set(poleResult.chartIds)].sort(), ['north', 'south']);
  assert.ok(poleResult.samples.every((sample) => sample.coordinates.every(Number.isFinite)));

  const theta = 0.8;
  const latitude = sampleSphereCurve({
    radius,
    duration: 2 * Math.PI,
    stepSize: 0.02,
    positionAt: (time) => [
      radius * Math.sin(theta) * Math.cos(time),
      radius * Math.sin(theta) * Math.sin(time),
      radius * Math.cos(theta),
    ],
    velocityAt: (time) => [
      -radius * Math.sin(theta) * Math.sin(time),
      radius * Math.sin(theta) * Math.cos(time),
      0,
    ],
  });
  const loop = parallelTransportSpherePath({
    radius,
    samples: latitude,
    initialAmbientVector: tangentBasis(radius, theta, 0)[0],
  });
  assert.equal(loop.closed, true);
  near(Math.abs(loop.holonomyAngle), 2 * Math.PI * (1 - Math.cos(theta)), 2e-5);
  assert.ok(Math.abs(loop.holonomyAngle) > 1);
});

test('acceptance: application transport updates preserve the v1.1 geodesic and physical model identity', () => {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: 1.1, phi: 0.3 });
  const select = createModelSelector();
  const initial = select(store.getState());
  store.dispatch({ type: 'parallel/set', angle: 0.4 });
  const angleChanged = select(store.getState());
  assert.equal(angleChanged.point, initial.point);
  assert.equal(angleChanged.trajectory, initial.trajectory);
  store.dispatch({ type: 'parallel/path', path: 'latitude' });
  const pathChanged = select(store.getState());
  assert.equal(pathChanged.trajectory, initial.trajectory);
  assert.equal(pathChanged.parallelTransport.closed, true);
  assert.ok(Math.abs(pathChanged.parallelTransport.holonomyAngle) > 0);
});

test('acceptance: Rodrigues remains isolated from production transport code', async () => {
  const source = await readFile(new URL('../src/math/parallelTransport.js', import.meta.url), 'utf8');
  const sphereSource = await readFile(new URL('../src/math/sphereTransport.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /rodrigues/i);
  assert.doesNotMatch(sphereSource, /rodrigues/i);
});

test('acceptance: positive metric rescaling preserves inertia and Christoffel symbols', () => {
  const base = [[2, 0.4], [0.4, 1.5]];
  const symbols = (scale) => createChristoffelEngine(base.map((row) =>
    row.map((value) => value * scale)), { relativeStep: 1e-6, absoluteStep: 1e-7 })
    .at([0, 0]).flat(2);
  const reference = symbols(1);
  for (const scale of [1e-10, 1e10]) {
    const metric = createMetricKernel(base.map((row) => row.map((value) => value * scale))).at([0, 0]);
    assert.equal(metric.kind, 'riemannian');
    symbols(scale).forEach((value, i) => assert.ok(Math.abs(value - reference[i]) < 2e-7));
  }
});

test('acceptance: octant area and reversed octant orientation are geometric rather than hardcoded', () => {
  const forward = signedSphericalPolygonArea({
    positions: [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]],
  });
  const reverse = signedSphericalPolygonArea({
    positions: [[1, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0]],
  });
  near(forward.solidAngle, Math.PI / 2, 1e-12);
  near(reverse.solidAngle, -Math.PI / 2, 1e-12);
});

test('acceptance: user-drawn sphere positions use the production transport path', () => {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: Math.PI / 2, phi: 0 });
  store.dispatch({ type: 'path/begin', position: [1, 0, 0] });
  store.dispatch({ type: 'path/append', position: [0, 1, 0] });
  store.dispatch({ type: 'path/append', position: [0, 0, 1] });
  store.dispatch({ type: 'path/end' });
  store.dispatch({ type: 'path/close' });
  const transport = createModelSelector()(store.getState()).parallelTransport;
  assert.equal(transport.status, 'completed');
  assert.equal(transport.closed, true);
  assert.equal(transport.sourcePathStatus, 'completed');
  assert.ok(transport.samples.length > 3);
  assert.ok(transport.maxTangencyResidual < 1e-7);
});
