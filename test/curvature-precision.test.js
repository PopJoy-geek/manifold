import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRiemannCurvature } from '../src/math/curvatureEngine.js';
import { createManifoldRuntime, registerManifold } from '../src/math/manifolds/index.js';
import { planeManifold } from '../src/math/manifolds/planeManifold.js';

const sphere = createManifoldRuntime('sphere');
const at = (coordinates, relativeStep) => computeRiemannCurvature({ ...sphere, coordinates, relativeStep });

test('curvature rejects invalid steps and a collapsed floating-point stencil', () => {
  for (const h of [0, -1e-6, NaN, Infinity, 1e-30]) assert.throws(() => at([1, 0], h), RangeError);
});

test('curvature warns about near-pole tensor disagreement even when scalar K looks accurate', () => {
  const result = at([0.001, 0]);
  assert.ok(Math.abs(result.gaussianCurvature - 1) < 1e-4);
  assert.ok(result.warnings.some(message => /symmetr/i.test(message)));
  assert.ok(result.warnings.some(message => /step/i.test(message)));
});

test('well-conditioned reference metrics give expected curvature without a warning', () => {
  for (const [id, radius, expected] of [['plane', 1, 0], ['cylinder', 2, 0], ['sphere', 2, 0.25]]) {
    const parameters = id === 'plane' ? {} : { radius };
    const result = computeRiemannCurvature({ ...createManifoldRuntime(id, parameters), coordinates: [1.1, 0.4] });
    assert.deepEqual(result.warnings, []);
    assert.ok(Math.abs(result.gaussianCurvature - expected) < 1e-8);
  }
});

test('outer and nested finite differences never evaluate the metric beyond its chart', () => {
  let outside = 0;
  registerManifold({ ...planeManifold, id: 'bounded-test', contains: ([x]) => x > 0,
    metricDerivatives: null,
    metric: ([x]) => { if (x <= 0) outside++; return [[1, 0], [0, 1]]; },
  });
  const runtime = createManifoldRuntime('bounded-test');
  for (const x of [0.2e-6, 1.5e-6]) {
    assert.throws(() => computeRiemannCurvature({ ...runtime, coordinates: [x, 1] }), /domain/i);
  }
  assert.equal(outside, 0);
});
