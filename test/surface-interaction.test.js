import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createManifoldRuntime } from '../src/math/manifolds/index.js';
import { manifoldCoordinatesFromRay } from '../src/scene/genericSurfaceScene.js';
import { rotateHandOrbit } from '../src/scene/handOrbit.js';

const near = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);

test('Plane point picking uses the full mathematical plane, not the render window', () => {
  const manifold = createManifoldRuntime('plane');
  const ray = new THREE.Ray(new THREE.Vector3(100, -80, 5), new THREE.Vector3(0, 0, -1));
  const hit = manifoldCoordinatesFromRay(manifold, ray);
  near(hit.coordinates[0], 100);
  near(hit.coordinates[1], -80);
  near(hit.position[2], 0);
});

test('Cylinder picking intersects the infinite cylinder and preserves unwrapped seam coordinates', () => {
  const manifold = createManifoldRuntime('cylinder', { radius: 1.2, height: 3 });
  const highRay = new THREE.Ray(new THREE.Vector3(2, 0, 10), new THREE.Vector3(-1, 0, 0));
  const high = manifoldCoordinatesFromRay(manifold, highRay);
  near(Math.hypot(high.position[0], high.position[1]), 1.2);
  near(high.coordinates[1], 10);
  const theta = -3.1;
  const seamRay = new THREE.Ray(
    new THREE.Vector3(2 * Math.cos(theta), 2 * Math.sin(theta), 4),
    new THREE.Vector3(-Math.cos(theta), -Math.sin(theta), 0),
  );
  const seam = manifoldCoordinatesFromRay(manifold, seamRay, [3.1, 0]);
  near(seam.coordinates[0], theta + 2 * Math.PI);
  near(Math.hypot(...seam.position), Math.hypot(1.2 * Math.cos(theta), 1.2 * Math.sin(theta), 4));
});

test('shared open-palm orbit preserves camera target and distance for Plane and Cylinder', () => {
  for (const manifoldId of ['plane', 'cylinder']) {
    const camera = new THREE.PerspectiveCamera();
    camera.up.set(0, 0, 1);
    camera.position.set(6, -8, 6);
    const controls = {
      target: new THREE.Vector3(0, 0, 0),
      update() {},
    };
    const target = controls.target.clone();
    const radius = camera.position.length();
    rotateHandOrbit(camera, controls, 0.05, 0.02, 1);
    assert.deepEqual(controls.target, target);
    near(camera.position.length(), radius);
    assert.ok(camera.position.toArray().every(Number.isFinite), manifoldId);
  }
});

test('far cylinder rays distinguish a miss, a tangent and the near-side hit', () => {
  const manifold = createManifoldRuntime('cylinder', { radius: 1.2 });
  const cast = (x, y, dx) => manifoldCoordinatesFromRay(manifold,
    new THREE.Ray(new THREE.Vector3(x, y, 0), new THREE.Vector3(dx, 0, 0)));
  assert.equal(cast(1e8, 1.3, -1), null);
  assert.equal(cast(1e8, 1.1, 1), null);
  near(cast(1e8, 1.2, -1).position[0], 0);
  near(cast(1e8, 1.1, -1).position[0], Math.sqrt(1.2 ** 2 - 1.1 ** 2));
  near(cast(0, 0, 1).position[0], 1.2);
});
