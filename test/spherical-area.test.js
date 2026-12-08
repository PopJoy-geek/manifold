import test from 'node:test';
import assert from 'node:assert/strict';
import {
  angleDifferenceModuloTwoPi,
  signedSphericalPolygonArea,
  sphericalTriangleSolidAngle,
  wrapSignedAngle,
} from '../src/math/sphericalArea.js';
import { createPiecewiseGeodesicSpherePath, pathLength } from '../src/math/sphereTransport.js';

const near = (actual, expected, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);

test('signed octant triangle has solid angle +pi/2 and reverses to -pi/2', () => {
  const positions = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]];
  const forward = signedSphericalPolygonArea({ positions, radius: 1 });
  near(forward.solidAngle, Math.PI / 2, 1e-14);
  near(forward.signedArea, Math.PI / 2, 1e-14);
  near(forward.areaOverRadiusSquared, Math.PI / 2, 1e-14);
  const reverse = signedSphericalPolygonArea({ positions: positions.slice().reverse(), radius: 1 });
  near(reverse.solidAngle, -Math.PI / 2, 1e-14);
  near(sphericalTriangleSolidAngle([0, 0, 1], [0, 1, 0], [1, 0, 0]), -Math.PI / 2, 1e-14);
});

test('signed area scales as R squared and equator/latitude loops use actual geometry', () => {
  const octant = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]];
  near(signedSphericalPolygonArea({ positions: octant, radius: 2 }).signedArea, 2 * Math.PI, 1e-13);
  const equator = [[2, 0, 0], [0, 2, 0], [-2, 0, 0], [0, -2, 0], [2, 0, 0]];
  near(signedSphericalPolygonArea({ positions: equator, radius: 2 }).signedArea, 8 * Math.PI, 1e-12);
  const theta = 0.8;
  const latitude = Array.from({ length: 257 }, (_, i) => {
    const phi = i * 2 * Math.PI / 256;
    return [
      2 * Math.sin(theta) * Math.cos(phi),
      2 * Math.sin(theta) * Math.sin(phi),
      2 * Math.cos(theta),
    ];
  });
  const area = signedSphericalPolygonArea({ positions: latitude, radius: 2 });
  near(Math.abs(area.solidAngle), 2 * Math.PI * (1 - Math.cos(theta)), 2e-4);
  near(Math.abs(area.signedArea), 8 * Math.PI * (1 - Math.cos(theta)), 2e-3);
});

test('piecewise great-circle path connects captured sphere positions with arc-length time', () => {
  const positions = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]];
  const samples = createPiecewiseGeodesicSpherePath({ radius: 1, positions, subdivisions: 8 });
  assert.equal(samples[0].time, 0);
  near(samples.at(-1).time, 3 * Math.PI / 2, 1e-12);
  near(pathLength(samples), 3 * Math.PI / 2, 1e-12);
  samples.forEach((sample) => {
    near(Math.hypot(...sample.position), 1, 1e-12);
    near(sample.position.reduce((sum, value, i) => sum + value * sample.velocity[i], 0), 0, 1e-12);
  });
});

test('angle wrapping selects the smallest modulo-2pi difference', () => {
  near(wrapSignedAngle(3 * Math.PI / 2), -Math.PI / 2);
  near(angleDifferenceModuloTwoPi(Math.PI / 2, Math.PI / 2 - 2 * Math.PI), 0);
});
