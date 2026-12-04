import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCameraGestureController } from '../src/scene/cameraGestures.js';

function harness() {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 0, 10);
  const controls = {
    target: new THREE.Vector3(0, 0, 0),
    minDistance: 2,
    maxDistance: 20,
    update() {},
  };
  return { camera, controls, controller: createCameraGestureController(camera, controls, { smoothing: 1 }) };
}

const distance = ({ camera, controls }) => camera.position.distanceTo(controls.target);

test('two-hand distance moves camera in and out from a fresh baseline without changing target', () => {
  const h = harness();
  const target = h.controls.target.clone();
  h.controller.handle({ kind: 'zoom', phase: 'begin', ratio: 1 });
  h.controller.handle({ kind: 'zoom', phase: 'move', ratio: 2 });
  assert.ok(distance(h) < 10);
  assert.deepEqual(h.controls.target, target);
  h.controller.handle({ kind: 'zoom', phase: 'move', ratio: 0.5 });
  assert.ok(distance(h) > 10);
  h.controller.handle({ kind: 'zoom', phase: 'end' });
  assert.equal(h.controller.active, false);
});

test('zoom dead zone, clamps and new baselines avoid accumulated jumps', () => {
  const h = harness();
  h.controller.handle({ kind: 'zoom', phase: 'begin', ratio: 1 });
  const initial = distance(h);
  h.controller.handle({ kind: 'zoom', phase: 'move', ratio: 1.02 });
  assert.equal(distance(h), initial);
  h.controller.handle({ kind: 'zoom', phase: 'move', ratio: 100 });
  assert.equal(distance(h), h.controls.minDistance);
  h.controller.handle({ kind: 'zoom', phase: 'end' });
  h.controller.handle({ kind: 'zoom', phase: 'begin', ratio: 1 });
  assert.equal(distance(h), h.controls.minDistance);
  h.controller.handle({ kind: 'zoom', phase: 'move', ratio: 0.01 });
  assert.equal(distance(h), h.controls.maxDistance);
});

test('returning hands to the dead zone converges to the original camera distance', () => {
  const h = harness();
  const controller = createCameraGestureController(h.camera, h.controls);
  controller.handle({ kind: 'zoom', phase: 'begin' });
  controller.handle({ kind: 'zoom', phase: 'move', ratio: 2 });
  assert.ok(distance(h) < 9);
  for (let i = 0; i < 70; i++) controller.handle({ kind: 'zoom', phase: 'move', ratio: 1.02 });
  assert.ok(Math.abs(distance(h) - 10) < 1e-10);
});
