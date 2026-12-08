import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { spherePosition, sphericalCoordinates, tangentVelocity, tangentComponents } from '../src/math/sphere.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createTangentView, VECTOR_DISPLAY_SCALE } from '../src/scene/tangentView.js';
import { createGeodesicView } from '../src/scene/geodesicView.js';

const near = (a, b, tolerance = 1e-10) => assert.ok(Math.abs(a - b) < tolerance, `${a} should be near ${b}`);
function selectedStore() {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: 1.05, phi: 5.3 });
  return store;
}
function disposeObject(object) {
  const geometries = new Set();
  const materials = new Set();
  object.traverse((child) => { if (child.geometry) geometries.add(child.geometry); if (child.material) materials.add(child.material); });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

test('surface picks round-trip the embedding on both hemispheres and across the azimuth seam', () => {
  for (const radius of [0.5, 1, 3]) {
    for (const theta of [0.001, 0.8, Math.PI / 2, 2.6, Math.PI - 0.001]) {
      for (const phi of [-0.001, 0, 1.3, 2 * Math.PI - 0.001]) {
        const p = spherePosition(radius, theta, phi);
        const inverse = sphericalCoordinates(p);
        near(inverse.radius, radius);
        near(inverse.theta, theta);
        spherePosition(inverse.radius, inverse.theta, inverse.phi).forEach((value, i) => near(value, p[i]));
      }
    }
  }
  assert.throws(() => sphericalCoordinates([0, 0, 1]), RangeError);
  assert.throws(() => sphericalCoordinates([0, 0, 0]), RangeError);
});

test('drag-to-vector projection recovers coordinate components and discards normal displacement', () => {
  const radius = 2;
  const theta = 0.65;
  const phi = 5.2;
  const original = [0.4, -0.7];
  const velocity = tangentVelocity(radius, theta, phi, ...original);
  const radial = spherePosition(radius, theta, phi);
  const displaced = velocity.map((value, i) => value + 3 * radial[i]);
  tangentComponents(radius, theta, phi, displaced).forEach((value, i) => near(value, original[i]));
});

test('new laboratory has no fabricated point, then computes trajectory from selected state', () => {
  const store = createStore();
  const select = createModelSelector();
  assert.equal(select(store.getState()), null);
  store.dispatch({ type: 'point/set', theta: 1.05, phi: -0.3 });
  const state = store.getState();
  const model = select(state);
  near(state.point.phi, 2 * Math.PI - 0.3);
  assert.equal(model.trajectory.status, 'completed');
  assert.deepEqual(model.trajectory.samples[0].position, model.point.position);
  assert.deepEqual(model.trajectory.samples[0].velocity, model.velocity);
  const first = model;
  store.dispatch({ type: 'vector/set', thetaDot: -0.3, phiDot: 0.2 });
  const changed = select(store.getState());
  assert.notEqual(changed, first);
  assert.deepEqual(changed.point.position, first.point.position);
  assert.notDeepEqual(changed.trajectory.samples.at(-1).position, first.trajectory.samples.at(-1).position);
});

test('camera, message and visibility updates reuse derived mathematics', () => {
  const store = selectedStore();
  const select = createModelSelector();
  const model = select(store.getState());
  for (const command of [{ type: 'camera/status', status: 'Orbiting / zooming' }, { type: 'camera/preset', preset: 'Top' }, { type: 'display/set', key: 'geodesic', value: false }, { type: 'interaction/message', message: 'Testing' }]) {
    store.dispatch(command);
    assert.equal(select(store.getState()), model);
  }
  store.dispatch({ type: 'geodesic/set', duration: 2 });
  assert.notEqual(select(store.getState()), model);
});

test('view reset preserves the mathematical experiment; lab reset clears it', () => {
  const store = selectedStore();
  store.dispatch({ type: 'vector/set', thetaDot: 0, phiDot: 1 });
  store.dispatch({ type: 'display/set', key: 'geodesic', value: false });
  const before = store.getState();
  store.dispatch({ type: 'view/reset' });
  assert.equal(store.getState().point, before.point);
  assert.equal(store.getState().vector, before.vector);
  assert.equal(store.getState().display.geodesic, true);
  store.dispatch({ type: 'lab/reset' });
  assert.equal(store.getState().point, null);
  assert.deepEqual(store.getState().vector, { thetaDot: 0.35, phiDot: 0.65 });
  assert.equal(store.getState().interaction.mode, 'orbit');
});

test('invalid edits retain the last valid mathematical state with a visible reason', () => {
  const store = selectedStore();
  const before = store.getState();
  for (const command of [{ type: 'point/set', theta: 0, phi: 1 }, { type: 'point/set', theta: 1, phi: NaN }, { type: 'vector/set', thetaDot: 3, phiDot: 1 }, { type: 'vector/set', thetaDot: 0, phiDot: NaN }, { type: 'geodesic/set', duration: -1 }, { type: 'geodesic/set', duration: 21 }]) {
    store.dispatch(command);
    assert.equal(store.getState().point, before.point);
    assert.equal(store.getState().vector, before.vector);
    assert.equal(store.getState().geodesic, before.geodesic);
    assert.ok(store.getState().interaction.message.length > 10);
  }
  store.dispatch({ type: 'point/clear' });
  store.dispatch({ type: 'vector/set', thetaDot: 1, phiDot: 1 });
  assert.equal(store.getState().point, null);
  assert.match(store.getState().interaction.message, /Select a point/);
});

test('nested scene dispatch cannot give UI subscribers an inconsistent snapshot', () => {
  const store = createStore();
  const received = [];
  store.subscribe((state, command) => {
    if (command.type === 'view/reset') store.dispatch({ type: 'camera/status', status: 'Ready' });
  });
  store.subscribe((state, command) => received.push([command.type, state.camera.status]));
  store.dispatch({ type: 'view/reset' });
  assert.deepEqual(received, [['view/reset', 'Initializing'], ['camera/status', 'Ready']]);
});

test('tangent plane passes through P; vector handle encodes the true velocity at the documented scale', () => {
  const store = selectedStore();
  const model = createModelSelector()(store.getState());
  const view = createTangentView(1);
  view.update(model, store.getState().display);
  view.group.updateMatrixWorld(true);
  const p = new THREE.Vector3(...model.point.position);
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(view.plane.quaternion);
  near(normal.dot(p), 1);
  for (const coordinates of [[0.2, 0.3, 0], [-0.5, 0.2, 0], [0, 0, 0]]) {
    const vertex = view.plane.localToWorld(new THREE.Vector3(...coordinates));
    near(vertex.sub(p).dot(normal), 0);
  }
  const displacement = view.handle.position.clone().sub(p);
  near(displacement.dot(normal), 0);
  model.velocity.forEach((value, i) => near(displacement.getComponent(i), value * VECTOR_DISPLAY_SCALE));
  view.update(null, store.getState().display);
  assert.equal(view.group.visible, false);
  disposeObject(view.group);
});

test('path renders actual RK4 samples, retains partial-solver status, and frees replaced geometry', () => {
  const store = selectedStore();
  const select = createModelSelector();
  const view = createGeodesicView();
  const model = select(store.getState());
  view.update(model, true);
  assert.equal(view.line.visible, true);
  const positions = view.line.geometry.attributes.instanceStart;
  assert.equal(positions.count, model.trajectory.samples.length - 1);
  for (const i of [0, 7, positions.count - 1]) {
    const actual = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    model.trajectory.samples[i].position.forEach((value, j) => near(actual[j], value * 1.004, 1e-6));
  }
  const ends = view.line.geometry.attributes.instanceEnd;
  const last = ends.count - 1;
  const actualLast = [ends.getX(last), ends.getY(last), ends.getZ(last)];
  model.trajectory.samples.at(-1).position.forEach((value, j) => near(actualLast[j], value * 1.004, 1e-6));
  let disposed = false;
  view.line.geometry.addEventListener('dispose', () => { disposed = true; });
  store.dispatch({ type: 'point/set', theta: 0.2, phi: 0 });
  store.dispatch({ type: 'vector/set', thetaDot: -1, phiDot: 0 });
  const partial = select(store.getState());
  assert.equal(partial.trajectory.status, 'chart-boundary');
  view.update(partial, true);
  assert.equal(disposed, true);
  assert.equal(view.line.geometry.attributes.instanceStart.count, partial.trajectory.samples.length - 1);
  store.dispatch({ type: 'vector/set', thetaDot: 0, phiDot: 0 });
  view.update(select(store.getState()), true);
  assert.equal(view.line.visible, false);
  store.dispatch({ type: 'point/clear' });
  view.update(select(store.getState()), true);
  assert.equal(view.line.visible, false);
  disposeObject(view.line);
});
