import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createModelSelector } from '../src/app/model.js';
import { createStore } from '../src/app/store.js';
import { createGenericSurfaceScene } from '../src/scene/genericSurfaceScene.js';

// Exercise the mounted production scene and OrbitControls; replace only DOM, GPU and clock.
function mount(t, id) {
  const rect = { left: 0, top: 0, width: 320, height: 320 };
  const frames = new Map();
  let next = 0;
  const document = Object.assign(new EventTarget(), {
    createElement: () => ({ getContext: () => ({ fillText() {} }) }),
  });
  const globals = {
    document, window: new EventTarget(), devicePixelRatio: 1,
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: cb => { frames.set(++next, cb); return next; },
    cancelAnimationFrame: key => frames.delete(key),
  };
  let scene;
  const restores = [];
  function dispose() {
    scene?.dispose();
    scene = null;
  }
  t.after(() => {
    try { dispose(); } finally { restores.reverse().forEach(restore => restore()); }
  });
  for (const [key, value] of Object.entries(globals)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    restores.push(() => {
      if (prior) Object.defineProperty(globalThis, key, prior);
      else delete globalThis[key];
    });
  }
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: document, style: {}, setAttribute() {}, remove() {},
    getBoundingClientRect: () => rect, clientHeight: rect.height,
    setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false,
  });
  const observed = { draws: 0, camera: null };
  const renderer = {
    domElement: canvas, setClearColor() {}, setPixelRatio() {}, setSize() {}, dispose() {},
    render(_scene, camera) {
      camera.updateMatrixWorld();
      observed.camera = camera;
      observed.draws++;
    },
  };
  const store = createStore();
  const send = (type, command = {}) => store.dispatch({ type, ...command });
  send('manifold/select', { id });
  send('hand/status', { status: 'tracking', message: 'Synthetic gesture' });
  send('geodesic/set', { duration: 0.02 });
  scene = createGenericSurfaceScene({ append() {}, getBoundingClientRect: () => rect },
    store, createModelSelector(), renderer);
  function settle() {
    for (let i = 0; frames.size && i < 200; i++) {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach(cb => cb());
    }
    assert.equal(frames.size, 0, 'static scene must return to idle');
  }
  settle();
  return { store, send, canvas, observed, settle, dispose };
}

for (const id of ['plane', 'cylinder', 'saddle', 'torus']) {
  test(`idle ${id} redraws for wheel zoom and releases its controls on disposal`, t => {
    const h = mount(t, id);
    const wheel = () => h.canvas.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }),
      { deltaY: -60, clientX: 160, clientY: 160 }));
    const before = h.observed.camera.position.length();
    const draws = h.observed.draws;
    wheel(); h.settle();
    assert.ok(h.observed.camera.position.length() < before);
    assert.ok(h.observed.draws > draws);
    h.dispose();
    const last = h.observed.draws;
    wheel(); h.settle();
    assert.equal(h.observed.draws, last);
  });
}

test('two-finger touch zoom schedules a redraw in an idle generic scene', t => {
  const h = mount(t, 'plane');
  const touch = (type, pointerId, x) => {
    const target = type === 'pointerdown' ? h.canvas : h.canvas.ownerDocument;
    target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), {
      pointerType: 'touch', pointerId, button: 0, clientX: x, pageX: x, clientY: 100, pageY: 100,
    }));
  };
  const draws = h.observed.draws;
  const distance = h.observed.camera.position.length();
  touch('pointerdown', 1, 60); touch('pointerdown', 2, 160);
  touch('pointermove', 2, 200);
  touch('pointerup', 2, 200); touch('pointerup', 1, 60);
  h.settle();
  assert.ok(h.observed.camera.position.length() < distance);
  assert.ok(h.observed.draws > draws);
});

test('tall cylinder camera stays outside the displayed surface at closest zoom', t => {
  const h = mount(t, 'cylinder');
  h.send('geometry/parameter', { key: 'height', value: 8 });
  const frame = action => h.send('hand/frame', { pointers: [], action });
  frame({ kind: 'orbit', phase: 'begin', x: 0.5, y: 0.4 });
  frame({ kind: 'orbit', phase: 'move', x: 0.5, y: 0.5 });
  frame({ kind: 'zoom', phase: 'begin', ratio: 1 });
  for (let i = 0; i < 50; i++) frame({ kind: 'zoom', phase: 'move', ratio: 5 });
  h.settle();
  const { x, y, z } = h.observed.camera.position;
  assert.ok(Math.hypot(x, y) > 1.2 || Math.abs(z) > 4);
});

test('moving P across the cylinder seam follows P even with a saved path on the opposite side', t => {
  const h = mount(t, 'cylinder');
  h.send('path/begin', { coordinates: [3, 0] });
  h.send('path/append', { coordinates: [Math.PI, 0] });
  h.send('path/end'); h.send('path/finish');
  h.send('point/coordinates', { coordinates: [2 * Math.PI - 0.02, 0] });
  h.send('interaction/mode', { mode: 'point' });
  h.settle();
  const saved = h.store.getState().drawnPath;
  for (const [i, angle] of [-0.01, 0.01, -0.01].entries()) {
    const screen = new Vector3(1.2 * Math.cos(angle), 1.2 * Math.sin(angle), 0).project(h.observed.camera);
    h.send('hand/frame', { pointers: [], action: { phase: i ? 'move' : 'begin',
      x: (screen.x + 1) / 2, y: (1 - screen.y) / 2 } });
    assert.ok(Math.abs(h.store.getState().point.coordinates[0] - (2 * Math.PI + angle)) < 1e-10);
  }
  assert.equal(h.store.getState().drawnPath, saved);
});

test('generic camera presets aim along the selected axis and reset restores perspective', t => {
  const h = mount(t, 'torus');
  const initial = h.observed.camera.position.clone();
  h.send('camera/preset', { preset: 'Front' });
  h.settle();
  assert.ok(h.observed.camera.position.clone().normalize().distanceTo(new Vector3(0, -1, 0)) < 1e-6);
  h.send('camera/preset', { preset: 'Top' });
  h.settle();
  assert.ok(h.observed.camera.position.clone().normalize().z > 0.999);
  h.send('view/reset');
  h.settle();
  assert.ok(initial.distanceTo(h.observed.camera.position) < 1e-8);
});
