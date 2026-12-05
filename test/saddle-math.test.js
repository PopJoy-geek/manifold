import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createManifoldRuntime,
  listManifoldDefinitions,
} from '../src/math/manifolds/index.js';
import { saddleManifold } from '../src/math/manifolds/saddleManifold.js';
import { computeRiemannCurvature } from '../src/math/curvatureEngine.js';
import {
  genericGeodesicPhaseDerivative,
  solveGenericGeodesic,
} from '../src/math/geodesicEngine.js';
import { determinant, matrixMultiply, symmetricEigenvalues } from '../src/math/matrix.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';

const near = (actual, expected, tolerance, label = '') =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}${actual} should be near ${expected} (+/-${tolerance})`,
  );
const vectorNear = (actual, expected, tolerance, label = '') => {
  assert.equal(actual.length, expected.length);
  actual.forEach((value, index) =>
    near(value, expected[index], tolerance, `${label}[${index}] `));
};

function determinantFormula([u, v], a) {
  return 1 + (u * u + v * v) / (a * a);
}

function inverseMetricFormula([u, v], a) {
  const q = a * a + u * u + v * v;
  return [
    [(a * a + v * v) / q, u * v / q],
    [u * v / q, (a * a + u * u) / q],
  ];
}

function christoffelFormula([u, v], a) {
  const q = a * a + u * u + v * v;
  return [
    [[u / q, 0], [0, -u / q]],
    [[-v / q, 0], [0, v / q]],
  ];
}

function curvatureFormula([u, v], a) {
  const q = a * a + u * u + v * v;
  return -(a * a) / (q * q);
}

function metricNormSquared(metric, vector) {
  return bilinearForm(metric, vector, vector);
}

function bilinearForm(metric, left, right) {
  return left.reduce((sum, value, i) =>
    sum + value * metric[i].reduce((inner, entry, j) => inner + entry * right[j], 0), 0);
}

function metricCompatibilityResidual(runtime, coordinates) {
  const metric = runtime.metric.at(coordinates).components;
  const derivatives = runtime.christoffel.derivatives(coordinates);
  const gamma = runtime.christoffel.at(coordinates);
  let residual = 0;
  for (let k = 0; k < 2; k += 1) {
    for (let i = 0; i < 2; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        let value = derivatives[k][i][j];
        for (let l = 0; l < 2; l += 1) {
          value -= gamma[l][k][i] * metric[l][j];
          value -= gamma[l][k][j] * metric[i][l];
        }
        residual = Math.max(residual, Math.abs(value));
      }
    }
  }
  return residual;
}

function referenceGeodesic({ initial, velocity, a, duration, stepSize = 0.0005 }) {
  const derivative = ([u, v, uDot, vDot]) => {
    const q = a * a + u * u + v * v;
    const uAcceleration = -u / q * (uDot * uDot - vDot * vDot);
    const vAcceleration = -v / q * (vDot * vDot - uDot * uDot);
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

function saddleCurve(time, a) {
  const coordinates = [0.8 + 0.6 * time, -0.5 + 0.35 * time];
  const velocity = [0.6, 0.35];
  const metric = createManifoldRuntime('saddle', { a }).metric.at(coordinates).components;
  return { coordinates, velocity, metric };
}

const maxMatrixError = (left, right) => Math.max(...left.flat().map((value, i) =>
  Math.abs(value - right[Math.floor(i / right.length)][i % right.length])));

test('Saddle descriptor is registered for mathematics without changing the production selector', () => {
  const ids = listManifoldDefinitions().map(({ id }) => id);
  assert.ok(ids.includes('saddle'));
  assert.equal(saddleManifold.id, 'saddle');
  assert.equal(saddleManifold.dimension, 2);
  assert.deepEqual(saddleManifold.periodicCoordinates, [false, false]);
  assert.equal(saddleManifold.domain.unbounded, true);
  assert.equal(saddleManifold.domain.renderWindowIsMathematicalBoundary, false);
  const runtime = createManifoldRuntime('saddle');
  assert.equal(runtime.parameters.a, 1);
  assert.deepEqual(runtime.embedding([2, -1]), [2, -1, 1.5]);
  near(runtime.embedding([2, -1])[2], (4 - 1) / 2, 1e-15);
  vectorNear(runtime.inverseEmbedding([-3.2, 4.1, 7]), [-3.2, 4.1], 0);
  assert.deepEqual(runtime.validateCoordinates([12, -9]), [12, -9]);
  assert.doesNotThrow(() => runtime.validateCoordinates([1e4, -1e4]));
});

test('Saddle metric, determinant, inverse and positive definiteness match analytical formulas', () => {
  const cases = [
    [0, 0, 1],
    [1.3, -0.7, 0.5],
    [-2.4, 3.1, 2],
    [8, -6, 4],
  ];
  for (const [u, v, a] of cases) {
    const runtime = createManifoldRuntime('saddle', { a });
    const metricAt = runtime.metric.at([u, v]);
    const expected = [
      [1 + u * u / (a * a), -u * v / (a * a)],
      [-u * v / (a * a), 1 + v * v / (a * a)],
    ];
    vectorNear(metricAt.components.flat(), expected.flat(), 1e-15, `g(${u},${v},a=${a})`);
    near(metricAt.components[0][1], metricAt.components[1][0], 0);
    near(determinant(metricAt.components), determinantFormula([u, v], a), 2e-15);
    const inverseError = maxMatrixError(metricAt.inverse, inverseMetricFormula([u, v], a));
    assert.ok(inverseError < 5e-15, `inverse error ${inverseError}`);
    const identity = matrixMultiply(metricAt.components, metricAt.inverse);
    vectorNear(identity.flat(), [1, 0, 0, 1], 2e-15);
    assert.equal(metricAt.kind, 'riemannian');
    assert.ok(symmetricEigenvalues(metricAt.components).every((value) => value > 0));
    assert.ok(determinantFormula([u, v], a) > 0);
    const frame = runtime.basis([u, v]);
    const gram = frame.map((left) => frame.map((right) =>
      left.reduce((sum, value, i) => sum + value * right[i], 0)));
    assert.ok(maxMatrixError(gram, metricAt.components) < 5e-15);
    assert.ok(metricCompatibilityResidual(runtime, [u, v]) < 5e-15);
  }
});

test('Saddle Christoffel symbols match all analytical components and lower-index symmetry', () => {
  const cases = [
    [0, 0, 1],
    [1.2, 0, 1],
    [0, -1.7, 1],
    [1.4, -0.9, 0.5],
    [-2.2, 1.8, 2],
  ];
  for (const [u, v, a] of cases) {
    const runtime = createManifoldRuntime('saddle', { a });
    const actual = runtime.christoffel.at([u, v]);
    const expected = christoffelFormula([u, v], a);
    let maxError = 0;
    for (let upper = 0; upper < 2; upper += 1) {
      for (let i = 0; i < 2; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          maxError = Math.max(maxError, Math.abs(actual[upper][i][j] - expected[upper][i][j]));
          near(actual[upper][i][j], actual[upper][j][i], 0);
        }
      }
    }
    assert.ok(maxError < 5e-16, `Christoffel error ${maxError} at (${u},${v}), a=${a}`);
  }
});

test('generic curvature engine returns the negative analytical Saddle curvature', (context) => {
  const cases = [
    [0, 0, 1],
    [1.1, -0.6, 1],
    [-2.3, 1.7, 0.5],
    [4.5, -3.2, 2],
    [100, -50, 1],
    [-1000, 500, 2],
  ];
  const errors = [];
  for (const [u, v, a] of cases) {
    const runtime = createManifoldRuntime('saddle', { a });
    const result = computeRiemannCurvature({
      christoffel: runtime.christoffel,
      metric: runtime.metric,
      coordinates: [u, v],
      relativeStep: 1e-5,
    });
    const expected = curvatureFormula([u, v], a);
    const error = Math.abs(result.gaussianCurvature - expected);
    errors.push(error);
    assert.ok(result.gaussianCurvature < 0);
    assert.ok(error < 2e-10, `curvature error ${error} at (${u},${v}), a=${a}`);
    if (Math.max(Math.abs(u), Math.abs(v)) >= 50) {
      assert.ok(result.warnings.length > 0, 'large-coordinate curvature precision must be disclosed');
    } else {
      assert.deepEqual(result.warnings, []);
    }
  }
  near(curvatureFormula([0, 0], 1), -1, 0);
  const radialCurvatures = [0, 1, 2, 4, 8].map((radius) =>
    curvatureFormula([radius, 0], 1));
  radialCurvatures.forEach((value) => assert.ok(value < 0));
  for (let index = 1; index < radialCurvatures.length; index += 1) {
    assert.ok(radialCurvatures[index] > radialCurvatures[index - 1]);
  }
  context.diagnostic(JSON.stringify({ curvatureErrors: errors }));
});

test('analytical geodesic acceleration equals the generic Christoffel contraction', () => {
  const cases = [
    [[0, 0], [0.7, -0.2], 1],
    [[1.2, -0.8], [0.4, 0.9], 0.5],
    [[-2.1, 1.3], [-0.6, -0.7], 2],
  ];
  for (const [coordinates, velocity, a] of cases) {
    const runtime = createManifoldRuntime('saddle', { a });
    const [u, v] = coordinates;
    const [uDot, vDot] = velocity;
    const q = a * a + u * u + v * v;
    const acceleration = genericGeodesicPhaseDerivative(
      runtime.christoffel,
      [...coordinates, ...velocity],
    ).slice(2);
    const expected = [
      -u / q * (uDot * uDot - vDot * vDot),
      -v / q * (vDot * vDot - uDot * uDot),
    ];
    vectorNear(acceleration, expected, 2e-15);
  }
});

test('generic RK4 Saddle geodesics complete on the unbounded domain and conserve energy approximately', (context) => {
  const cases = [
    [[0, 0], [0.8, -0.3], 1],
    [[1.1, -0.7], [0.5, 0.6], 1],
    [[-1.5, 0.9], [-0.4,  0.7], 0.5],
    [[2.2, 1.6], [0.3, -0.8], 2],
    [[1.4, -1.1], [-0.9, -0.5], 1],
  ];
  let maxRelativeDrift = 0;
  for (const [initialCoordinates, initialVelocity, a] of cases) {
    const runtime = createManifoldRuntime('saddle', { a });
    const result = solveGenericGeodesic({
      manifold: runtime,
      initialCoordinates,
      initialVelocity,
      duration: 1.5,
      stepSize: 0.01,
    });
    assert.equal(result.status, 'completed');
    assert.ok(result.diagnostics.maxRelativeSpeedSquaredDrift < 2e-8);
    maxRelativeDrift = Math.max(maxRelativeDrift, result.diagnostics.maxRelativeSpeedSquaredDrift);
    result.samples.forEach((sample) => {
      assert.ok(sample.coordinates.every(Number.isFinite));
      assert.ok(sample.velocity.every(Number.isFinite));
      assert.ok(sample.position.every(Number.isFinite));
      near(
        sample.position[2],
        (sample.coordinates[0] ** 2 - sample.coordinates[1] ** 2) / (2 * a),
        2e-12,
      );
    });
  }
  context.diagnostic(JSON.stringify({
    maxRelativeSpeedSquaredDrift: maxRelativeDrift,
  }));

  const outsideWindow = solveGenericGeodesic({
    manifold: createManifoldRuntime('saddle', { a: 1 }),
    initialCoordinates: [6, -5],
    initialVelocity: [0.7, 0.4],
    duration: 1,
    stepSize: 0.01,
  });
  assert.equal(outsideWindow.status, 'completed');
  assert.ok(Math.abs(outsideWindow.samples.at(-1).coordinates[0]) > 4);
});

test('Saddle geodesic errors decrease under independent step refinement', (context) => {
  const a = 1.3;
  const initialCoordinates = [1.2, -0.8];
  const initialVelocity = [0.7, 0.4];
  const duration = 2;
  const runtime = createManifoldRuntime('saddle', { a });
  const reference = referenceGeodesic({
    initial: initialCoordinates,
    velocity: initialVelocity,
    a,
    duration,
  }).slice(0, 2);
  const stepSizes = [0.08, 0.04, 0.02, 0.01];
  const errors = stepSizes.map((stepSize) => {
    const result = solveGenericGeodesic({
      manifold: runtime,
      initialCoordinates,
      initialVelocity,
      duration,
      stepSize,
    });
    const end = result.samples.at(-1).coordinates;
    return Math.hypot(end[0] - reference[0], end[1] - reference[1]);
  });
  const ratios = errors.slice(1).map((error, index) => errors[index] / error);
  context.diagnostic(JSON.stringify({ stepSizes, errors, ratios, reference }));
  assert.ok(errors.every((error) => Number.isFinite(error)));
  for (let index = 1; index < errors.length; index += 1) {
    assert.ok(errors[index] < errors[index - 1], `errors did not decrease: ${errors}`);
  }
  assert.ok(ratios.slice(1).every((ratio) => ratio > 10), `RK4 convergence ratios: ${ratios}`);
});

test('Saddle parallel transport preserves the full non-diagonal metric norm', (context) => {
  const initialVector = [0.7, -0.4];
  const duration = 2.5;
  let maxRelativeDrift = 0;
  for (const a of [0.5, 1, 2]) {
    const runtime = createManifoldRuntime('saddle', { a });
    const start = saddleCurve(0, a);
    const initialMetric = start.metric;
    const initialNorm = metricNormSquared(initialMetric, initialVector);
    const result = solveParallelTransport({
      christoffel: runtime.christoffel,
      curve: (time) => saddleCurve(time, a),
      initialVector,
      duration,
      stepSize: 0.005,
    });
    assert.equal(result.status, 'completed');
    const finalPoint = saddleCurve(duration, a);
    const finalNorm = metricNormSquared(finalPoint.metric, result.samples.at(-1).vector);
    const relativeDrift = Math.abs(finalNorm - initialNorm) / Math.abs(initialNorm);
    maxRelativeDrift = Math.max(maxRelativeDrift, relativeDrift);
    assert.ok(relativeDrift < 2e-8, `relative transport norm drift ${relativeDrift}`);
    assert.ok(Math.abs(initialMetric[0][1]) > 0);
  }
  context.diagnostic(JSON.stringify({ maxRelativeTransportNormDrift: maxRelativeDrift }));
});

test('Saddle transport preserves norms for varied points, vectors and path directions', (context) => {
  const cases = [
    { a: 0.5, start: [0, 0], direction: [0.4, -0.2], vector: [1, 0.3] },
    { a: 1, start: [-1.2, 0.8], direction: [0.2, 0.7], vector: [-0.5, 0.9] },
    { a: 2, start: [2, -1], direction: [-0.3, 0.5], vector: [0.2, -1.1] },
    { a: 0.75, start: [0.7, 1.4], direction: [0.6, -0.45], vector: [1.3, -0.2] },
  ];
  const drifts = [];
  for (const { a, start, direction, vector } of cases) {
    const runtime = createManifoldRuntime('saddle', { a });
    const duration = 1.75;
    const initialMetric = runtime.metric.at(start).components;
    const initialNorm = metricNormSquared(initialMetric, vector);
    const result = solveParallelTransport({
      christoffel: runtime.christoffel,
      curve: (time) => ({
        coordinates: start.map((value, i) => value + direction[i] * time),
        velocity: [...direction],
      }),
      initialVector: vector,
      duration,
      stepSize: 0.005,
    });
    assert.equal(result.status, 'completed');
    const endCoordinates = start.map((value, i) => value + direction[i] * duration);
    const endMetric = runtime.metric.at(endCoordinates).components;
    const drift = Math.abs(
      metricNormSquared(endMetric, result.samples.at(-1).vector) - initialNorm,
    ) / Math.abs(initialNorm);
    drifts.push(drift);
    assert.ok(drift < 2e-8, `varied transport relative norm drift ${drift}`);
  }
  context.diagnostic(JSON.stringify({ variedTransportNormDrifts: drifts }));
});

test('Saddle transport convergence and reversed paths use the full metric', (context) => {
  const a = 0.75;
  const runtime = createManifoldRuntime('saddle', { a });
  const duration = 2.5;
  const initialVector = [0.7, -0.4];
  const reference = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => saddleCurve(time, a),
    initialVector,
    duration,
    stepSize: 0.00125,
  });
  const referenceVector = reference.samples.at(-1).vector;
  const stepSizes = [0.04, 0.02, 0.01, 0.005];
  const errors = stepSizes.map((stepSize) => {
    const result = solveParallelTransport({
      christoffel: runtime.christoffel,
      curve: (time) => saddleCurve(time, a),
      initialVector,
      duration,
      stepSize,
    });
    const end = result.samples.at(-1).vector;
    return Math.hypot(end[0] - referenceVector[0], end[1] - referenceVector[1]);
  });
  const ratios = errors.slice(1).map((error, index) => errors[index] / error);
  context.diagnostic(JSON.stringify({ transportStepSizes: stepSizes, errors, ratios }));
  for (let index = 1; index < errors.length; index += 1) {
    assert.ok(errors[index] < errors[index - 1]);
  }
  assert.ok(ratios.slice(1).every((ratio) => ratio > 10), `transport convergence ratios: ${ratios}`);

  const forward = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => saddleCurve(time, a),
    initialVector,
    duration,
    stepSize: 0.0025,
  });
  const finalVector = forward.samples.at(-1).vector;
  const reverse = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => {
      const point = saddleCurve(duration - time, a);
      return { coordinates: point.coordinates, velocity: point.velocity.map((value) => -value) };
    },
    initialVector: finalVector,
    duration,
    stepSize: 0.0025,
  });
  vectorNear(reverse.samples.at(-1).vector, initialVector, 2e-10, 'reverse ');
});

test('Saddle axes are non-orthogonal and metric orthogonality is respected', () => {
  const runtime = createManifoldRuntime('saddle', { a: 0.8 });
  const coordinates = [1.7, -1.2];
  const metric = runtime.metric.at(coordinates).components;
  assert.ok(Math.abs(metric[0][1]) > 0);
  near(metricNormSquared(metric, [1, 0]), metric[0][0], 0);
  near(metricNormSquared(metric, [0, 1]), metric[1][1], 0);
  assert.notEqual(metric[0][1], 0, 'coordinate axes must not be treated as orthogonal');
  const orthogonal = [-metric[0][1] / metric[0][0], 1];
  near(bilinearForm(metric, orthogonal, [1, 0]), 0, 2e-16);
  const euclidean = Math.hypot(0.8, -0.6);
  const metricNorm = Math.sqrt(metricNormSquared(metric, [0.8, -0.6]));
  assert.ok(Math.abs(metricNorm - euclidean) > 1e-3);
});

test('Saddle parameters accept the mathematical range and reject malformed values', () => {
  for (const a of [0.1, 0.25, 0.5, 1, 2, 10]) {
    assert.equal(createManifoldRuntime('saddle', { a }).parameters.a, a);
  }
  for (const a of [0, -1, Number.NaN, Infinity, -Infinity, undefined, '1']) {
    assert.throws(() => createManifoldRuntime('saddle', { a }), /must be in|finite/i);
  }
  assert.throws(() => createManifoldRuntime('saddle', null), /parameters must be an object/);
  assert.throws(() => createManifoldRuntime('saddle', []), /parameters must be an object/);
  assert.throws(() => createManifoldRuntime('saddle', { unknown: 1 }), /Unknown parameter/);
});
