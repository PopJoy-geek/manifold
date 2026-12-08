import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createCoordinateSelector } from '../src/app/coordinateModel.js';

const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);

test('manifold switching resets model-specific state and preserves the shared store contract', () => {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: 1, phi: 0.2 });
  store.dispatch({ type: 'manifold/select', id: 'plane' });
  let state = store.getState();
  assert.equal(state.manifoldId, 'plane');
  assert.equal(state.point, null);
  assert.deepEqual(state.vector.components, [0.8, 0.4]);
  assert.equal(state.geometry.type, 'plane');
  store.dispatch({ type: 'point/coordinates', coordinates: [0.5, -0.3] });
  store.dispatch({ type: 'vector/components', components: [1, 0.2] });
  const model = createModelSelector()(store.getState());
  assert.equal(model.manifoldId, 'plane');
  near(model.point.metric[0][0], 1);
  near(model.curvature.gaussianCurvature, 0, 1e-9);
  near(model.trajectory.samples.at(-1).coordinates[1], 0.9, 1e-10);
  assert.equal(createCoordinateSelector(createModelSelector())(store.getState()), null);
  store.dispatch({ type: 'manifold/select', id: 'sphere' });
  state = store.getState();
  assert.equal(state.manifoldId, 'sphere');
  assert.deepEqual(state.vector, { thetaDot: 0.35, phiDot: 0.65 });
});

test('cylinder parameters, periodic geodesics and generic parallel transport share the existing solvers', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'cylinder' });
  store.dispatch({ type: 'geometry/parameter', key: 'radius', value: 2 });
  store.dispatch({ type: 'geometry/parameter', key: 'height', value: 4 });
  store.dispatch({ type: 'point/coordinates', coordinates: [6.4, 0] });
  store.dispatch({ type: 'vector/components', components: [1.2, 0.3] });
  store.dispatch({ type: 'geodesic/set', duration: 1 });
  const model = createModelSelector()(store.getState());
  assert.equal(store.getState().geometry.parameters.radius, 2);
  near(model.point.metric[0][0], 4);
  near(model.curvature.gaussianCurvature, 0, 2e-8);
  assert.equal(model.trajectory.status, 'completed');
  assert.ok(model.trajectory.samples.at(-1).coordinates[0] > 2 * Math.PI);
  near(model.trajectory.diagnostics.maxAbsoluteSpeedSquaredDrift, 0, 1e-7);
  assert.equal(model.parallelTransport.status, 'completed');
  assert.ok(model.parallelTransport.maxAbsoluteNormDrift < 1e-6);
  assert.ok(model.parallelTransport.maxTangencyResidual < 1e-7);
});

test('drawn plane path uses actual coordinates and the shared Christoffel transport', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'plane' });
  store.dispatch({ type: 'point/coordinates', coordinates: [0, 0] });
  store.dispatch({ type: 'path/begin', coordinates: [0, 0], position: [0, 0, 0] });
  store.dispatch({ type: 'path/append', coordinates: [1, 1], position: [1, 1, 0] });
  store.dispatch({ type: 'path/append', coordinates: [2, 0], position: [2, 0, 0] });
  store.dispatch({ type: 'path/end' });
  store.dispatch({ type: 'path/finish' });
  const state = store.getState();
  assert.deepEqual(state.drawnPath.pathCoordinates, [[0, 0], [1, 1], [2, 0]]);
  const transport = createModelSelector()(state).parallelTransport;
  assert.equal(transport.status, 'completed');
  assert.equal(transport.sourcePathStatus, 'completed');
  assert.ok(transport.samples.length > 10);
});

test('manifold-independent Zero vector clears spherical and generic tangent components', () => {
  for (const manifoldId of ['sphere', 'plane', 'cylinder']) {
    const store = createStore();
    if (manifoldId !== 'sphere') store.dispatch({ type: 'manifold/select', id: manifoldId });
    if (manifoldId === 'sphere') {
      store.dispatch({ type: 'point/set', theta: 1.1, phi: 0.2 });
    } else {
      store.dispatch({ type: 'point/coordinates', coordinates: [0.4, 0.3] });
    }
    store.dispatch({ type: 'vector/zero' });
    const model = createModelSelector()(store.getState());
    assert.equal(model.speed, 0);
    assert.equal(model.parallelTransport, null);
    if (manifoldId === 'sphere') {
      assert.deepEqual(store.getState().vector, { thetaDot: 0, phiDot: 0 });
    } else {
      assert.deepEqual(store.getState().vector.components, [0, 0]);
    }
  }
});
