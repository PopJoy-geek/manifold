import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createManifoldRuntime } from '../src/math/manifolds/index.js';
import { manifoldCoordinatesFromRay } from '../src/scene/genericSurfaceScene.js';
import {
  createSaddleGridGeometry,
  nearestSaddleRayIntersection,
  saddleRayParameters,
} from '../src/math/saddleGeometry.js';

const near = (actual, expected, tolerance = 1e-9, label = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}${actual} should be near ${expected}`);

test('Saddle joins the registry and application state through the shared store', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'saddle' });
  let state = store.getState();
  assert.equal(state.manifoldId, 'saddle');
  assert.deepEqual(state.geometry.parameters, { a: 1 });
  assert.equal(state.point, null);
  assert.deepEqual(state.vector.components, [0.8, 0.4]);
  assert.equal(state.coordinates.chart, 'graph');
  store.dispatch({ type: 'point/coordinates', coordinates: [1.2, -0.8] });
  store.dispatch({ type: 'geometry/parameter', key: 'a', value: 2 });
  state = store.getState();
  assert.equal(state.geometry.parameters.a, 2);
  assert.deepEqual(state.point.coordinates, [1.2, -0.8]);
  store.dispatch({ type: 'geometry/parameter', key: 'a', value: 0 });
  assert.equal(store.getState().geometry.parameters.a, 2);
  assert.match(store.getState().interaction.message, /between/);
});

test('Saddle ray intersection finds one, two, zero and degenerate intersections', () => {
  const one = nearestSaddleRayIntersection([3, 0, 10], [0, 0, -1], 1);
  near(one.time, 5.5);
  vectorNear(one.position, [3, 0, 4.5]);
  const two = saddleRayParameters([-1, 1, -1.5], [1, 0, 1], 1);
  assert.deepEqual(two.map((value) => Number(value.toPrecision(12))), [1, 3]);
  const none = saddleRayParameters([0, 0, 5], [0, 1, -0.2], 1);
  assert.deepEqual(none, []);
  const tangent = saddleRayParameters([0, 0, -0.5], [1, 0, 1], 1);
  assert.equal(tangent.length, 1);
  near(tangent[0], 1);
  assert.throws(() => saddleRayParameters([0, 0, 0], [Number.NaN, 0, 1], 1));
  assert.throws(() => saddleRayParameters([0, 0, 0], [0, 0, 1], -1));
});

test('Saddle ray integration recovers the nearest visible chart point', () => {
  const runtime = createManifoldRuntime('saddle', { a: 1 });
  const ray = new THREE.Ray(new THREE.Vector3(-1, 1, -1.5), new THREE.Vector3(1, 0, 1).normalize());
  const hit = manifoldCoordinatesFromRay(runtime, ray);
  vectorNear(hit.coordinates, [0, 1]);
  vectorNear(hit.position, [0, 1, -0.5]);
});

test('Saddle surface grid has analytic positions, normals and consistent winding', () => {
  const grid = createSaddleGridGeometry({ a: 1, u0: -2, u1: 2, v0: -2, v1: 2, nu: 4, nv: 3 });
  assert.equal(grid.positions.length / 3, (4 + 1) * (3 + 1));
  for (let index = 0; index < grid.positions.length; index += 3) {
    const [u, v, z] = grid.positions.slice(index, index + 3);
    near(z, (u * u - v * v) / 2);
    const [nx, ny, nz] = grid.normals.slice(index, index + 3);
    near(Math.hypot(nx, ny, nz), 1, 1e-12);
    near(nx / nz, -u);
    near(ny / nz, v);
  }
  for (let index = 0; index < grid.indices.length; index += 3) {
    const [a, b, c] = grid.indices.slice(index, index + 3);
    const p0 = grid.positions.slice(a * 3, a * 3 + 3);
    const p1 = grid.positions.slice(b * 3, b * 3 + 3);
    const p2 = grid.positions.slice(c * 3, c * 3 + 3);
    const u = p1.map((value, i) => value - p0[i]);
    const v = p2.map((value, i) => value - p0[i]);
    const normal = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const vertexNormal = grid.normals.slice(a * 3, a * 3 + 3);
    assert.ok(normal.reduce((sum, value, i) => sum + value * vertexNormal[i], 0) > 0);
  }
});

test('Saddle tangent plane and embedded vectors use the non-orthogonal coordinate basis', () => {
  const runtime = createManifoldRuntime('saddle', { a: 0.75 });
  const coordinates = [1.2, -0.8];
  const point = runtime.point(coordinates);
  const basis = point.basis;
  const normal = cross(basis[0], basis[1]);
  const normalLength = Math.hypot(...normal);
  near(normal.reduce((sum, value, i) => sum + value * basis[0][i], 0) / normalLength, 0, 1e-12);
  near(normal.reduce((sum, value, i) => sum + value * basis[1][i], 0) / normalLength, 0, 1e-12);
  assert.notEqual(point.metric[0][1], 0);
  const components = [0.4, 0.6];
  const embedded = runtime.tangentVelocity(coordinates, components);
  vectorNear(embedded, [0.4, 0.6, (1.2 * 0.4 - (-0.8) * 0.6) / 0.75]);
  const metricNorm = components.reduce((sum, value, i) =>
    sum + value * point.metric[i].reduce((inner, entry, j) => inner + entry * components[j], 0), 0);
  assert.ok(Math.abs(Math.sqrt(metricNorm) - Math.hypot(...components)) > 1e-4);
});

test('Saddle application model runs geodesic and transport through the shared engines', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'saddle' });
  store.dispatch({ type: 'point/coordinates', coordinates: [0.7, -0.5] });
  store.dispatch({ type: 'vector/components', components: [0.5, 0.3] });
  store.dispatch({ type: 'geodesic/set', duration: 1 });
  const model = createModelSelector()(store.getState());
  assert.equal(model.manifoldId, 'saddle');
  assert.equal(model.trajectory.status, 'completed');
  assert.ok(model.curvature.gaussianCurvature < 0);
  assert.equal(model.parallelTransport.status, 'completed');
  assert.ok(model.parallelTransport.maxTangencyResidual < 1e-7);
  model.trajectory.samples.forEach((sample) => {
    near(sample.position[2], (sample.coordinates[0] ** 2 - sample.coordinates[1] ** 2) / 2, 2e-12);
  });
});

function vectorNear(actual, expected, tolerance = 1e-9) {
  assert.equal(actual.length, expected.length);
  actual.forEach((value, index) => near(value, expected[index], tolerance));
}

function cross(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];
}
