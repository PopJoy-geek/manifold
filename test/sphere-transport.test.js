import test from 'node:test';
import assert from 'node:assert/strict';
import { createSphereAtlas } from '../src/math/sphereCharts.js';
import {
  parallelTransportSpherePath,
  sampleSphereCurve,
} from '../src/math/sphereTransport.js';
import { tangentBasis, spherePosition } from '../src/math/sphere.js';
import { rodriguesRotate } from '../src/math/rodrigues.js';

const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);
const vectorNear = (actual, expected, tolerance = 1e-7) => {
  actual.forEach((value, i) => near(value, expected[i], tolerance));
};

test('overlapping stereographic sphere charts cover opposite coordinate singularities', () => {
  const radius = 2;
  const atlas = createSphereAtlas(radius);
  const points = [
    { theta: 1e-7, phi: 0.3, chart: 'south' },
    { theta: Math.PI / 2, phi: 4.2, chart: 'south' },
    { theta: Math.PI - 1e-7, phi: 5.1, chart: 'north' },
  ];
  assert.throws(() => atlas.chart('north').fromSpherical(points[0]), /north pole/);
  assert.throws(() => atlas.chart('south').fromSpherical(points[2]), /south pole/);
  for (const point of points) {
    const coordinates = atlas.chart(point.chart).fromSpherical(point);
    const position = atlas.chart(point.chart).toPosition(coordinates);
    spherePosition(radius, point.theta, point.phi).forEach((value, i) => near(position[i], value, 2e-7));
    assert.equal(atlas.chartIdForPosition(position), point.chart);
  }
  const overlapPoint = { theta: Math.PI / 2 + 0.1, phi: 1 };
  const south = atlas.chart('south');
  const north = atlas.chart('north');
  const sphericalPosition = spherePosition(radius, overlapPoint.theta, overlapPoint.phi);
  const southCoordinates = south.fromPosition(sphericalPosition);
  const northCoordinates = north.fromPosition(sphericalPosition);
  const crossing = atlas.transition('south', 'north', southCoordinates);
  crossing.coordinates.forEach((value, i) => near(value, northCoordinates[i], 2e-7));
  const vector = [0.2, -0.3];
  const ambient = south.ambientVector(southCoordinates, vector);
  const transformed = atlas.transitionVector('south', 'north', southCoordinates, vector);
  north.ambientVector(transformed.coordinates, transformed.vector).forEach((value, i) =>
    near(value, ambient[i], 2e-7));
});

test('chart-aware transport crosses both sphere poles without singular coordinates', () => {
  const radius = 1.7;
  const path = sampleSphereCurve({
    radius,
    duration: 2 * Math.PI,
    stepSize: 0.04,
    positionAt: (time) => [radius * Math.sin(time), 0, radius * Math.cos(time)],
    velocityAt: (time) => [radius * Math.cos(time), 0, -radius * Math.sin(time)],
  });
  const result = parallelTransportSpherePath({
    radius,
    samples: path,
    initialAmbientVector: [0, 1, 0],
    stepSize: 0.01,
  });
  assert.equal(result.status, 'completed');
  assert.deepEqual([...new Set(result.chartIds)].sort(), ['north', 'south']);
  assert.ok(result.transitions.length >= 2);
  result.samples.forEach((sample) => {
    assert.ok(sample.coordinates.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...sample.position) - radius) < 2e-8);
  });
  vectorNear(result.finalVector, [0, 1, 0], 2e-7);
  assert.equal(result.closed, true);
  near(result.holonomyAngle, 0, 2e-7);
});

test('closed equator geodesic preserves a transported vector with zero holonomy', () => {
  const radius = 2.3;
  const path = sampleSphereCurve({
    radius,
    duration: 2 * Math.PI,
    stepSize: 0.03,
    positionAt: (time) => [radius * Math.cos(time), radius * Math.sin(time), 0],
    velocityAt: (time) => [-radius * Math.sin(time), radius * Math.cos(time), 0],
  });
  const result = parallelTransportSpherePath({
    radius,
    samples: path,
    initialAmbientVector: [0, 1, 0],
    stepSize: 0.01,
  });
  assert.equal(result.status, 'completed');
  assert.equal(result.closed, true);
  vectorNear(result.finalVector, [0, 1, 0], 5e-7);
  near(result.holonomyAngle, 0, 5e-7);
  near(result.pathLength, 2 * Math.PI * radius, 2e-5);
});

test('parallel transport around a latitude circle produces its curvature holonomy', () => {
  const radius = 2;
  const theta = Math.PI / 3;
  const path = sampleSphereCurve({
    radius,
    duration: 2 * Math.PI,
    stepSize: 0.02,
    positionAt: (time) => [
      radius * Math.sin(theta) * Math.cos(time),
      radius * Math.sin(theta) * Math.sin(time),
      radius * Math.cos(theta),
    ],
    velocityAt: (time) => [
      -radius * Math.sin(theta) * Math.sin(time),
      radius * Math.sin(theta) * Math.cos(time),
      0,
    ],
  });
  const initialVector = tangentBasis(radius, theta, 0)[0];
  const result = parallelTransportSpherePath({
    radius,
    samples: path,
    initialAmbientVector: initialVector,
    stepSize: 0.005,
  });
  assert.equal(result.status, 'completed');
  assert.equal(result.closed, true);
  const expected = 2 * Math.PI * (1 - Math.cos(theta));
  near(Math.abs(result.holonomyAngle), expected, 2e-5);
  const expectedAmbient = rodriguesRotate(initialVector, spherePosition(radius, theta, 0), result.holonomyAngle);
  vectorNear(result.finalVector, expectedAmbient, 5e-6);
});

test('open paths report transported endpoint data but no fabricated holonomy', () => {
  const radius = 1;
  const path = sampleSphereCurve({
    radius,
    duration: 0.7,
    stepSize: 0.02,
    positionAt: (time) => [Math.cos(time), Math.sin(time), 0],
    velocityAt: (time) => [-Math.sin(time), Math.cos(time), 0],
  });
  const result = parallelTransportSpherePath({
    radius,
    samples: path,
    initialAmbientVector: [0, 1, 0],
    stepSize: 0.01,
  });
  assert.equal(result.status, 'completed');
  assert.equal(result.closed, false);
  assert.equal(result.holonomyAngle, null);
  assert.equal(result.holonomyDegrees, null);
  assert.ok(result.finalVector.every(Number.isFinite));
  assert.ok(result.closureDistance > 0);
});
