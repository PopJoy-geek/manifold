import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import {
  createManifoldRuntime,
  listManifoldDefinitions,
} from '../src/math/manifolds/index.js';
import { unwrapManifoldCoordinates } from '../src/math/manifolds/periodicity.js';
import { createTorusGridGeometry } from '../src/math/torusGeometry.js';

const TAU = 2 * Math.PI;
const near = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);
const vectorNear = (actual, expected, tolerance = 1e-9) => {
  assert.equal(actual.length, expected.length);
  actual.forEach((value, index) => near(value, expected[index], tolerance));
};

test('Torus joins the production registry and all five manifolds remain selectable', () => {
  assert.deepEqual(
    listManifoldDefinitions().map(({ id }) => id).sort(),
    ['cylinder', 'plane', 'saddle', 'sphere', 'torus'],
  );
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'torus' });
  const state = store.getState();
  assert.equal(state.manifoldId, 'torus');
  assert.deepEqual(state.geometry.parameters, { R: 2, r: 0.75 });
  assert.equal(state.point, null);
  assert.deepEqual(state.vector.components, [0.8, 0.4]);
  assert.equal(state.coordinates.chart, 'angular');
});

test('Torus production parameter controls enforce the ring constraint and preserve valid state', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'torus' });
  store.dispatch({ type: 'geometry/parameter', key: 'R', value: 2.5 });
  store.dispatch({ type: 'geometry/parameter', key: 'r', value: 1 });
  assert.deepEqual(store.getState().geometry.parameters, { R: 2.5, r: 1 });
  store.dispatch({ type: 'geometry/parameter', key: 'R', value: 2 });
  store.dispatch({ type: 'geometry/parameter', key: 'r', value: 2.4 });
  assert.equal(store.getState().geometry.parameters.r, 1);
  assert.match(store.getState().interaction.message, /greater/i);
});

test('Torus surface geometry is closed, analytic and updates with R and r', () => {
  const cases = [
    { R: 2, r: 0.75, nu: 12, nv: 8 },
    { R: 3, r: 1.2, nu: 20, nv: 10 },
  ];
  for (const { R, r, nu, nv } of cases) {
    const grid = createTorusGridGeometry({ R, r, nu, nv });
    assert.equal(grid.positions.length / 3, (nu + 1) * (nv + 1));
    assert.equal(grid.normals.length / 3, (nu + 1) * (nv + 1));
    assert.equal(grid.indices.length / 3, nu * nv * 2);
    for (let vertex = 0; vertex < (nu + 1) * (nv + 1); vertex += 1) {
      const i = vertex % (nu + 1);
      const j = Math.floor(vertex / (nu + 1));
      const u = TAU * i / nu;
      const v = TAU * j / nv;
      const a = R + r * Math.cos(v);
      const position = grid.positions.slice(vertex * 3, vertex * 3 + 3);
      vectorNear(position, [a * Math.cos(u), a * Math.sin(u), r * Math.sin(v)]);
      const normal = grid.normals.slice(vertex * 3, vertex * 3 + 3);
      vectorNear(normal, [Math.cos(u) * Math.cos(v), Math.sin(u) * Math.cos(v), Math.sin(v)]);
      near(Math.hypot(...normal), 1);
    }
    for (let face = 0; face < grid.indices.length; face += 3) {
      const [ai, bi, ci] = grid.indices.slice(face, face + 3);
      const p0 = grid.positions.slice(ai * 3, ai * 3 + 3);
      const p1 = grid.positions.slice(bi * 3, bi * 3 + 3);
      const p2 = grid.positions.slice(ci * 3, ci * 3 + 3);
      const edge0 = p1.map((value, k) => value - p0[k]);
      const edge1 = p2.map((value, k) => value - p0[k]);
      const cross = [
        edge0[1] * edge1[2] - edge0[2] * edge1[1],
        edge0[2] * edge1[0] - edge0[0] * edge1[2],
        edge0[0] * edge1[1] - edge0[1] * edge1[0],
      ];
      const normal = grid.normals.slice(ai * 3, ai * 3 + 3);
      assert.ok(cross.reduce((sum, value, k) => sum + value * normal[k], 0) > 0);
    }
  }
  const changed = createTorusGridGeometry({ R: 3, r: 1.2, nu: 12, nv: 8 });
  const baseline = createTorusGridGeometry({ R: 2, r: 0.75, nu: 12, nv: 8 });
  assert.notDeepEqual(changed.positions, baseline.positions);
  assert.throws(() => createTorusGridGeometry({ R: 1, r: 1 }), /R > r/);
});

test('Torus inverse embedding unwraps u and v independently across periodic seams', () => {
  const runtime = createManifoldRuntime('torus', { R: 2, r: 0.75 });
  const cases = [
    { before: [TAU - 0.1, 0], physical: [TAU + 0.1, 0] },
    { before: [0, TAU - 0.1], physical: [0, TAU + 0.1] },
    { before: [TAU - 0.1, -TAU + 0.2], physical: [TAU + 0.1, -TAU - 0.2] },
  ];
  for (const { before, physical } of cases) {
    const raw = runtime.inverseEmbedding(runtime.embedding(physical));
    const recovered = unwrapManifoldCoordinates(runtime, raw, before);
    vectorNear(recovered, physical, 1e-9);
  }
});

test('Torus application model embeds geodesics and transport on the surface', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'torus' });
  store.dispatch({ type: 'point/coordinates', coordinates: [0.4, 1.1] });
  store.dispatch({ type: 'vector/components', components: [0.5, 0.3] });
  store.dispatch({ type: 'geodesic/set', duration: 1 });
  const model = createModelSelector()(store.getState());
  assert.equal(model.manifoldId, 'torus');
  assert.equal(model.trajectory.status, 'completed');
  assert.equal(model.parallelTransport.status, 'completed');
  assert.ok(model.parallelTransport.maxTangencyResidual < 1e-7);
  model.trajectory.samples.forEach((sample) => {
    const a = 2 + 0.75 * Math.cos(sample.coordinates[1]);
    vectorNear(sample.position, [
      a * Math.cos(sample.coordinates[0]),
      a * Math.sin(sample.coordinates[0]),
      0.75 * Math.sin(sample.coordinates[1]),
    ], 1e-10);
  });
});

test('Torus tangent vector uses the embedding differential and metric norm', () => {
  const runtime = createManifoldRuntime('torus', { R: 2, r: 0.75 });
  const coordinates = [0.4, 1.1];
  const components = [0.5, -0.3];
  const a = 2 + 0.75 * Math.cos(coordinates[1]);
  const embedded = runtime.tangentVelocity(coordinates, components);
  vectorNear(embedded, [
    -a * Math.sin(coordinates[0]) * components[0]
      - 0.75 * Math.sin(coordinates[1]) * Math.cos(coordinates[0]) * components[1],
    a * Math.cos(coordinates[0]) * components[0]
      - 0.75 * Math.sin(coordinates[1]) * Math.sin(coordinates[0]) * components[1],
    0.75 * Math.cos(coordinates[1]) * components[1],
  ]);
  const metric = runtime.metric.at(coordinates).components;
  const normSquared = components[0] * metric[0][0] * components[0]
    + components[1] * metric[1][1] * components[1];
  near(normSquared, a * a * components[0] ** 2 + 0.75 ** 2 * components[1] ** 2);
});

test('Torus drawn paths preserve unwrapped coordinates across both seams', () => {
  const store = createStore();
  store.dispatch({ type: 'manifold/select', id: 'torus' });
  store.dispatch({ type: 'point/coordinates', coordinates: [0.3, 0.2] });
  store.dispatch({ type: 'path/begin', coordinates: [TAU - 0.1, -TAU + 0.1] });
  store.dispatch({ type: 'path/append', coordinates: [TAU + 0.1, -TAU - 0.1] });
  store.dispatch({ type: 'path/end' });
  store.dispatch({ type: 'path/finish' });
  const state = store.getState();
  assert.deepEqual(state.drawnPath.pathCoordinates, [
    [TAU - 0.1, -TAU + 0.1],
    [TAU + 0.1, -TAU - 0.1],
  ]);
  const transport = createModelSelector()(state).parallelTransport;
  assert.equal(transport.status, 'completed');
  assert.equal(transport.pathClosed, false);
  assert.equal(transport.holonomyAngle, null);
});
