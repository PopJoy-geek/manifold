import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createManifoldRuntime,
  registerManifold,
} from '../src/math/manifolds/index.js';
import { planeManifold } from '../src/math/manifolds/planeManifold.js';
import {
  createPiecewiseLinearManifoldPath,
  metricPathLength,
  metricSpeedSquared,
} from '../src/math/genericPath.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected} (+/-${tolerance})`);

const variableMetric = registerManifold({
  ...planeManifold,
  id: 'stage1-variable-metric-path-fixture',
  name: { en: 'Variable metric path fixture', zh: '变度量路径测试夹具' },
  metric: ([x]) => [[1 + x * x, 0], [0, 1]],
  metricDerivatives: ([x]) => [
    [[2 * x, 0], [0, 0]],
    [[0, 0], [0, 0]],
  ],
  periodicCoordinates: [],
  experiments: [],
});

function pathFor(runtime, samples) {
  return createPiecewiseLinearManifoldPath({ samples, runtime });
}

test('piecewise-linear path velocity is the derivative of its position for nonuniform segments', () => {
  const runtime = createManifoldRuntime('plane');
  const path = pathFor(runtime, [
    { time: 0, coordinates: [0, 0] },
    { time: 0.2, coordinates: [0.4, 0.2] },
    { time: 1.1, coordinates: [-0.5, 0.9] },
    { time: 2, coordinates: [1, -0.3] },
  ]);
  for (const time of [0.05, 0.15, 0.5, 1.8]) {
    const h = 1e-7;
    const point = path.at(time);
    const plus = path.at(time + h).coordinates;
    const minus = path.at(time - h).coordinates;
    point.coordinates.forEach((_, i) =>
      near(point.velocity[i], (plus[i] - minus[i]) / (2 * h), 2e-8));
  }
});

test('periodic seam path is continuous and reverse direction reverses tangent', () => {
  const runtime = createManifoldRuntime('cylinder', { radius: 1.2, height: 3 });
  const time = 1;
  const seamPath = pathFor(runtime, [
    { time: 0, coordinates: [6.1, 0] },
    { time, coordinates: [6.5, 0.4] },
  ]);
  const reversed = pathFor(runtime, [
    { time: 0, coordinates: [6.5, 0.4] },
    { time, coordinates: [6.1, 0] },
  ]);
  near(seamPath.at(time).velocity[0], 0.4, 1e-12);
  near(reversed.at(0).velocity[0], -0.4, 1e-12);
  near(seamPath.at(0.5).velocity[1], 0.4, 1e-12);
  near(reversed.at(0.5).velocity[1], -0.4, 1e-12);
  seamPath.samples.forEach((sample, i) => {
    const ambient = runtime.embedding(sample.coordinates);
    near(Math.hypot(ambient[0], ambient[1]), 1.2, 1e-12);
  });
});

test('Parallel Transport receives the derivative tangent of the same path', () => {
  const runtime = createManifoldRuntime('cylinder', { radius: 1.2, height: 3 });
  const path = pathFor(runtime, [
    { time: 0, coordinates: [0.2, 0] },
    { time: 0.7, coordinates: [0.8, 0.3] },
    { time: 1.3, coordinates: [1.4, 0.5] },
  ]);
  const atStart = path.at(path.start);
  const speed = Math.sqrt(metricSpeedSquared(runtime, atStart.coordinates, atStart.velocity));
  const tangent = atStart.velocity.map((value) => value / speed);
  const result = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => path.at(path.start + time),
    initialVector: tangent,
    duration: path.end - path.start,
    stepSize: 0.01,
  });
  assert.equal(result.status, 'completed');
  near(result.samples[0].velocity[0], atStart.velocity[0], 1e-12);
  near(result.samples[0].velocity[1], atStart.velocity[1], 1e-12);
});

test('metric path length integrates a variable metric instead of coordinate distance', () => {
  const runtime = createManifoldRuntime(variableMetric.id);
  const samples = [
    { time: 0, coordinates: [0, 0] },
    { time: 0.2, coordinates: [0.1, 0] },
    { time: 0.8, coordinates: [0.4, 0] },
    { time: 1, coordinates: [1, 0] },
  ];
  const path = pathFor(runtime, samples);
  const numerical = metricPathLength(path, runtime, { subdivisions: 16 });
  const analytic = 0.5 * (Math.sqrt(2) + Math.asinh(1));
  near(numerical, analytic, 1e-8);
  assert.ok(Math.abs(numerical - 1) > 0.1);
  const reversed = pathFor(runtime, samples.slice().reverse().map((sample, index) => ({
    time: index,
    coordinates: sample.coordinates,
  })));
  near(metricPathLength(reversed, runtime, { subdivisions: 16 }), numerical, 1e-12);
});

test('closing a path adds only the closing segment and preserves periodic length', () => {
  const runtime = createManifoldRuntime(variableMetric.id);
  const open = pathFor(runtime, [
    { time: 0, coordinates: [0, 0] },
    { time: 1, coordinates: [1, 0] },
    { time: 2, coordinates: [1, 1] },
  ]);
  const closed = pathFor(runtime, [
    { time: 0, coordinates: [0, 0] },
    { time: 1, coordinates: [1, 0] },
    { time: 2, coordinates: [1, 1] },
    { time: 3, coordinates: [0, 0] },
  ]);
  const openLength = metricPathLength(open, runtime);
  const closedLength = metricPathLength(closed, runtime);
  const closingLength = metricPathLength(pathFor(runtime, [
    { time: 0, coordinates: [1, 1] },
    { time: 1, coordinates: [0, 0] },
  ]), runtime);
  near(closedLength, openLength + closingLength, 2e-10);

  const cylinder = createManifoldRuntime('cylinder', { radius: 1.2, height: 3 });
  const seam = pathFor(cylinder, [
    { time: 0, coordinates: [6.2, 0] },
    { time: 1, coordinates: [6.4, 0] },
    { time: 2, coordinates: [6.6, 0] },
  ]);
  near(metricPathLength(seam, cylinder), 1.2 * 0.4, 1e-8);
});
