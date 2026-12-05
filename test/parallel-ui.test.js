import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createParallelView } from '../src/scene/parallelView.js';
import { createDrawnPathView } from '../src/scene/drawnPathView.js';
import { selectParallelPath, transportStatusCopy } from '../src/ui/toolbar.js';
import { genericManifoldInspectorValues } from '../src/ui/formulaPanel.js';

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

test('preset selection captures the requested path before a synchronous P reset', () => {
  const store = selectedStore();
  selectParallelPath(store, 'equator');
  assert.equal(store.getState().parallel.path, 'equator');
  assert.equal(store.getState().point.theta, Math.PI / 2);
  selectParallelPath(store, 'octant');
  assert.equal(store.getState().parallel.path, 'octant');
  selectParallelPath(store, 'octant-reverse');
  assert.equal(store.getState().parallel.path, 'octant-reverse');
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
  assert.equal(transport.acceptedSamples, transport.samples.length);
  assert.ok(transport.initialMetricNorm > 0);
  assert.ok(transport.finalMetricNorm > 0);
  assert.ok(transport.maxAbsoluteNormDrift >= 0);
  assert.ok(transport.relativeNormDrift >= 0);
  assert.ok(transport.maxTangencyResidual < 1e-8);
  assert.ok(transport.pathLength > 0);
  const copy = transportStatusCopy(transport, 'geodesic');
  assert.match(copy.detail, /norm .* →/);
  assert.match(copy.detail, /relative drift/);
  assert.match(copy.detail, /tangency residual/);
  assert.match(copy.detail, /accepted samples/);
  assert.match(copy.detail, /Source: completed/);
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

test('partial source geodesics remain explicitly partial even when transport over accepted samples succeeds', () => {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: 0.2, phi: 0 });
  store.dispatch({ type: 'vector/set', thetaDot: -1, phiDot: 0 });
  store.dispatch({ type: 'geodesic/set', duration: 1 });
  const model = createModelSelector()(store.getState());
  assert.equal(model.trajectory.status, 'chart-boundary');
  const transport = model.parallelTransport;
  assert.equal(transport.transportStatus, 'completed');
  assert.equal(transport.sourcePathStatus, 'chart-boundary');
  assert.equal(transport.completed, false);
  const copy = transportStatusCopy(transport, 'geodesic');
  assert.match(copy.status, /partial source · chart-boundary/);
  assert.doesNotMatch(copy.status, /Path completed/);
  assert.equal(copy.warning, true);
  assert.match(copy.detail, /Source: chart-boundary/);
});

test('closed paths with incomplete holonomy display an unavailable result without formatting null', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'plane' });
  store.dispatch({ type: 'point/coordinates', coordinates: [0.2, 0.3] });
  const model = createModelSelector()(store.getState());
  const unavailable = {
    ...model.parallelTransport,
    closed: true,
    holonomyCompleted: false,
    holonomyStatus: 'capture-incomplete',
    holonomyAngle: null,
    holonomyDegrees: null,
  };
  const copy = transportStatusCopy(unavailable, 'drawn');
  assert.match(copy.status, /Holonomy unavailable/i);
  assert.match(copy.status, /capture-incomplete/);
  assert.equal(copy.warning, true);
  const values = genericManifoldInspectorValues({ ...model, parallelTransport: unavailable });
  assert.match(values.holonomy, /Holonomy unavailable for the partial result/);
});

test('drawn path state stores sphere positions, ignores duplicates, and closes into the production transport solver', () => {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: Math.PI / 2, phi: 0 });
  store.dispatch({ type: 'interaction/mode', mode: 'draw' });
  const vertices = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  store.dispatch({ type: 'path/begin', position: vertices[0] });
  store.dispatch({ type: 'path/append', position: [1, 0, 0] });
  assert.equal(store.getState().drawnPath.points.length, 1, 'duplicate captured position is ignored');
  store.dispatch({ type: 'path/append', position: vertices[1] });
  store.dispatch({ type: 'path/append', position: vertices[2] });
  store.dispatch({ type: 'path/end' });
  store.dispatch({ type: 'path/close' });
  const state = store.getState();
  assert.equal(state.parallel.path, 'drawn');
  assert.equal(state.drawnPath.status, 'finished');
  assert.equal(state.drawnPath.closed, true);
  assert.equal(state.drawnPath.points.length, 4);
  state.drawnPath.points.forEach((point) => assert.ok(Math.abs(Math.hypot(...point) - 1) < 1e-12));
  const model = createModelSelector()(state);
  assert.equal(model.parallelTransport.status, 'completed');
  assert.equal(model.parallelTransport.closed, true);
  assert.ok(Math.abs(Math.abs(model.parallelTransport.signedArea) - Math.PI / 2) < 1e-8);
  assert.ok(Math.abs(model.parallelTransport.holonomyAngle) > 1);
  assert.match(transportStatusCopy(model.parallelTransport, 'drawn').detail, /Signed area/);
});

test('drawn path rejects off-sphere positions without destroying the captured path', () => {
  const store = createStore();
  store.dispatch({ type: 'path/begin', position: [1, 0, 0] });
  const valid = store.getState().drawnPath;
  store.dispatch({ type: 'path/append', position: [2, 0, 0] });
  assert.equal(store.getState().drawnPath, valid);
  assert.match(store.getState().interaction.message, /sphere/);
  store.dispatch({ type: 'path/finish' });
  assert.equal(store.getState().drawnPath.points.length, 1);
  assert.match(store.getState().interaction.message, /two points/);
});

test('drawn path view renders captured positions and respects the display layer', () => {
  const store = createStore();
  store.dispatch({ type: 'path/begin', position: [1, 0, 0] });
  store.dispatch({ type: 'path/append', position: [0, 1, 0] });
  store.dispatch({ type: 'path/end' });
  const view = createDrawnPathView();
  view.update(store.getState());
  assert.equal(view.group.visible, true);
  assert.equal(view.line.geometry.drawRange.count, 2);
  const positions = view.line.geometry.attributes.position;
  assert.ok(Math.abs(Math.hypot(positions.getX(1), positions.getY(1), positions.getZ(1)) - 1.004) < 1e-6);
  store.dispatch({ type: 'display/set', key: 'drawnPath', value: false });
  view.update(store.getState());
  assert.equal(view.group.visible, false);
  view.line.geometry.dispose();
  view.line.material.dispose();
});

test('radius edits scale captured sphere positions so drawn paths remain on the current sphere', () => {
  const store = createStore();
  store.dispatch({ type: 'point/set', theta: Math.PI / 2, phi: 0 });
  store.dispatch({ type: 'path/begin', position: [1, 0, 0] });
  store.dispatch({ type: 'path/append', position: [0, 1, 0] });
  store.dispatch({ type: 'path/end' });
  store.dispatch({ type: 'geometry/radius', radius: 2 });
  store.dispatch({ type: 'path/finish' });
  const state = store.getState();
  state.drawnPath.points.forEach((point) => assert.ok(Math.abs(Math.hypot(...point) - 2) < 1e-12));
  const transport = createModelSelector()(state).parallelTransport;
  assert.equal(transport.status, 'completed');
  assert.ok(Math.abs(transport.initialNormSquared - 1) < 1e-8);
  assert.ok(Math.abs(transport.pathLength - Math.PI) < 1e-8);
});

test('equator, latitude and octant presets calculate signed area and holonomy from geometry', () => {
  const store = selectedStore();
  store.dispatch({ type: 'parallel/path', path: 'equator' });
  const equator = createModelSelector()(store.getState()).parallelTransport;
  assert.ok(Math.abs(Math.abs(equator.signedArea) - 2 * Math.PI) < 1e-9);
  assert.ok(Math.abs(equator.holonomyAngle) < 1e-8);
  assert.ok(Math.abs(equator.holonomyDifferenceModuloTwoPi) < 1e-8);

  store.dispatch({ type: 'parallel/path', path: 'octant' });
  const octant = createModelSelector()(store.getState()).parallelTransport;
  assert.ok(Math.abs(octant.solidAngle - Math.PI / 2) < 1e-10);
  assert.ok(Math.abs(octant.areaOverRadiusSquared - Math.PI / 2) < 1e-10);
  assert.ok(octant.holonomyAngle > 0);
  assert.ok(Math.abs(octant.holonomyDifferenceModuloTwoPi) < 1e-3);

  store.dispatch({ type: 'parallel/path', path: 'octant-reverse' });
  const reversed = createModelSelector()(store.getState()).parallelTransport;
  assert.ok(Math.abs(reversed.solidAngle + Math.PI / 2) < 1e-10);
  assert.ok(reversed.holonomyAngle < 0);
  assert.ok(Math.abs(reversed.holonomyDifferenceModuloTwoPi) < 1e-3);
});

function nearNormDrift(values) {
  const first = values[0];
  values.forEach((value) => assert.ok(Math.abs(value - first) < 2e-5, `${value} should stay near ${first}`));
}
