import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createParallelView } from '../src/scene/parallelView.js';

const selectedStore = () => {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: Math.PI / 3, phi: 0.4 });
  return store;
};

test('parallel angle commands validate, wrap, preserve the physical path and invalidate only the transport model', () => {
  const store = selectedStore();
  const select = createModelSelector();
  const initial = select(store.getState());
  const pathEnd = initial.trajectory.samples.at(-1).position;
  store.dispatch({ type: 'parallel/set', angle: 0.1 });
  const changed = select(store.getState());
  assert.notEqual(changed, initial);
  assert.deepEqual(changed.trajectory.samples.at(-1).position, pathEnd);
  assert.equal(changed.trajectory, initial.trajectory);
  assert.ok(Math.abs(changed.parallelAngle - 0.1) < 1e-12);
  const changedPathDot = changed.parallelTransport.samples[0].vector.reduce((sum, value, i) =>
    sum + value * initial.velocity[i], 0);
  assert.ok(Math.abs(changedPathDot) > 1e-4);
  store.dispatch({ type: 'parallel/set', angle: -Math.PI / 2 });
  assert.ok(Math.abs(store.getState().parallel.angle - 3 * Math.PI / 2) < 1e-12);
  const before = store.getState().parallel;
  store.dispatch({ type: 'parallel/set', angle: NaN });
  assert.equal(store.getState().parallel, before);
  assert.match(store.getState().interaction.message, /finite/);
});

test('parallel field is orthogonal at 90 degrees and retains its metric norm along the accepted path', () => {
  const store = selectedStore();
  const model = createModelSelector()(store.getState());
  const transport = model.parallelTransport;
  assert.equal(transport.status, 'completed');
  assert.ok(transport.samples.length > 2);
  const initial = transport.samples[0];
  const dotPath = initial.vector.reduce((sum, value, i) => sum + value * model.velocity[i], 0);
  assert.ok(Math.abs(dotPath) < 1e-8);
  nearNormDrift(transport.samples.map((sample) => sample.normSquared));
  const view = createParallelView();
  view.update(model, store.getState().display);
  assert.equal(view.group.visible, true);
  assert.equal(view.field.geometry.drawRange.count > 0, true);
  const geometries = new Set();
  const materials = new Set();
  view.group.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) materials.add(object.material);
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
});

test('closed latitude-loop mode exposes nonzero curvature holonomy without changing the geodesic', () => {
  const store = selectedStore();
  const select = createModelSelector();
  const initial = select(store.getState());
  store.dispatch({ type: 'parallel/path', path: 'latitude' });
  const changed = select(store.getState());
  const transport = changed.parallelTransport;
  assert.equal(store.getState().parallel.path, 'latitude');
  assert.equal(transport.closed, true);
  assert.equal(transport.status, 'completed');
  const expected = 2 * Math.PI * (1 - Math.cos(store.getState().point.theta));
  assert.ok(Math.abs(Math.abs(transport.holonomyAngle) - expected) < 3e-5);
  assert.ok(Math.abs(transport.holonomyAngle) > 1);
  assert.equal(changed.trajectory, initial.trajectory);
  store.dispatch({ type: 'parallel/path', path: 'invalid' });
  assert.equal(store.getState().parallel.path, 'latitude');
});

test('zero velocity removes the parallel field and Transport mode returns to Orbit', () => {
  const store = selectedStore();
  store.dispatch({ type: 'interaction/mode', mode: 'transport' });
  store.dispatch({ type: 'vector/set', thetaDot: 0, phiDot: 0 });
  const model = createModelSelector()(store.getState());
  assert.equal(model.parallelTransport, null);
  assert.equal(store.getState().interaction.mode, 'orbit');
  const view = createParallelView();
  view.update(model, store.getState().display);
  assert.equal(view.group.visible, false);
  view.group.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
});

function nearNormDrift(values) {
  const first = values[0];
  values.forEach((value) => assert.ok(Math.abs(value - first) < 2e-5, `${value} should stay near ${first}`));
}
