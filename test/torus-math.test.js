import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createManifoldRuntime,
  listManifoldDefinitions,
} from '../src/math/manifolds/index.js';
import { torusManifold } from '../src/math/manifolds/torusManifold.js';
import { unwrapManifoldCoordinates } from '../src/math/manifolds/periodicity.js';
import { computeRiemannCurvature } from '../src/math/curvatureEngine.js';
import {
  genericGeodesicPhaseDerivative,
  solveGenericGeodesic,
} from '../src/math/geodesicEngine.js';
import { determinant, inverseMatrix, matrixMultiply } from '../src/math/matrix.js';
import {
  createPiecewiseLinearManifoldPath,
  metricPathLength,
  metricSpeedSquared,
} from '../src/math/genericPath.js';
import { evaluateGenericHolonomy, metricSignedAngle } from '../src/math/genericHolonomy.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';

const TAU = 2 * Math.PI;
const near = (actual, expected, tolerance, label = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}${actual} should be near ${expected}`);
const vectorNear = (actual, expected, tolerance = 1e-12) => {
  assert.equal(actual.length, expected.length);
  actual.forEach((value, index) => near(value, expected[index], tolerance));
};

function factor(R, r, v) {
  return R + r * Math.cos(v);
}

function metricFormula(R, r, v) {
  const a = factor(R, r, v);
  return [[a * a, 0], [0, r * r]];
}

function inverseMetricFormula(R, r, v) {
  const a = factor(R, r, v);
  return [[1 / (a * a), 0], [0, 1 / (r * r)]];
}

function christoffelFormula(R, r, v) {
  const a = factor(R, r, v);
  return [
    [[0, -r * Math.sin(v) / a], [-r * Math.sin(v) / a, 0]],
    [[a * Math.sin(v) / r, 0], [0, 0]],
  ];
}

function curvatureFormula(R, r, v) {
  return Math.cos(v) / (r * (R + r * Math.cos(v)));
}

function modTwoPi(angle) {
  return ((angle % TAU) + TAU + Math.PI) % TAU - Math.PI;
}

function angleDifferenceModuloTwoPi(left, right) {
  return Math.abs(modTwoPi(left - right));
}

function metricNormSquared(metric, vector) {
  return vector.reduce((sum, value, i) =>
    sum + value * metric[i].reduce((inner, entry, j) => inner + entry * vector[j], 0), 0);
}

function referenceTorusGeodesic({ initial, velocity, R, r, duration, stepSize = 0.0005 }) {
  const derivative = ([u, v, uDot, vDot]) => {
    const a = factor(R, r, v);
    const uAcceleration = 2 * r * Math.sin(v) / a * uDot * vDot;
    const vAcceleration = -a * Math.sin(v) / r * uDot * uDot;
    return [uDot, vDot, uAcceleration, vAcceleration];
  };
  let state = [...initial, ...velocity];
  let time = 0;
  while (time < duration) {
    const h = Math.min(stepSize, duration - time);
    const k1 = derivative(state);
    const k2 = derivative(state.map((value, i) => value + 0.5 * h * k1[i]));
    const k3 = derivative(state.map((value, i) => value + 0.5 * h * k2[i]));
    const k4 = derivative(state.map((value, i) => value + h * k3[i]));
    state = state.map((value, i) =>
      value + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
    time += h;
  }
  return state;
}

function linearPath(runtime, vertices, times = null) {
  return createPiecewiseLinearManifoldPath({
    samples: vertices.map((coordinates, index) => ({
      time: times ? times[index] : index,
      coordinates,
    })),
    runtime,
  });
}

test('Torus descriptor is registered only for mathematics and preserves production list', () => {
  assert.equal(torusManifold.id, 'torus');
  assert.equal(torusManifold.dimension, 2);
  assert.deepEqual(torusManifold.periodicCoordinates, [true, true]);
  assert.deepEqual(torusManifold.periodicPeriods, [TAU, TAU]);
  const ids = listManifoldDefinitions().map(({ id }) => id);
  assert.ok(ids.includes('torus'));
  assert.ok(ids.includes('saddle'));
  assert.equal(ids.filter((id) => id === 'torus').length, 1);
});

test('Torus parameter validation enforces the standard ring condition R > r > 0', () => {
  for (const parameters of [{ R: 2, r: 0.75 }, { R: 1.5, r: 0.2 }, { R: 4, r: 2.4 }]) {
    const runtime = createManifoldRuntime('torus', parameters);
    assert.equal(runtime.parameters.R, parameters.R);
    assert.equal(runtime.parameters.r, parameters.r);
  }
  for (const parameters of [
    { R: 1, r: 1 }, { R: 1, r: 1.2 }, { R: 0, r: 0.1 },
    { R: -1, r: 0.1 }, { R: 1, r: 0 }, { R: 1, r: -0.5 },
    { R: Number.NaN, r: 0.5 }, { R: 2, r: Infinity },
  ]) {
    assert.throws(() => createManifoldRuntime('torus', parameters), /must be in|greater|finite/i);
  }
  assert.throws(() => createManifoldRuntime('torus', { R: 2, r: 0.5, unknown: 1 }), /Unknown parameter/);
});

test('Torus embedding, Jacobian and inverse embedding satisfy analytic round trips', () => {
  const cases = [
    [0, 0, 2, 0.75],
    [0.4, -0.7, 2, 0.75],
    [TAU + 0.3, -TAU - 0.4, 3, 1.2],
    [40 * TAU + 0.1, -17 * TAU - 0.2, 2, 0.75],
  ];
  for (const [u, v, R, r] of cases) {
    const runtime = createManifoldRuntime('torus', { R, r });
    const position = runtime.embedding([u, v]);
    const a = factor(R, r, v);
    vectorNear(position, [a * Math.cos(u), a * Math.sin(u), r * Math.sin(v)]);
    const raw = runtime.inverseEmbedding(position);
    const recovered = unwrapManifoldCoordinates(runtime, raw, [u, v]);
    vectorNear(recovered, [u, v], 1e-10);
    const basis = runtime.basis([u, v]);
    vectorNear(basis[0], [-a * Math.sin(u), a * Math.cos(u), 0]);
    vectorNear(basis[1], [-r * Math.sin(v) * Math.cos(u), -r * Math.sin(v) * Math.sin(u), r * Math.cos(v)]);
    const normal = cross(basis[0], basis[1]);
    const normalLength = Math.hypot(...normal);
    near(normal[0] / normalLength, Math.cos(u) * Math.cos(v), 1e-12);
    near(normal[1] / normalLength, Math.sin(u) * Math.cos(v), 1e-12);
    near(normal[2] / normalLength, Math.sin(v), 1e-12);
  }
});

test('Torus metric, determinant, inverse and Gram matrix agree analytically', () => {
  const cases = [
    [0, 0, 2, 0.75],
    [0.4, 0.7, 2, 0.75],
    [TAU + 0.1, -TAU + 0.3, 3, 1.1],
    [100 * TAU + 0.2, -50 * TAU + 1.2, 2, 0.75],
  ];
  let maxInverseError = 0;
  for (const [u, v, R, r] of cases) {
    const runtime = createManifoldRuntime('torus', { R, r });
    const point = runtime.point([u, v]);
    const expected = metricFormula(R, r, v);
    const inverse = inverseMetricFormula(R, r, v);
    vectorNear(point.metric.flat(), expected.flat(), 1e-12);
    near(determinant(point.metric), (r * (R + r * Math.cos(v))) ** 2, 2e-12);
    maxInverseError = Math.max(maxInverseError,
      ...point.inverseMetric.flat().map((value, i) => Math.abs(value - inverse[Math.floor(i / 2)][i % 2])));
    vectorNear(matrixMultiply(point.metric, point.inverseMetric).flat(), [1, 0, 0, 1], 1e-12);
    const gram = point.basis.map((left) => point.basis.map((right) =>
      left.reduce((sum, value, i) => sum + value * right[i], 0)));
    vectorNear(gram.flat(), expected.flat(), 1e-12);
    assert.equal(point.kind, 'riemannian');
  }
  assert.ok(maxInverseError < 5e-15, `inverse error ${maxInverseError}`);
});

test('Torus Christoffel symbols match all analytical components and symmetry', () => {
  const cases = [
    [0, 0, 2, 0.75],
    [0.4, 0, 2, 0.75],
    [0.4, Math.PI / 2, 2, 0.75],
    [0.4, Math.PI, 2, 0.75],
    [0.4, 3 * Math.PI / 2, 2, 0.75],
    [TAU + 0.1, -TAU + 0.3, 3, 1.2],
    [1000 * TAU + 0.4, -300 * TAU + 1.1, 2, 0.75],
  ];
  let maxError = 0;
  for (const [u, v, R, r] of cases) {
    const runtime = createManifoldRuntime('torus', { R, r });
    const actual = runtime.christoffel.at([u, v]);
    const expected = christoffelFormula(R, r, v);
    for (let upper = 0; upper < 2; upper += 1) {
      for (let i = 0; i < 2; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          maxError = Math.max(maxError, Math.abs(actual[upper][i][j] - expected[upper][i][j]));
          near(actual[upper][i][j], actual[upper][j][i], 0);
        }
      }
    }
  }
  assert.ok(maxError < 5e-16, `Christoffel error ${maxError}`);
});

test('Torus curvature engine reproduces positive, zero and negative regions', (context) => {
  const R = 2;
  const r = 0.75;
  const cases = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2, -0.8, TAU + 1.2];
  const errors = [];
  for (const v of cases) {
    const runtime = createManifoldRuntime('torus', { R, r });
    const result = computeRiemannCurvature({
      christoffel: runtime.christoffel,
      metric: runtime.metric,
      coordinates: [0.4, v],
      relativeStep: 1e-5,
      periodicCoordinates: runtime.definition.periodicCoordinates,
      periodicPeriods: runtime.definition.periodicPeriods,
    });
    const expected = curvatureFormula(R, r, v);
    errors.push(Math.abs(result.gaussianCurvature - expected));
    assert.ok(result.gaussianCurvature < expected + 2e-9);
    assert.ok(Math.abs(result.gaussianCurvature - expected) < 3e-9);
  }
  near(curvatureFormula(R, r, 0), 1 / (r * (R + r)), 0);
  near(curvatureFormula(R, r, Math.PI), -1 / (r * (R - r)), 0);
  near(curvatureFormula(R, r, Math.PI / 2), 0, 1e-15);
  context.diagnostic(JSON.stringify({ curvatureErrors: errors }));
});

test('Torus curvature is periodic under both independent coordinates and high winding', () => {
  const runtime = createManifoldRuntime('torus', { R: 2, r: 0.75 });
  const cases = [
    [0.3, 1.2],
    [TAU + 0.3, 1.2],
    [0.3, TAU + 1.2],
    [100 * TAU + 0.3, -80 * TAU + 1.2],
    [1000000 * TAU + 0.3, 1000000 * TAU + 1.2],
  ];
  for (const coordinates of cases) {
    const before = [...coordinates];
    const canonicalV = ((coordinates[1] % TAU) + TAU) % TAU;
    const expected = curvatureFormula(2, 0.75, canonicalV);
    const result = computeRiemannCurvature({
      christoffel: runtime.christoffel,
      metric: runtime.metric,
      coordinates,
      relativeStep: 1e-5,
      periodicCoordinates: runtime.definition.periodicCoordinates,
      periodicPeriods: runtime.definition.periodicPeriods,
    });
    near(result.gaussianCurvature, expected, 3e-9);
    assert.deepEqual(coordinates, before);
    assert.deepEqual(result.warnings, []);
  }
});

test('Torus geodesics conserve energy and cyclic momentum across both seams', (context) => {
  const cases = [
    { coordinates: [0, 0], velocity: [0.7, 0], R: 2, r: 0.75, duration: 6 },
    { coordinates: [0, Math.PI], velocity: [0.5, 0.1], R: 2, r: 0.75, duration: 4 },
    { coordinates: [0, Math.PI / 2], velocity: [0.4, 0.4], R: 3, r: 1.2, duration: 4 },
    { coordinates: [0.2, 0], velocity: [0.5, 0.3], R: 2, r: 0.75, duration: 16 },
    { coordinates: [0, 0], velocity: [-0.6, 0.2], R: 2, r: 0.75, duration: 6 },
  ];
  let maxEnergyDrift = 0;
  let maxMomentumDrift = 0;
  for (const { coordinates, velocity, R, r, duration } of cases) {
    const runtime = createManifoldRuntime('torus', { R, r });
    const result = solveGenericGeodesic({
      manifold: runtime,
      initialCoordinates: coordinates,
      initialVelocity: velocity,
      duration,
      stepSize: 0.01,
    });
    assert.equal(result.status, 'completed');
    const first = result.samples[0];
    const initialEnergy = metricNormSquared(runtime.metric.at(first.coordinates).components, first.velocity);
    const initialMomentum = (R + r * Math.cos(first.coordinates[1])) ** 2 * first.velocity[0];
    for (const sample of result.samples) {
      const metric = runtime.metric.at(sample.coordinates).components;
      const energy = metricNormSquared(metric, sample.velocity);
      const momentum = (R + r * Math.cos(sample.coordinates[1])) ** 2 * sample.velocity[0];
      maxEnergyDrift = Math.max(maxEnergyDrift, Math.abs(energy - initialEnergy) / Math.abs(initialEnergy));
      maxMomentumDrift = Math.max(maxMomentumDrift, Math.abs(momentum - initialMomentum) / Math.abs(initialMomentum));
      assert.ok(sample.coordinates.every(Number.isFinite));
      assert.ok(sample.velocity.every(Number.isFinite));
      assert.ok(sample.position.every(Number.isFinite));
    }
  }
  context.diagnostic(JSON.stringify({ maxEnergyDrift, maxMomentumDrift }));
  assert.ok(maxEnergyDrift < 2e-8);
  assert.ok(maxMomentumDrift < 2e-8);
});

test('Torus geodesic errors decrease under independent fourth-order refinement', (context) => {
  const R = 2;
  const r = 0.75;
  const initial = [0.4, -0.3];
  const velocity = [0.7, 0.4];
  const duration = 3;
  const reference = referenceTorusGeodesic({ initial, velocity, R, r, duration }).slice(0, 2);
  const runtime = createManifoldRuntime('torus', { R, r });
  const stepSizes = [0.08, 0.04, 0.02, 0.01];
  const errors = stepSizes.map((stepSize) => {
    const result = solveGenericGeodesic({
      manifold: runtime,
      initialCoordinates: initial,
      initialVelocity: velocity,
      duration,
      stepSize,
    });
    const end = result.samples.at(-1).coordinates;
    return Math.hypot(end[0] - reference[0], end[1] - reference[1]);
  });
  const ratios = errors.slice(1).map((error, index) => errors[index] / error);
  context.diagnostic(JSON.stringify({ stepSizes, errors, ratios, reference }));
  for (let index = 1; index < errors.length; index += 1) {
    assert.ok(errors[index] < errors[index - 1]);
  }
  assert.ok(ratios.slice(1).every((ratio) => ratio > 10));
});

test('Torus geodesic acceleration equals the analytic equations', () => {
  const runtime = createManifoldRuntime('torus', { R: 2, r: 0.75 });
  const coordinates = [0.4, 1.1];
  const velocity = [0.7, -0.3];
  const acceleration = genericGeodesicPhaseDerivative(
    runtime.christoffel,
    [...coordinates, ...velocity],
  ).slice(2);
  const a = factor(2, 0.75, coordinates[1]);
  vectorNear(acceleration, [
    2 * 0.75 * Math.sin(coordinates[1]) / a * velocity[0] * velocity[1],
    -a * Math.sin(coordinates[1]) / 0.75 * velocity[0] ** 2,
  ]);
});

test('Torus parallel transport preserves the metric norm and reverses', (context) => {
  const R = 2;
  const r = 0.75;
  const runtime = createManifoldRuntime('torus', { R, r });
  const duration = 5;
  const curve = (time) => ({
    coordinates: [0.2 + 0.5 * time, 0.1 + 0.35 * time],
    velocity: [0.5, 0.35],
  });
  const initialVector = [0.7, -0.4];
  const forward = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve,
    initialVector,
    duration,
    stepSize: 0.0025,
  });
  const startMetric = runtime.metric.at(curve(0).coordinates).components;
  const initialNorm = metricNormSquared(startMetric, initialVector);
  let maxDrift = 0;
  forward.samples.forEach((sample) => {
    const metric = runtime.metric.at(sample.coordinates).components;
    maxDrift = Math.max(maxDrift,
      Math.abs(metricNormSquared(metric, sample.vector) - initialNorm) / initialNorm);
  });
  const reverse = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => {
      const point = curve(duration - time);
      return { coordinates: point.coordinates, velocity: point.velocity.map((value) => -value) };
    },
    initialVector: forward.samples.at(-1).vector,
    duration,
    stepSize: 0.0025,
  });
  vectorNear(reverse.samples.at(-1).vector, initialVector, 2e-10);
  context.diagnostic(JSON.stringify({ maxTransportNormDrift: maxDrift }));
  assert.ok(maxDrift < 2e-8);
});

test('Torus transport converges under step refinement', (context) => {
  const runtime = createManifoldRuntime('torus', { R: 2, r: 0.75 });
  const duration = 4;
  const curve = (time) => ({
    coordinates: [0.1 + 0.7 * time, -0.2 + 0.3 * time],
    velocity: [0.7, 0.3],
  });
  const initialVector = [0.5, -0.7];
  const reference = solveParallelTransport({
    christoffel: runtime.christoffel, curve, initialVector, duration, stepSize: 0.00125,
  }).samples.at(-1).vector;
  const stepSizes = [0.04, 0.02, 0.01, 0.005];
  const errors = stepSizes.map((stepSize) => {
    const result = solveParallelTransport({
      christoffel: runtime.christoffel, curve, initialVector, duration, stepSize,
    }).samples.at(-1).vector;
    return Math.hypot(result[0] - reference[0], result[1] - reference[1]);
  });
  const ratios = errors.slice(1).map((error, index) => errors[index] / error);
  context.diagnostic(JSON.stringify({ transportStepSizes: stepSizes, errors, ratios }));
  for (let index = 1; index < errors.length; index += 1) assert.ok(errors[index] < errors[index - 1]);
  assert.ok(ratios.slice(1).every((ratio) => ratio > 10));
});

test('Torus metric path length matches major and minor circles and seam paths', (context) => {
  const runtime = createManifoldRuntime('torus', { R: 2, r: 0.75 });
  const major = linearPath(runtime, [[0, 0.4], [TAU, 0.4]]);
  const majorLength = metricPathLength(major, runtime, { subdivisions: 16 });
  near(majorLength, TAU * (2 + 0.75 * Math.cos(0.4)), 2e-12);
  const minor = linearPath(runtime, [[0.3, 0], [0.3, TAU]]);
  const minorLength = metricPathLength(minor, runtime, { subdivisions: 16 });
  near(minorLength, TAU * 0.75, 2e-12);
  const seam = linearPath(runtime, [[TAU - 0.3, -TAU + 0.2], [TAU + 0.3, -TAU - 0.2]]);
  near(metricPathLength(seam, runtime, { subdivisions: 16 }),
    metricPathLength(linearPath(runtime, [[-0.3, 0.2], [0.3, -0.2]]), runtime, { subdivisions: 16 }), 1e-10);
  context.diagnostic(JSON.stringify({ majorLength, minorLength }));
});

test('Torus closure records two winding numbers and generic Holonomy matches analytic loops', (context) => {
  const R = 2;
  const r = 0.75;
  const runtime = createManifoldRuntime('torus', { R, r });
  const major = linearPath(runtime, [[0, 0.4], [TAU, 0.4]]);
  const majorRaw = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => major.at(time),
    initialVector: [1, 0],
    duration: major.end - major.start,
    stepSize: 0.01,
  });
  const majorResult = evaluateGenericHolonomy({ path: major, transportResult: majorRaw, runtime });
  assert.deepEqual(majorResult.windingNumbers, [1, 0]);
  assert.equal(majorResult.holonomyCompleted, true);
  near(angleDifferenceModuloTwoPi(majorResult.holonomyAngle, -2 * Math.PI * Math.sin(0.4)), 0, 2e-8);

  const minor = linearPath(runtime, [[0.3, 0], [0.3, TAU]]);
  const minorRaw = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => minor.at(time),
    initialVector: [1, 0],
    duration: minor.end - minor.start,
    stepSize: 0.01,
  });
  const minorResult = evaluateGenericHolonomy({ path: minor, transportResult: minorRaw, runtime });
  assert.deepEqual(minorResult.windingNumbers, [0, 1]);
  assert.equal(minorResult.holonomyCompleted, true);
  near(angleDifferenceModuloTwoPi(minorResult.holonomyAngle, 0), 0, 2e-8);

  const diagonal = linearPath(runtime, [[0.2, 0.3], [0.2 + 2 * TAU, 0.3 - TAU]]);
  const diagonalResult = evaluateGenericHolonomy({
    path: diagonal,
    transportResult: solveParallelTransport({
      christoffel: runtime.christoffel,
      curve: (time) => diagonal.at(time),
      initialVector: [1, 0],
      duration: diagonal.end - diagonal.start,
      stepSize: 0.01,
    }),
    runtime,
  });
  assert.deepEqual(diagonalResult.windingNumbers, [2, -1]);
  assert.equal(diagonalResult.holonomyCompleted, true);
  context.diagnostic(JSON.stringify({
    majorHolonomy: majorResult.holonomyAngle,
    minorHolonomy: minorResult.holonomyAngle,
  }));
});

test('Torus rejects open, almost-closed and failed transport as holonomy', () => {
  const runtime = createManifoldRuntime('torus', { R: 2, r: 0.75 });
  const open = linearPath(runtime, [[0, 0], [2, 1]]);
  const openResult = evaluateGenericHolonomy({
    path: open,
    transportResult: solveParallelTransport({
      christoffel: runtime.christoffel,
      curve: (time) => open.at(time),
      initialVector: [1, 0],
      duration: open.end - open.start,
      stepSize: 0.01,
    }),
    runtime,
  });
  assert.equal(openResult.holonomyAngle, null);
  assert.equal(openResult.holonomyStatus, 'path-open');

  const almost = linearPath(runtime, [[0, 0], [TAU - 1e-8, 0]]);
  const almostResult = evaluateGenericHolonomy({
    path: almost,
    transportResult: solveParallelTransport({
      christoffel: runtime.christoffel,
      curve: (time) => almost.at(time),
      initialVector: [1, 0],
      duration: almost.end - almost.start,
      stepSize: 0.01,
    }),
    runtime,
  });
  assert.equal(almostResult.holonomyAngle, null);
  assert.equal(almostResult.holonomyStatus, 'path-open');

  const closed = linearPath(runtime, [[0, 0.2], [TAU, 0.2]]);
  const failed = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => closed.at(time),
    initialVector: [1, 0],
    duration: closed.end - closed.start,
    stepSize: 0.01,
    maxSteps: 1,
  });
  const failedResult = evaluateGenericHolonomy({ path: closed, transportResult: failed, runtime });
  assert.equal(failedResult.holonomyAngle, null);
  assert.equal(failedResult.holonomyStatus, 'transport-incomplete');
});

test('Torus Gauss-Bonnet total curvature integrates to zero numerically', (context) => {
  const R = 2;
  const r = 0.75;
  const runtime = createManifoldRuntime('torus', { R, r });
  const n = 72;
  const step = TAU / n;
  let integral = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const u = (i + 0.5) * step;
      const v = (j + 0.5) * step;
      const curvature = computeRiemannCurvature({
        christoffel: runtime.christoffel,
        metric: runtime.metric,
        coordinates: [u, v],
        relativeStep: 1e-5,
        periodicCoordinates: runtime.definition.periodicCoordinates,
        periodicPeriods: runtime.definition.periodicPeriods,
      }).gaussianCurvature;
      integral += curvature * r * (R + r * Math.cos(v)) * step * step;
    }
  }
  context.diagnostic(JSON.stringify({ gaussBonnetResidual: integral }));
  assert.ok(Math.abs(integral) < 2e-8);
});

function cross(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];
}
