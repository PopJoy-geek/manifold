import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createManifoldRuntime,
  registerManifold,
} from '../src/math/manifolds/index.js';
import { planeManifold } from '../src/math/manifolds/planeManifold.js';
import { createPiecewiseLinearManifoldPath } from '../src/math/genericPath.js';
import {
  assessGenericPathClosure,
  evaluateGenericHolonomy,
  metricSignedAngle,
} from '../src/math/genericHolonomy.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';

const TAU = 2 * Math.PI;
const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected} (+/-${tolerance})`);

const torus = registerManifold({
  ...planeManifold,
  id: 'stage1-generic-holonomy-torus-fixture',
  name: { en: 'Generic holonomy torus fixture', zh: '通用和乐环面测试夹具' },
  metric: ([, phi]) => {
    const factor = 1 + 0.5 * Math.cos(phi);
    return [[factor ** 2, 0], [0, 0.25]];
  },
  metricDerivatives: ([, phi]) => [
    [[0, 0], [0, 0]],
    [[-(1 + 0.5 * Math.cos(phi)) * Math.sin(phi), 0], [0, 0]],
  ],
  periodicCoordinates: [
    { index: 0, id: 'theta', period: TAU },
    { index: 1, id: 'phi', period: TAU },
  ],
  experiments: [],
});

function pathFor(runtime, vertices) {
  return createPiecewiseLinearManifoldPath({
    samples: vertices.map((coordinates, index) => ({ time: index * 10, coordinates })),
    runtime,
  });
}

function transport(path, runtime, initialVector = [1, 0], stepSize = 0.01) {
  return solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => path.at(path.start + time),
    initialVector,
    duration: path.end - path.start,
    stepSize,
  });
}

function smoothTorusLoop(runtime, direction = 1) {
  const start = [0.7, 0.3];
  const radii = [0.6, 0.8];
  const pointAt = (time) => {
    const phase = direction * time;
    return {
      coordinates: [start[0] + radii[0] * Math.cos(phase), start[1] + radii[1] * Math.sin(phase)],
      velocity: [
        -direction * radii[0] * Math.sin(phase),
        direction * radii[1] * Math.cos(phase),
      ],
    };
  };
  return {
    start: 0,
    end: TAU,
    samples: [
      { time: 0, coordinates: pointAt(0).coordinates },
      { time: TAU, coordinates: pointAt(TAU).coordinates },
    ],
    at(time) {
      const bounded = Math.max(0, Math.min(TAU, time));
      const point = pointAt(bounded);
      runtime.validateCoordinates(point.coordinates);
      return point;
    },
  };
}

function evaluate(path, runtime, raw, extras = {}) {
  return evaluateGenericHolonomy({
    path,
    transportResult: raw,
    runtime,
    ...extras,
  });
}

test('metric-aware signed angle is invariant under positive metric rescaling and reverses with vector orientation', () => {
  const angle = Math.PI / 5;
  const metric = [[2, 0.3], [0.3, 1.5]];
  const initial = [1 / Math.sqrt(metric[0][0]), 0];
  const dual = metric.map((row) => row[0] * initial[0] + row[1] * initial[1]);
  const orthogonal = [-dual[1], dual[0]];
  const orthogonalNorm = Math.sqrt(
    orthogonal[0] * (metric[0][0] * orthogonal[0] + metric[0][1] * orthogonal[1])
      + orthogonal[1] * (metric[1][0] * orthogonal[0] + metric[1][1] * orthogonal[1]),
  );
  const second = orthogonal.map((value) => value / orthogonalNorm);
  const final = initial.map((value, i) => Math.cos(angle) * value + Math.sin(angle) * second[i]);
  near(metricSignedAngle(initial, final, metric), angle, 1e-14);
  near(metricSignedAngle(initial, final, metric.map((row) => row.map((value) => 1e10 * value))), angle, 1e-14);
  near(metricSignedAngle(final, initial, metric), -angle, 1e-14);
  assert.throws(() => metricSignedAngle([0, 0], final, metric), /non-null/);
});

test('a physically closed nonperiodic path produces a completed zero holonomy on the Euclidean plane', () => {
  const runtime = createManifoldRuntime('plane');
  const path = pathFor(runtime, [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]);
  const raw = transport(path, runtime, [1, 0], 0.0025);
  const result = evaluate(path, runtime, raw);
  assert.equal(result.pathClosed, true);
  assert.equal(result.sourcePathFullySampled, true);
  assert.equal(result.transportCoversPath, true);
  assert.equal(result.holonomyCompleted, true);
  assert.equal(result.holonomyStatus, 'completed');
  near(result.holonomyAngle, 0, 1e-12);
  assert.deepEqual(result.windingNumbers, [0, 0]);
  near(raw.diagnostics.maxAbsoluteNormSquaredDrift, 0, 1e-12);
});

test('one periodic coordinate closes modulo its period and retains the winding number', () => {
  const runtime = createManifoldRuntime('cylinder', { radius: 1.5, height: 3 });
  const path = pathFor(runtime, [[0.2, 0], [0.2 + TAU, 0], [0.2 + 2 * TAU, 0]]);
  const raw = transport(path, runtime);
  const result = evaluate(path, runtime, raw);
  assert.equal(result.pathClosed, true);
  assert.deepEqual(result.windingNumbers, [2, 0]);
  assert.ok(result.coordinateClosureResidual < 1e-12);
  assert.equal(result.holonomyCompleted, true);
  near(result.holonomyAngle, 0, 1e-12);
});

test('two independent periodic coordinates close with multiple nonzero windings', (context) => {
  const runtime = createManifoldRuntime(torus.id);
  const path = pathFor(runtime, [
    [0.3, -0.2],
    [0.3 + TAU, -0.2 + TAU],
    [0.3 + 2 * TAU, -0.2 - 2 * TAU],
  ]);
  const raw = transport(path, runtime, [1, 0], 0.0025);
  const result = evaluate(path, runtime, raw);
  assert.equal(result.pathClosed, true);
  assert.deepEqual(result.windingNumbers, [2, -2]);
  assert.equal(result.holonomyCompleted, true);
  assert.ok(Number.isFinite(result.holonomyAngle));
  context.diagnostic(JSON.stringify({
    initialNormSquared: raw.samples[0].normSquared,
    finalNormSquared: raw.samples.at(-1).normSquared,
    maxAbsoluteNormSquaredDrift: raw.diagnostics.maxAbsoluteNormSquaredDrift,
  }));
  assert.ok(Math.abs(raw.samples.at(-1).normSquared - raw.samples[0].normSquared)
    / raw.samples[0].normSquared < 2.5e-4);
});

test('open and nearly closed paths never expose a completed holonomy angle', () => {
  const runtime = createManifoldRuntime('cylinder', { radius: 2, height: 3 });
  for (const [end, legacyWouldAccept] of [
    [[TAU - 1e-4, 0], false],
    [[TAU - 1e-8, 0], true],
  ]) {
    const path = pathFor(runtime, [[0, 0], [end[0] * 0.5, 0], end]);
    const raw = transport(path, runtime);
    const result = evaluate(path, runtime, raw);
    assert.equal(raw.status, 'completed');
    assert.equal(result.pathClosed, false);
    assert.equal(result.holonomyCompleted, false);
    assert.equal(result.holonomyStatus, 'path-open');
    assert.equal(result.holonomyAngle, null);
    assert.equal(result.closureDistance < 1e-6, legacyWouldAccept);
  }
});

test('partial capture, incomplete source paths and failed transport suppress holonomy independently', () => {
  const runtime = createManifoldRuntime('plane');
  const path = pathFor(runtime, [[0, 0], [1, 0], [1, 1], [0, 0]]);
  const raw = transport(path, runtime);

  const capture = evaluate(path, runtime, raw, { captureCompleted: false, sourcePathStatus: 'partial-capture' });
  assert.equal(capture.holonomyStatus, 'capture-incomplete');
  assert.equal(capture.captureCompleted, false);
  assert.equal(capture.holonomyAngle, null);

  const source = evaluate(path, runtime, raw, { sourcePathStatus: 'step-limit' });
  assert.equal(source.holonomyStatus, 'source-incomplete');
  assert.equal(source.sourcePathFullySampled, false);
  assert.equal(source.holonomyAngle, null);

  const failedRaw = { ...raw, status: 'step-limit' };
  const failed = evaluate(path, runtime, failedRaw);
  assert.equal(failed.transportCompleted, false);
  assert.equal(failed.holonomyStatus, 'transport-incomplete');
  assert.equal(failed.holonomyAngle, null);
});

test('a missing or nonfinite final transport sample is reported separately and cannot produce holonomy', () => {
  const runtime = createManifoldRuntime('plane');
  const path = pathFor(runtime, [[0, 0], [1, 0], [1, 1], [0, 0]]);
  const raw = transport(path, runtime);
  const samples = raw.samples.map((sample, index) => index === raw.samples.length - 1
    ? { ...sample, vector: [Number.NaN, 0] }
    : sample);
  const result = evaluate(path, runtime, { ...raw, samples });
  assert.equal(result.finalSampleValid, false);
  assert.equal(result.holonomyStatus, 'final-sample-invalid');
  assert.equal(result.holonomyAngle, null);
});

test('a completed-status result that does not reach the path endpoint is still partial', () => {
  const runtime = createManifoldRuntime('plane');
  const path = pathFor(runtime, [[0, 0], [1, 0], [1, 1], [0, 0]]);
  const raw = transport(path, runtime);
  const samples = raw.samples.map((sample, index) => index === raw.samples.length - 1
    ? { ...sample, coordinates: [0.5, 0.5] }
    : sample);
  const result = evaluate(path, runtime, { ...raw, samples });
  assert.equal(result.transportEndpointMatchesPath, false);
  assert.equal(result.transportCoversPath, false);
  assert.equal(result.holonomyStatus, 'transport-partial');
  assert.equal(result.holonomyAngle, null);
});

test('reversing a closed path reverses signed holonomy and refinement converges', (context) => {
  const runtime = createManifoldRuntime(torus.id);
  const forwardPath = smoothTorusLoop(runtime, 1);
  const reversePath = smoothTorusLoop(runtime, -1);
  const coarseAngle = evaluate(forwardPath, runtime, transport(forwardPath, runtime, [1, 0], 0.04)).holonomyAngle;
  const mediumAngle = evaluate(forwardPath, runtime, transport(forwardPath, runtime, [1, 0], 0.02)).holonomyAngle;
  const fineAngle = evaluate(forwardPath, runtime, transport(forwardPath, runtime, [1, 0], 0.01)).holonomyAngle;
  const reverseAngle = evaluate(reversePath, runtime, transport(reversePath, runtime, [1, 0], 0.01)).holonomyAngle;
  const finerReverseAngle = evaluate(
    reversePath,
    runtime,
    transport(reversePath, runtime, [1, 0], 0.0025),
  ).holonomyAngle;
  context.diagnostic(JSON.stringify({ coarseAngle, mediumAngle, fineAngle, reverseAngle, finerReverseAngle }));
  assert.ok(Math.abs(mediumAngle) > 1e-3);
  assert.ok(Math.abs(mediumAngle - fineAngle) <= Math.abs(coarseAngle - fineAngle) + 1e-10);
  assert.ok(reverseAngle < 0);
  near(reverseAngle, -fineAngle, 1e-9);
  near(finerReverseAngle, -fineAngle, 1e-9);
});

test('closure assessment uses local periodic residuals rather than unwrapped coordinate magnitude', () => {
  const runtime = createManifoldRuntime(torus.id);
  const result = assessGenericPathClosure({
    startCoordinates: [100 * TAU + 0.4, -73 * TAU - 0.7],
    endCoordinates: [102 * TAU + 0.4, -71 * TAU - 0.7],
    runtime,
  });
  assert.equal(result.closed, true);
  assert.deepEqual(result.windingNumbers, [2, 2]);
  assert.ok(result.coordinateClosureResidual < 1e-12);
});
