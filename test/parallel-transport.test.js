import test from 'node:test';
import assert from 'node:assert/strict';
import { createChristoffelEngine } from '../src/math/christoffelEngine.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';
import { rodriguesRotate } from '../src/math/rodrigues.js';
import { tangentVelocity } from '../src/math/sphere.js';

const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);
const vectorNear = (actual, expected, tolerance = 1e-8) => {
  assert.equal(actual.length, expected.length);
  actual.forEach((value, i) => near(value, expected[i], tolerance));
};

test('generic transport is constant along a straight Euclidean curve', () => {
  const christoffel = createChristoffelEngine(([x, y]) => [[1 + x * 0, y * 0], [0, 1]]);
  const result = solveParallelTransport({
    christoffel,
    curve: (time) => ({
      coordinates: [0.2 + 0.3 * time, -0.4 + 0.1 * time],
      velocity: [0.3, 0.1],
    }),
    initialVector: [2, -0.5],
    duration: 3,
    stepSize: 0.03,
  });
  assert.equal(result.status, 'completed');
  assert.equal(result.diagnostics.steps, 100);
  result.samples.forEach((sample) => vectorNear(sample.vector, [2, -0.5], 1e-12));
  near(result.diagnostics.maxAbsoluteNormSquaredDrift, 0, 1e-12);
});

test('generic Christoffel transport supports a four-dimensional Lorentzian geometry', () => {
  const minkowski = [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const christoffel = createChristoffelEngine(minkowski);
  const initialVector = [1.3, -0.4, 0.2, 2];
  const result = solveParallelTransport({
    christoffel,
    curve: (time) => ({
      coordinates: [0.4 + time, 0.2, -1 + 0.1 * time, 2],
      velocity: [1, 0, 0.1, 0],
    }),
    initialVector,
    duration: 2,
    stepSize: 0.05,
  });
  assert.equal(result.status, 'completed');
  result.samples.forEach((sample) => vectorNear(sample.vector, initialVector, 1e-12));
  const expectedNormSquared = -(initialVector[0] ** 2)
    + initialVector[1] ** 2 + initialVector[2] ** 2 + initialVector[3] ** 2;
  near(result.samples.at(-1).normSquared, expectedNormSquared, 1e-12);
});

test('Christoffel transport along a sphere great circle agrees with independent Rodrigues rotation', () => {
  const radius = 2;
  const sphericalMetric = ([theta]) => [
    [radius ** 2, 0],
    [0, radius ** 2 * Math.sin(theta) ** 2],
  ];
  const christoffel = createChristoffelEngine(sphericalMetric, { relativeStep: 1e-6, absoluteStep: 1e-7 });
  const duration = 2.4;
  const result = solveParallelTransport({
    christoffel,
    curve: (time) => ({
      coordinates: [Math.PI / 2, time / radius],
      velocity: [0, 1 / radius],
    }),
    initialVector: [0, 1],
    duration,
    stepSize: 0.002,
  });
  assert.equal(result.status, 'completed');
  const initialAmbient = tangentVelocity(radius, Math.PI / 2, 0, 0, 1);
  for (const sample of result.samples) {
    const ambient = tangentVelocity(radius, sample.coordinates[0], sample.coordinates[1], ...sample.vector);
    const expected = rodriguesRotate(initialAmbient, [0, 0, 1], sample.time / radius);
    vectorNear(ambient, expected, 2e-8);
  }
  near(result.diagnostics.maxAbsoluteNormSquaredDrift, 0, 1e-8);
});

test('Rodrigues validation is independent, preserves length, and rejects a zero axis', () => {
  const original = [0.2, 1.1, -0.7];
  const rotated = rodriguesRotate(original, [0, 0, 1], Math.PI / 2);
  vectorNear(rotated, [-1.1, 0.2, -0.7], 1e-12);
  near(Math.hypot(...rotated), Math.hypot(...original), 1e-12);
  assert.throws(() => rodriguesRotate(original, [0, 0, 0], 1), /nonzero/);
});

test('transport reports zero duration, step limit and invalid curve dimensions explicitly', () => {
  const christoffel = createChristoffelEngine([[1]]);
  const curve = (time) => ({ coordinates: [time], velocity: [1] });
  const zero = solveParallelTransport({ christoffel, curve, initialVector: [2], duration: 0 });
  assert.equal(zero.status, 'completed');
  assert.equal(zero.samples.length, 1);
  const limited = solveParallelTransport({
    christoffel,
    curve,
    initialVector: [2],
    duration: 1,
    stepSize: 0.1,
    maxSteps: 2,
  });
  assert.equal(limited.status, 'step-limit');
  assert.equal(limited.samples.length, 3);
  near(limited.diagnostics.integratedDuration, 0.2);
  assert.throws(() => solveParallelTransport({
    christoffel,
    curve: () => ({ coordinates: [0, 1], velocity: [1] }),
    initialVector: [1],
    duration: 1,
  }), /length 1/);
});
