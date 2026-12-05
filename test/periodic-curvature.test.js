import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createManifoldRuntime,
  registerManifold,
} from '../src/math/manifolds/index.js';
import { planeManifold } from '../src/math/manifolds/planeManifold.js';
import { computeRiemannCurvature } from '../src/math/curvatureEngine.js';

const R = 1;
const r = 0.5;
const period = 2 * Math.PI;
const torusFixture = registerManifold({
  ...planeManifold,
  id: 'stage1-periodic-curvature-fixture',
  name: { en: 'Periodic curvature fixture', zh: '周期曲率测试夹具' },
  metric: ([, phi]) => {
    const factor = R + r * Math.cos(phi);
    return [[factor ** 2, 0], [0, r ** 2]];
  },
  metricDerivatives: ([, phi]) => [
    [[0, 0], [0, 0]],
    [[-2 * (R + r * Math.cos(phi)) * r * Math.sin(phi), 0], [0, 0]],
  ],
  periodicCoordinates: [
    { index: 0, id: 'theta', period },
    { index: 1, id: 'phi', period },
  ],
});

function expectedCurvature(phi) {
  return Math.cos(phi) / (r * (R + r * Math.cos(phi)));
}

function curvatureAt(coordinates, usePeriodicity = true) {
  const runtime = createManifoldRuntime(torusFixture.id);
  return computeRiemannCurvature({
    christoffel: runtime.christoffel,
    metric: runtime.metric,
    coordinates,
    periodicCoordinates: usePeriodicity ? runtime.definition.periodicCoordinates : null,
    periodicPeriods: usePeriodicity ? runtime.definition.periodicPeriods : null,
  });
}

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected} (+/-${tolerance})`);

test('periodic curvature differentiation is independent of unwrapped winding count', () => {
  const cases = [
    0,
    period,
    period + 0.4,
    -0.4,
    period * 100 + 0.4,
    period * 1_000_000 + 0.4,
  ];
  for (const phi of cases) {
    const coordinates = [0.7, phi];
    const before = [...coordinates];
    const result = curvatureAt(coordinates);
    const canonical = ((phi % period) + period) % period;
    near(result.gaussianCurvature, expectedCurvature(canonical), 2e-9);
    assert.deepEqual(coordinates, before);
    assert.deepEqual(result.warnings, []);
  }
});

test('two independent periodic coordinates retain local differentiation steps', () => {
  const result = curvatureAt([period * 1_000_000 + 0.7, -period * 1000 + 0.4]);
  near(result.gaussianCurvature, expectedCurvature(0.4), 2e-9);
  assert.deepEqual(result.warnings, []);
});

test('legacy winding-dependent step reproduces the audit failure mode', (context) => {
  const coordinates = [0.7, period * 1_000_000 + 0.4];
  const legacy = curvatureAt(coordinates, false);
  const fixed = curvatureAt(coordinates, true);
  context.diagnostic(JSON.stringify({
    exact: expectedCurvature(0.4),
    legacy: legacy.gaussianCurvature,
    fixed: fixed.gaussianCurvature,
  }));
  assert.ok(Math.abs(legacy.gaussianCurvature - expectedCurvature(0.4)) > 1e-3);
  near(fixed.gaussianCurvature, expectedCurvature(0.4), 2e-9);
});
