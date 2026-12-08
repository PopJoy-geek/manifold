import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { planeManifold } from '../src/math/manifolds/planeManifold.js';
import { registerManifold } from '../src/math/manifolds/index.js';

registerManifold({
  ...planeManifold, id: 'sheared-plane',
  embedding: ([u, v]) => [u + v, v, 0],
  jacobian: () => [[1, 0, 0], [1, 1, 0]],
  metric: () => [[1, 1], [1, 2]],
});

function initialField(id, components, angle) {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id });
  store.dispatch({ type: 'point/coordinates', coordinates: [0, 0] });
  store.dispatch({ type: 'vector/components', components });
  store.dispatch({ type: 'parallel/set', angle });
  store.dispatch({ type: 'geodesic/set', duration: 0.02 });
  return createModelSelector()(store.getState()).parallelTransport;
}

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} should equal ${b}`);
for (const [id, velocity, angle] of [
  ['plane', [1, 0], 0], ['plane', [1, 0], Math.PI / 2],
  ['plane', [0, 1], Math.PI / 2], ['plane', [1, -1], 0.7],
  ['cylinder', [1, 0], Math.PI / 2], ['cylinder', [0, 1], Math.PI / 2],
  ['cylinder', [-1, 1], 1.2], ['sheared-plane', [1, 0.5], 0.9],
]) {
  test(`unit transport direction on ${id}, v=(${velocity}), angle=${angle}`, () => {
    // Express coordinate components in an independently known oriented orthonormal frame.
    const physical = ([u, v]) => id === 'cylinder' ? [1.2 * u, v]
      : id === 'sheared-plane' ? [u + v, v] : [u, v];
    const t = physical(velocity);
    const [x, y] = t.map(value => value / Math.hypot(...t));
    const field = initialField(id, velocity, angle);
    const [a, b] = physical(field.samples[0].components);
    near(a, Math.cos(angle) * x - Math.sin(angle) * y);
    near(b, Math.cos(angle) * y + Math.sin(angle) * x);
    near(Math.atan2(x * b - y * a, x * a + y * b), angle);
    near(field.initialNormSquared, 1);
    const [wx, wy] = physical(initialField(id, velocity, Math.PI / 2).samples[0].components);
    near(x * wx + y * wy, 0);
    near(x * wy - y * wx, 1);
  });
}
test('a stationary tangent has no transport angle', () => {
  assert.equal(initialField('plane', [0, 0], 1), null);
});
test('the oriented unit-angle construction rejects an indefinite metric', () => {
  registerManifold({ ...planeManifold, id: 'indefinite-test', metric: () => [[1, 0], [0, -1]] });
  assert.throws(() => initialField('indefinite-test', [1, 0], 1), /positive.definite/i);
});
