import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createManifoldRuntime,
  defineManifold,
  getManifoldDefinition,
  listManifoldDefinitions,
} from '../src/math/manifolds/index.js';
import { planeManifold } from '../src/math/manifolds/planeManifold.js';
import { computeRiemannCurvature } from '../src/math/curvatureEngine.js';
import { genericGeodesicPhaseDerivative, solveGenericGeodesic } from '../src/math/geodesicEngine.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';
import { embeddedTransportAngle, unwrapManifoldCoordinates } from '../src/scene/genericSurfaceScene.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';

const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);

test('v1.3 registry exposes Sphere, Euclidean Plane and Cylinder through one definition API', () => {
  const definitions = listManifoldDefinitions();
  assert.deepEqual(definitions.map((definition) => definition.id).sort(), ['cylinder', 'plane', 'saddle', 'sphere', 'torus']);
  definitions.forEach((definition) => {
    assert.equal(definition.dimension, 2);
    assert.ok(definition.metric);
    assert.ok(definition.embedding);
    assert.ok(definition.domain);
  });
});

test('plane runtime has identity metric, zero Christoffel, zero curvature and straight geodesics', () => {
  const manifold = createManifoldRuntime('plane');
  const point = manifold.point([0.3, -0.4]);
  assert.deepEqual(point.metric, [[1, 0], [0, 1]]);
  manifold.christoffel.at([0.3, -0.4]).flat(2).forEach((value) => near(value, 0, 1e-12));
  const curvature = computeRiemannCurvature({
    christoffel: manifold.christoffel,
    metric: manifold.metric,
    coordinates: [0.3, -0.4],
  });
  near(curvature.gaussianCurvature, 0, 1e-9);
  const geodesic = solveGenericGeodesic({
    manifold,
    initialCoordinates: [0.3, -0.4],
    initialVelocity: [1.2, -0.3],
    duration: 2,
    stepSize: 0.02,
  });
  assert.equal(geodesic.status, 'completed');
  const last = geodesic.samples.at(-1);
  near(last.coordinates[0], 2.7, 1e-10);
  near(last.coordinates[1], -1, 1e-10);
  near(geodesic.diagnostics.maxAbsoluteSpeedSquaredDrift, 0, 1e-10);
  const transport = solveParallelTransport({
    christoffel: manifold.christoffel,
    curve: (time) => ({ coordinates: [time, 0.2], velocity: [1, 0] }),
    initialVector: [0.4, -0.7],
    duration: 1,
  });
  transport.samples.forEach((sample) => {
    near(sample.vector[0], 0.4, 1e-12);
    near(sample.vector[1], -0.7, 1e-12);
  });
});

test('cylinder metric and geodesics respect angular periodicity without seam discontinuities', () => {
  const manifold = createManifoldRuntime('cylinder', { radius: 2, height: 3 });
  const point = manifold.point([3.1, 0.2]);
  assert.deepEqual(point.metric, [[4, 0], [0, 1]]);
  manifold.christoffel.at([3.1, 0.2]).flat(2).forEach((value) => near(value, 0, 1e-12));
  const curvature = computeRiemannCurvature({
    christoffel: manifold.christoffel,
    metric: manifold.metric,
    coordinates: [3.1, 0.2],
  });
  near(curvature.gaussianCurvature, 0, 1e-9);
  const geodesic = solveGenericGeodesic({
    manifold,
    initialCoordinates: [3.1, 0],
    initialVelocity: [1.3, 0.4],
    duration: 1,
    stepSize: 0.01,
  });
  assert.equal(geodesic.status, 'completed');
  const last = geodesic.samples.at(-1);
  near(last.coordinates[0], 4.4, 1e-10);
  near(last.coordinates[1], 0.4, 1e-10);
  const wrapped = last.coordinates[0] - 2 * Math.PI;
  const direct = manifold.embedding([wrapped, last.coordinates[1]]);
  last.position.forEach((value, i) => near(value, direct[i], 1e-12));
  near(geodesic.diagnostics.maxAbsoluteSpeedSquaredDrift, 0, 1e-9);
  near(unwrapManifoldCoordinates(manifold, [-3.1, 1], [3.2, 1])[0], 3.1831853071795862, 1e-12);
});

test('shared curvature engine recovers unit sphere Gaussian curvature and sign convention', () => {
  const manifold = createManifoldRuntime('sphere', { radius: 1 });
  const curvature = computeRiemannCurvature({
    christoffel: manifold.christoffel,
    metric: manifold.metric,
    coordinates: [1.1, 0.4],
    relativeStep: 1e-5,
  });
  near(curvature.gaussianCurvature, 1, 3e-7);
  for (let sigma = 0; sigma < 2; sigma += 1) {
    for (let mu = 0; mu < 2; mu += 1) {
      for (let nu = 0; nu < 2; nu += 1) {
        near(curvature.lowered[0][sigma][mu][nu], -curvature.lowered[0][sigma][nu][mu], 2e-7);
      }
    }
  }
});

test('generic Transport dragging angle uses embedded tangent and oriented normal', () => {
  for (const id of ['plane', 'cylinder']) {
    const store = createStore();
    store.dispatch({ type: 'manifold/select', id });
    store.dispatch({ type: 'point/coordinates', coordinates: [0.4, 0.2] });
    store.dispatch({ type: 'vector/components', components: [1, 0.3] });
    store.dispatch({ type: 'geodesic/set', duration: 0.1 });
    const model = createModelSelector()(store.getState());
    near(embeddedTransportAngle(model, model.parallelTransport.initialPathTangent), 0, 1e-12);
    const angle = embeddedTransportAngle(model, model.parallelTransport.samples[0].vector);
    assert.ok(Number.isFinite(angle));
  }
});

test('registry rejects duplicate ids, incomplete definitions, invalid dimensions and parameter ranges', () => {
  assert.throws(() => defineManifold({ ...planeManifold }), /already registered/);
  assert.throws(() => defineManifold({ ...planeManifold, id: 'missing-metric', metric: undefined }), /metric must be a function/);
  assert.throws(() => defineManifold({ ...planeManifold, id: 'bad-dimension', dimension: 0 }), /positive integer/);
  assert.throws(() => defineManifold({
    ...planeManifold,
    id: 'bad-parameters',
    parameterDefinitions: [{ id: 'radius', min: 2, max: 1 }],
    defaultParameters: { radius: 3 },
  }), /min < max/);
  assert.throws(() => createManifoldRuntime('cylinder', { radius: 0.1 }), /must be in/);
  assert.throws(() => createManifoldRuntime('cylinder', { unknown: 1 }), /Unknown parameter/);
});

test('geodesic Christoffel input contract accepts raw arrays and at(coordinates) providers identically', () => {
  const gamma = [[[0, 1], [1, 0]], [[2, 0], [0, 2]]];
  const state = [0.3, -0.2, 0.7, -0.4];
  const provider = { at: (coordinates) => {
    near(coordinates[0], state[0], 1e-15);
    near(coordinates[1], state[1], 1e-15);
    return gamma;
  } };
  assert.deepEqual(genericGeodesicPhaseDerivative(gamma, state), genericGeodesicPhaseDerivative(provider, state));
  assert.throws(() => genericGeodesicPhaseDerivative([[[0, 1]]], state), /shape \[2\]\[2\]\[2\]/);
  assert.throws(() => genericGeodesicPhaseDerivative({}, state), /raw.*array.*at\(coordinates\)/);
  assert.throws(() => genericGeodesicPhaseDerivative([[[0, NaN], [0, 0]], [[0, 0], [0, 0]]], state), /finite/);
});

test('generic geodesic exposes maxStepSize and reports an explicit rejected step configuration', () => {
  const manifold = createManifoldRuntime('plane');
  assert.throws(() => solveGenericGeodesic({
    manifold,
    initialCoordinates: [0, 0],
    initialVelocity: [1, 0],
    duration: 1,
    stepSize: 0.2,
    maxStepSize: 0.1,
  }), /exceeds maxStepSize/);
  const result = solveGenericGeodesic({
    manifold,
    initialCoordinates: [0, 0],
    initialVelocity: [1, 0],
    duration: 0.4,
    stepSize: 0.1,
    maxStepSize: 0.1,
  });
  assert.equal(result.status, 'completed');
  assert.equal(result.diagnostics.stepSize, 0.1);
});

test('registry validates dense periodic-coordinate object declarations and periods', () => {
  const base = (id, periodicCoordinates) => ({
    ...planeManifold,
    id,
    periodicCoordinates,
    experiments: [],
  });
  const empty = defineManifold(base('periodic-empty', []));
  assert.deepEqual(empty.periodicCoordinates, [false, false]);
  assert.deepEqual(empty.periodicPeriods, [null, null]);
  const one = defineManifold(base('periodic-one', [{ index: 0, id: 'theta', period: 2 * Math.PI }]));
  assert.deepEqual(one.periodicCoordinates, [true, false]);
  assert.deepEqual(one.periodicPeriods, [2 * Math.PI, null]);
  const two = defineManifold(base('periodic-two', [
    { index: 0, id: 'u', period: 2 * Math.PI },
    { index: 1, id: 'v', period: 4 },
  ]));
  assert.deepEqual(two.periodicCoordinates, [true, true]);
  assert.deepEqual(two.periodicPeriods, [2 * Math.PI, 4]);

  const sparse = Array(2);
  sparse[0] = { index: 0, period: 1 };
  assert.throws(() => defineManifold(base('periodic-sparse', sparse)), /dense array/);
  assert.throws(() => defineManifold(base('periodic-duplicate-index', [
    { index: 0, period: 1 }, { index: 0, period: 2 },
  ])), /duplicate periodic coordinate index/);
  assert.throws(() => defineManifold(base('periodic-duplicate-id', [
    { index: 0, id: 'same', period: 1 }, { index: 1, id: 'same', period: 2 },
  ])), /duplicate periodic coordinate id/);
  for (const [suffix, index] of [['negative', -1], ['large', 2], ['fraction', 0.5]]) {
    assert.throws(() => defineManifold(base(`periodic-index-${suffix}`, [{ index, period: 1 }])), /index is out of range/);
  }
  for (const period of [NaN, Infinity, 0, -1]) {
    assert.throws(() => defineManifold(base(`periodic-period-${String(period)}`, [{ index: 0, period }])), /positive period/);
  }
  assert.equal(getManifoldDefinition('cylinder').periodicCoordinates[0], true);
  assert.equal(getManifoldDefinition('cylinder').periodicPeriods[0], 2 * Math.PI);
  assert.deepEqual(getManifoldDefinition('sphere').periodicCoordinates, [false, true]);
});
