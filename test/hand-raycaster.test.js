import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bindRaycaster } from '../src/scene/raycaster.js';
import { createTangentView } from '../src/scene/tangentView.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { tangentVelocity } from '../src/math/sphere.js';

function harness(t) {
  const store = createStore(), getModel = createModelSelector();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
  camera.up.set(0, 0, 1); camera.position.set(0, -8, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const controls = { enabled: true, enableDamping: true, update() {} };
  const listeners = new Map();
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 800 }),
    addEventListener: (name, cb) => listeners.set(name, cb), removeEventListener: name => listeners.delete(name),
    setPointerCapture() {}, hasPointerCapture: () => false };
  const tangent = createTangentView(1);
  const unsubscribe = store.subscribe(state => tangent.update(getModel(state), state.display));
  const unbind = bindRaycaster({ canvas, camera, controls, store, getModel, tangent });
  store.dispatch({ type: 'hand/status', status: 'tracking', message: 'Synthetic command test' });
  t.after(() => {
    unbind(); unsubscribe();
    const geometries = new Set(), materials = new Set();
    tangent.group.traverse(o => { if (o.geometry) geometries.add(o.geometry); if (o.material) materials.add(o.material); });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
  });
  const hand = (phase, x = 0.5, y = 0.5) => store.dispatch({ type: 'hand/frame', pointers: [], action: { phase, x, y }, gesture: 'Test', detectedHands: 1 });
  return { store, getModel, camera, controls, hand, listeners };
}

// Only ray/plane math and event routing are exercised here; no WebGL or camera.
// Node has no cancelAnimationFrame, so provide and restore that browser boundary.
const oldCancel = globalThis.cancelAnimationFrame;
globalThis.cancelAnimationFrame = () => {};
test.after(() => { if (oldCancel) globalThis.cancelAnimationFrame = oldCancel; else delete globalThis.cancelAnimationFrame; });

test('hand raycasting picks the current-radius sphere and releases controls on loss/reset', t => {
  const h = harness(t);
  for (const radius of [0.5, 2.5]) {
    h.store.dispatch({ type: 'geometry/radius', radius });
    h.hand('begin');
    assert.equal(h.controls.enabled, false);
    assert.ok(Math.abs(Math.hypot(...h.getModel(h.store.getState()).point.position) - radius) < 1e-10);
    const before = h.store.getState().point;
    h.hand('move', 0.52, 0.5);
    assert.notEqual(h.store.getState().point.phi, before.phi);
    h.hand('end'); assert.equal(h.controls.enabled, true);
  }
  h.hand('begin');
  h.store.dispatch({ type: 'view/reset' }); assert.equal(h.controls.enabled, true);
  h.hand('begin');
  h.store.dispatch({ type: 'hand/status', status: 'off', message: 'Stopped' });
  assert.equal(h.controls.enabled, true);
});

test('hand vector dragging projects the visible tangent plane back to coordinate components', t => {
  const h = harness(t);
  h.store.dispatch({ type: 'geometry/radius', radius: 2 });
  h.store.dispatch({ type: 'point/set', theta: Math.PI / 2, phi: 3 * Math.PI / 2 });
  h.store.dispatch({ type: 'interaction/mode', mode: 'vector' });
  const model = h.getModel(h.store.getState());
  const v = tangentVelocity(2, Math.PI / 2, 3 * Math.PI / 2, 0.2, 0.1);
  const screen = new THREE.Vector3(...model.point.position).addScaledVector(new THREE.Vector3(...v), 0.6).project(h.camera);
  h.hand('begin', (screen.x + 1) / 2, (1 - screen.y) / 2);
  assert.ok(Math.abs(h.store.getState().vector.thetaDot - 0.2) < 1e-10);
  assert.ok(Math.abs(h.store.getState().vector.phiDot - 0.1) < 1e-10);
  assert.equal(h.controls.enabled, false);
  h.hand('end'); assert.equal(h.controls.enabled, true);
});

test('hand Transport mode changes only the initial parallel-vector angle', t => {
  const h=harness(t);
  h.store.dispatch({type:'point/set',theta:Math.PI/2,phi:3*Math.PI/2});
  h.store.dispatch({type:'interaction/mode',mode:'transport'});
  const point=h.store.getState().point;
  const model=h.getModel(h.store.getState());
  const p=new THREE.Vector3(...model.point.position);
  const candidate=new THREE.Vector3(0.35,0,0).add(p).project(h.camera);
  h.hand('begin',(candidate.x+1)/2,(1-candidate.y)/2);
  assert.equal(h.store.getState().point,point);
  assert.notEqual(h.store.getState().parallel.angle,Math.PI/2);
  assert.equal(h.controls.enabled,false);
  h.hand('end');
  assert.equal(h.controls.enabled,true);
});

test('hand Draw Path mode stores sphere positions and feeds the drawn-path transport preset', t => {
  const h = harness(t);
  h.store.dispatch({ type: 'interaction/mode', mode: 'draw' });
  h.hand('begin', 0.5, 0.5);
  h.hand('move', 0.53, 0.5);
  h.hand('move', 0.56, 0.52);
  h.hand('end');
  const state = h.store.getState();
  assert.ok(state.drawnPath.points.length >= 3);
  assert.equal(state.drawnPath.status, 'captured');
  state.drawnPath.points.forEach((point) =>
    assert.ok(Math.abs(Math.hypot(...point) - state.geometry.radius) < 1e-9));
  h.store.dispatch({ type: 'path/finish' });
  assert.equal(h.store.getState().parallel.path, 'drawn');
  const model = h.getModel(h.store.getState());
  assert.equal(model.parallelTransport.status, 'completed');
  assert.equal(model.parallelTransport.sourcePathStatus, 'completed');
});

test('pointer ownership interrupts a hand drag and prevents hand movement during orbit', t => {
  const h = harness(t);
  h.hand('begin');
  h.listeners.get('pointerdown')({ pointerId: 1, button: 0, clientX: 0, clientY: 0 });
  assert.equal(h.controls.enabled, true);
  const before = h.store.getState().point;
  h.hand('move', 0.55, 0.5);
  assert.equal(h.store.getState().point, before);
  h.listeners.get('pointercancel')({ pointerId: 1, type: 'pointercancel' });
  h.hand('move', 0.55, 0.5);
  assert.equal(h.store.getState().point, before);
  h.hand('begin', 0.55, 0.5);
  assert.notEqual(h.store.getState().point, before);
});

test('palm commands orbit the z-up camera while preserving distance and the shared mathematical model', t => {
  const h = harness(t);
  h.store.dispatch({ type: 'point/set', theta: 1, phi: 4.5 });
  const original = h.getModel(h.store.getState());
  h.controls.target = new THREE.Vector3();
  const initial = h.camera.position.clone(), radius = initial.length();
  const orbit = (phase, x, y) => h.store.dispatch({ type: 'hand/frame', pointers: [], action: { kind: 'orbit', phase, x, y }, gesture: 'Rotating', detectedHands: 1 });
  orbit('begin', 0.4, 0.4);
  assert.deepEqual(h.camera.position, initial);
  orbit('move', 0.45, 0.45);
  assert.notDeepEqual(h.camera.position, initial);
  assert.ok(Math.abs(h.camera.position.length() - radius) < 1e-10);
  assert.equal(h.getModel(h.store.getState()), original);
  assert.equal(h.controls.enabled, false);
  assert.equal(h.store.getState().camera.status, 'Hand rotating');
  for (let i = 0; i < 50; i++) orbit('move', 0.45, 0.45 + i * 0.05);
  assert.ok(Math.abs(h.camera.position.z) < radius);
  assert.ok(h.camera.position.toArray().every(Number.isFinite));
  h.hand('end');
  assert.equal(h.controls.enabled, true);
  assert.equal(h.store.getState().camera.status, 'Ready');
  const released = h.camera.position.clone();
  orbit('move', 0.8, 0.8); assert.deepEqual(h.camera.position, released);
  orbit('begin', 0.2, 0.2); assert.deepEqual(h.camera.position, released);
  h.store.dispatch({ type: 'interaction/mode', mode: 'point' });
  orbit('begin', 0.8, 0.8); assert.deepEqual(h.camera.position, released);
  assert.equal(h.controls.enabled, true);
  assert.equal(h.getModel(h.store.getState()), original);
});

for (const chart of ['spherical', 'stereographic']) test(`3D hand point/vector/orbit routing survives ${chart} and split view`, t => {
  const h=harness(t);
  h.controls.target=new THREE.Vector3();
  h.store.dispatch({type:'coordinates/chart',chart});
  h.store.dispatch({type:'coordinates/view',view:'split'});
  h.hand('begin'); h.hand('move',.52,.5); h.hand('end');
  assert.ok(h.getModel(h.store.getState()));
  h.store.dispatch({type:'point/set',theta:Math.PI/2,phi:3*Math.PI/2});
  h.store.dispatch({type:'interaction/mode',mode:'vector'});
  const model=h.getModel(h.store.getState());
  const velocity=tangentVelocity(1,Math.PI/2,3*Math.PI/2,.2,.1);
  const screen=new THREE.Vector3(...model.point.position).addScaledVector(new THREE.Vector3(...velocity),.6).project(h.camera);
  h.hand('begin',(screen.x+1)/2,(1-screen.y)/2);h.hand('end');
  assert.ok(Math.abs(h.store.getState().vector.thetaDot-.2)<1e-10);
  assert.ok(Math.abs(h.store.getState().vector.phiDot-.1)<1e-10);
  h.store.dispatch({type:'interaction/mode',mode:'orbit'});
  const physical=h.getModel(h.store.getState()), position=h.camera.position.clone();
  const orbit=(phase,x)=>h.store.dispatch({type:'hand/frame',pointers:[],action:{kind:'orbit',phase,x,y:.5},gesture:'Synthetic orbit',detectedHands:1});
  orbit('begin',.4);orbit('move',.5);
  assert.notDeepEqual(h.camera.position,position);
  assert.equal(h.getModel(h.store.getState()),physical);
  h.store.dispatch({type:'coordinates/chart',chart:chart==='spherical'?'stereographic':'spherical'});
  assert.equal(h.controls.enabled,true);
  const stopped=h.camera.position.clone();orbit('move',.6);assert.deepEqual(h.camera.position,stopped);
  h.store.dispatch({type:'coordinates/view',view:'chart'});
  h.hand('begin',.55,.5);orbit('begin',.5);orbit('move',.6);
  assert.equal(h.getModel(h.store.getState()),physical,'hidden sphere must not consume 2D hand commands');
  assert.deepEqual(h.camera.position,stopped);
});

test('switching away from Sphere releases a latched pinch before further hand movement', t => {
  const h = harness(t);
  h.hand('begin');
  assert.ok(h.store.getState().point);
  assert.equal(h.controls.enabled, false);
  h.store.dispatch({ type: 'manifold/select', id: 'cylinder' });
  assert.equal(h.controls.enabled, true);
  const message = h.store.getState().interaction.message;
  h.hand('move', 0.52, 0.5);
  assert.equal(h.store.getState().point, null);
  assert.equal(h.store.getState().interaction.message, message);
});

test('Reset Lab releases an active sphere pointer edit and ignores its later pointerup', t => {
  const h = harness(t);
  h.store.dispatch({ type: 'interaction/mode', mode: 'point' });
  const event = { button: 0, pointerId: 1, clientX: 400, clientY: 400,
    preventDefault() {}, stopImmediatePropagation() {} };
  h.listeners.get('pointerdown')(event);
  assert.ok(h.store.getState().point);
  assert.equal(h.controls.enabled, false);
  h.store.dispatch({ type: 'lab/reset' });
  assert.equal(h.controls.enabled, true);
  h.listeners.get('pointerup')({ ...event, type: 'pointerup' });
  assert.equal(h.store.getState().point, null);
});
