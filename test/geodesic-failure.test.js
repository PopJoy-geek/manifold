import test from 'node:test';
import assert from 'node:assert/strict';
import { createManifoldRuntime } from '../src/math/manifolds/index.js';
import { solveGenericGeodesic } from '../src/math/geodesicEngine.js';

const plane = createManifoldRuntime('plane');
const solve = (manifold, overrides) => solveGenericGeodesic({
  manifold, initialCoordinates: [0, 0], initialVelocity: [1, 0],
  duration: 1, stepSize: 0.25, ...overrides,
});

test('overflow at t=0 returns numerical failure without accepting a sample', () => {
  const result = solve(plane, { initialVelocity: [1e155, 0] });
  assert.equal(result.status, 'numerical-failure');
  assert.equal(result.samples.length, 0);
  assert.equal(result.diagnostics.steps, 0);
  assert.equal(result.diagnostics.integratedDuration, 0);
  assert.equal(result.diagnostics.initialSpeedSquared, null);
});

for (const [label, override] of [
  ['position', { embedding: q => q[0] >= 0.5 ? [Infinity, 0, 0] : plane.embedding(q) }],
  ['ambient velocity', { tangentVelocity: (q, v) => q[0] >= 0.5 ? [0, NaN, 0] : plane.tangentVelocity(q, v) }],
  ['metric', { metric: { at: q => q[0] >= 0.5 ? { components: [[Infinity, 0], [0, 1]] } : plane.metric.at(q) } }],
  ['acceleration', { christoffel: { at: q => q[0] >= 0.5 ? [[[Infinity, 0], [0, 0]], [[0, 0], [0, 0]]] : plane.christoffel.at(q) } }],
]) {
  test(`invalid candidate ${label} preserves last accepted time and diagnostics`, () => {
    const result = solve({ ...plane, ...override });
    assert.equal(result.status, 'numerical-failure');
    assert.equal(result.diagnostics.steps, 1);
    assert.equal(result.samples.at(-1).time, 0.25);
    assert.equal(result.diagnostics.integratedDuration, 0.25);
    assert.ok(Object.values(result.diagnostics).every(Number.isFinite));
  });
}
test('a true chart boundary still has its own stop status', () => {
  const result = solve({ ...plane, validateCoordinates(q) {
    if (q[0] >= 0.5) throw new RangeError('Outside test domain');
    return plane.validateCoordinates(q);
  } });
  assert.equal(result.status, 'domain-boundary');
  assert.equal(result.diagnostics.integratedDuration, 0.25);
});
