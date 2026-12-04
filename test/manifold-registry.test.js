import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createManifoldRuntime,
  listManifoldDefinitions,
} from '../src/math/manifolds/index.js';
import { computeRiemannCurvature } from '../src/math/curvatureEngine.js';
import { solveGenericGeodesic } from '../src/math/geodesicEngine.js';
import { solveParallelTransport } from '../src/math/parallelTransport.js';
import { unwrapManifoldCoordinates } from '../src/scene/genericSurfaceScene.js';

const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);

test('v1.3 registry exposes Sphere, Euclidean Plane and Cylinder through one definition API', () => {
  const definitions = listManifoldDefinitions();
  assert.deepEqual(definitions.map((definition) => definition.id).sort(), ['cylinder', 'plane', 'sphere']);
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
