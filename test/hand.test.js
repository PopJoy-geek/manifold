import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestureRecognizer } from '../src/hand/gestureRecognizer.js';
import { createGestureController } from '../src/hand/gestureController.js';
import { createHandTracker } from '../src/hand/handTracker.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createTangentView } from '../src/scene/tangentView.js';

// Synthetic landmarks exercise temporal logic; these are not camera accuracy tests.
function hand(x = 0.4, ratio = 0.8) {
  const points = Array.from({ length: 21 }, () => ({ x, y: 0.6, z: 0 }));
  points[0] = { x, y: 0.8 };
  points[5] = { x: x - 0.1, y: 0.6 };
  points[17] = { x: x + 0.1, y: 0.6 };
  points[6] = { x, y: 0.5 };
  points[8] = { x, y: 0.3 };
  points[4] = { x: x + ratio * 0.2, y: 0.3 };
  return points;
}
const result = (...landmarks) => ({ landmarks });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('pinch requires opening, dwell, and hysteresis; cursor is mirrored', () => {
  const r = createGestureRecognizer();
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 0)[0].pinching, false);
  assert.equal(r.recognize(result(hand()), 50)[0].x, 0.6);
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 100)[0].pinching, false);
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 150)[0].pinching, false);
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 200)[0].pinching, true);
  assert.equal(r.recognize(result(hand(0.4, 0.35)), 250)[0].pinching, true);
  assert.equal(r.recognize(result(hand()), 300)[0].pinching, false);
});

test('hand identity survives result reorder; crossing, loss, stale frames and malformed hands release', () => {
  const r = createGestureRecognizer();
  const first = r.recognize(result(hand(0.2), hand(0.7)), 0);
  const reordered = r.recognize(result(hand(0.7), hand(0.2)), 50);
  assert.deepEqual(reordered.map(p => p.id), [first[1].id, first[0].id]);
  assert.deepEqual(r.recognize(result(hand(0.4), hand(0.41)), 100), []);
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 150)[0].pinching, false);
  r.recognize(result(hand()), 200);
  r.recognize(result(hand(0.4, 0.1)), 250);
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 350)[0].pinching, true);
  assert.deepEqual(r.recognize(result(), 400), []);
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 450)[0].pinching, false);
  r.recognize(result(hand()), 500);
  assert.equal(r.recognize(result(hand(0.4, 0.1)), 800)[0].pinching, false);
  assert.deepEqual(r.recognize(result([{ x: NaN }]), 850), []);
});

test('cursor smoothing reduces jitter and reset does not reuse a previous grab', () => {
  const r = createGestureRecognizer();
  r.recognize(result(hand()), 0);
  const moved = r.recognize(result(hand(0.5)), 50)[0];
  assert.ok(moved.x > 0.5 && moved.x < 0.6);
  r.reset();
  assert.equal(r.recognize(result(hand(0.5, 0.1)), 100)[0].pinching, false);
});

function controllerHarness() {
  const store = createStore();
  store.dispatch({ type: 'hand/status', status: 'tracking', message: 'Test' });
  return { store, controller: createGestureController(store) };
}
const pointer = (id, x, pinching = true) => ({ id, x, y: 0.5, pinching });

test('single pinch emits begin/move/end; reacquired identity starts a new drag', () => {
  const { store, controller } = controllerHarness();
  controller.update([pointer(1, 0.4)]);
  assert.equal(store.getState().hand.action.phase, 'begin');
  controller.update([pointer(1, 0.5)]);
  assert.equal(store.getState().hand.action.phase, 'move');
  controller.update([]);
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update([pointer(2, 0.5)]);
  assert.equal(store.getState().hand.action.phase, 'begin');
});

test('two-hand gesture emits a fresh camera-zoom baseline, ignores ordering, and never changes geometry', () => {
  const { store, controller } = controllerHarness();
  const geometry = store.getState().geometry;
  controller.update([pointer(1, 0.3), pointer(2, 0.7)]);
  assert.deepEqual(store.getState().hand.action, { kind: 'zoom', phase: 'begin', ratio: 1 });
  assert.equal(store.getState().geometry, geometry);
  controller.update([pointer(2, 0.9), pointer(1, 0.1)]);
  assert.equal(store.getState().hand.action.kind, 'zoom');
  assert.equal(store.getState().hand.action.phase, 'move');
  near(store.getState().hand.action.ratio, 2);
  assert.equal(store.getState().geometry, geometry);
  controller.update([pointer(1, 0), pointer(2, 1)], 2);
  assert.equal(store.getState().hand.action.kind, 'zoom');
  assert.equal(store.getState().geometry, geometry);
  controller.update([pointer(1, 0.49), pointer(2, 0.51)]);
  assert.equal(store.getState().hand.action.phase, 'move');
  assert.equal(store.getState().geometry, geometry);
  controller.update([pointer(1, 0.4)]);
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update([pointer(1, 0.4, false)]);
  controller.update([pointer(1, 0.4)]);
  assert.equal(store.getState().hand.action.phase, 'begin');
});

test('changed two-hand pair resets zoom and waits for a clean baseline', () => {
  const { store, controller } = controllerHarness();
  controller.update([pointer(1, 0.3), pointer(2, 0.7)]);
  controller.update([pointer(1, 0.1), pointer(3, 0.9)]);
  controller.update([pointer(1, 0.1), pointer(2, 0.9)]);
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update([]);
  controller.update([pointer(1, 0.1), pointer(2, 0.9)]);
  assert.equal(store.getState().hand.action.phase, 'begin');
  assert.equal(store.getState().hand.action.kind, 'zoom');
});

test('two-hand zoom priority releases one-hand drag and does not resume stale pinch', () => {
  const { store, controller } = controllerHarness();
  controller.update([pointer(1, 0.4)]);
  assert.equal(store.getState().hand.action.phase, 'begin');
  controller.update([pointer(1, 0.4), pointer(2, 0.8)]);
  assert.equal(store.getState().hand.action.kind, 'zoom');
  assert.equal(store.getState().hand.action.phase, 'begin');
  controller.update([pointer(1, 0.45)]);
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update([pointer(1, 0.5)]);
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update([]);
  controller.update([pointer(1, 0.5)]);
  assert.equal(store.getState().hand.action.phase, 'begin');
  assert.equal(store.getState().hand.action.kind, undefined);
});

test('radius changes synchronize metric, curvature, speed, plane and path; unrelated hand frames reuse the model', () => {
  const { store, controller } = controllerHarness();
  const select = createModelSelector();
  store.dispatch({ type: 'point/set', theta: Math.PI / 3, phi: 1 });
  const original = select(store.getState());
  store.dispatch({ type: 'geometry/radius', radius: 2 });
  const model = select(store.getState());
  near(model.point.metric[0][0], 4);
  near(model.point.metric[1][1], 3);
  near(model.point.gaussianCurvature, 0.25);
  near(model.speed, original.speed * 2);
  near(Math.hypot(...model.point.position), 2);
  model.trajectory.samples.at(-1).position.forEach((v, i) => near(v, original.trajectory.samples.at(-1).position[i] * 2));
  const view = createTangentView(1);
  view.update(model, store.getState().display);
  near(view.point.position.length(), 2);
  near(view.plane.position.length(), 2);
  near(view.plane.scale.x, 2);
  near(view.handle.position.clone().sub(view.point.position).length(), model.speed * 0.6);
  controller.update([pointer(1, 0.4, false)]);
  assert.equal(select(store.getState()), model);
  for (const radius of [0, 2.6, NaN, Infinity]) {
    store.dispatch({ type: 'geometry/radius', radius });
    assert.equal(select(store.getState()), model);
  }
  store.dispatch({ type: 'view/reset' });
  assert.equal(store.getState().geometry.radius, 2);
  store.dispatch({ type: 'lab/reset' });
  assert.equal(store.getState().geometry.radius, 1);
  const geometries = new Set(), materials = new Set();
  view.group.traverse(o => { if (o.geometry) geometries.add(o.geometry); if (o.material) materials.add(o.material); });
  geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
});

function deferred() { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; }
function trackerHarness(overrides = {}) {
  let callback, clock = 0, calls = 0, closed = 0, stopped = 0;
  const statuses = [], results = [];
  const track = { stop() { stopped++; }, onended: null };
  const stream = { getTracks: () => [track] };
  const model = { close() { closed++; }, detectForVideo() { calls++; return result(); } };
  const video = { readyState: 2, videoWidth: 640, videoHeight: 480, currentTime: 0, srcObject: null, play: async () => {}, pause() {} };
  const tracker = createHandTracker({ video, onResults: r => results.push(r), onStatus: (s, message) => statuses.push({ s, message }) }, {
    loadLandmarker: async () => model, getUserMedia: async () => stream,
    requestFrame: cb => { callback = cb; return 1; }, cancelFrame: () => { callback = null; }, now: () => clock, ...overrides,
  });
  return { tracker, model, video, track, stream, statuses, results,
    tick(time, videoTime = time / 1000) { clock = time; video.currentTime = videoTime; const cb = callback; callback = null; cb?.(); },
    get counts() { return { calls, closed, stopped }; }, get pending() { return Boolean(callback); } };
}

test('camera inference is throttled, skips duplicate video frames and releases stale hands', async () => {
  const h = trackerHarness(); await h.tracker.start();
  assert.deepEqual(h.statuses.map(v => v.s), ['loading', 'permission', 'tracking']);
  h.tick(0); h.tick(20); h.tick(50); h.tick(100, 0.05);
  assert.equal(h.counts.calls, 2);
  h.tick(600, 0.05);
  assert.equal(h.results.length, 3);
  h.tracker.stop();
  assert.deepEqual(h.counts, { calls: 2, closed: 1, stopped: 1 });
  assert.equal(h.video.srcObject, null);
  assert.equal(h.pending, false);
});

test('stop while model loads closes late model without requesting a camera', async () => {
  const loading = deferred(); let requests = 0;
  const h = trackerHarness({ loadLandmarker: () => loading.promise, getUserMedia: async () => { requests++; } });
  const start = h.tracker.start(); h.tracker.stop(); loading.resolve(h.model); await start;
  assert.equal(requests, 0); assert.equal(h.counts.closed, 1);
  assert.equal(h.statuses.at(-1).s, 'off');
});

test('stop during permission prompt stops a late stream and cannot restart inference', async () => {
  const permission = deferred(); const h = trackerHarness({ getUserMedia: () => permission.promise });
  const start = h.tracker.start(); await Promise.resolve(); h.tracker.stop(); permission.resolve(h.stream); await start;
  assert.deepEqual(h.counts, { calls: 0, closed: 1, stopped: 1 });
  assert.equal(h.video.srcObject, null); assert.equal(h.pending, false);
});

test('permission rejection reports an actionable error and closes the model', async () => {
  const h = trackerHarness({ getUserMedia: async () => { throw Object.assign(new Error('denied'), { name: 'NotAllowedError' }); } });
  await h.tracker.start();
  assert.equal(h.statuses.at(-1).s, 'error');
  assert.match(h.statuses.at(-1).message, /permission was denied/);
  assert.equal(h.counts.closed, 1);
  assert.equal(h.pending, false);
});

test('camera disconnect and inference failures release owned resources', async () => {
  const h = trackerHarness(); await h.tracker.start(); h.track.onended();
  assert.equal(h.statuses.at(-1).s, 'error'); assert.equal(h.counts.stopped, 1);
  const failing = trackerHarness(); await failing.tracker.start();
  failing.model.detectForVideo = () => { throw new Error('WASM failure'); };
  failing.tick(0);
  assert.equal(failing.statuses.at(-1).s, 'error');
  assert.deepEqual(failing.counts, { calls: 0, closed: 1, stopped: 1 });
});

test('open-palm rotation needs all fingers extended for 200 ms, and releases immediately when curled', () => {
  const r = createGestureRecognizer();
  const open = hand();
  for (const tip of [12, 16, 20]) {
    open[tip] = { x: 0.4 + (tip - 8) * 0.008, y: 0.3 };
    open[tip - 2] = { x: open[tip].x, y: 0.5 };
  }
  assert.equal(r.recognize(result(open), 0)[0].openPalm, false);
  assert.equal(r.recognize(result(open), 150)[0].openPalm, false);
  const active = r.recognize(result(open), 200)[0];
  assert.equal(active.openPalm, true);
  near(active.palm.x, 0.6);
  assert.equal(r.recognize(result(hand()), 250)[0].openPalm, false);
  assert.equal(r.recognize(result(open), 300)[0].openPalm, false);
  assert.equal(r.recognize(result(open), 600)[0].openPalm, false); // stale frame resets dwell
});

test('palm rotation is single-hand Orbit-only and yields to pinch, scaling and loss without jumps', () => {
  const { store, controller } = controllerHarness();
  const palm = { ...pointer(1, 0.4, false), openPalm: true, palm: { x: 0.5, y: 0.6 } };
  controller.update([palm]);
  assert.deepEqual(store.getState().hand.action, { kind: 'orbit', phase: 'begin', x: 0.5, y: 0.6 });
  controller.update([{ ...palm, palm: { x: 0.6, y: 0.6 } }]);
  assert.equal(store.getState().hand.action.phase, 'move');
  controller.update([palm], 1, 2); // second detected hand may have no index pointer
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update([palm]); assert.equal(store.getState().hand.action.phase, 'begin');
  controller.update([pointer(1, 0.4)]);
  assert.equal(store.getState().hand.action.kind, undefined);
  assert.equal(store.getState().hand.action.phase, 'begin');
  controller.update([pointer(1, 0.3), pointer(2, 0.7)]);
  assert.equal(store.getState().hand.action.kind, 'zoom');
  controller.update([palm]); assert.equal(store.getState().hand.action.phase, 'begin');
  controller.update([]); assert.equal(store.getState().hand.action.phase, 'end');
  store.dispatch({ type: 'interaction/mode', mode: 'point' });
  controller.update([palm]); assert.equal(store.getState().hand.action.phase, 'end');
  store.dispatch({ type: 'interaction/mode', mode: 'orbit' });
  controller.update([palm]); assert.equal(store.getState().hand.action.phase, 'begin');
  controller.reset(); controller.update([palm]); assert.equal(store.getState().hand.action.phase, 'begin');
});

test('first valid two-hand gesture requests Cylinder camera zoom without changing model geometry', () => {
  const { store, controller } = controllerHarness();
  store.dispatch({ type: 'manifold/select', id: 'cylinder' });
  store.dispatch({ type: 'point/coordinates', coordinates: [0.4, 0.2] });
  const geometry = store.getState().geometry;
  const select = createModelSelector();
  const model = select(store.getState());
  const pair = (distance) => [
    { id: 1, x: 0.5 - distance / 2, y: 0.5, pinching: true },
    { id: 2, x: 0.5 + distance / 2, y: 0.5, pinching: true },
  ];
  controller.update(pair(0.3));
  assert.deepEqual(store.getState().hand.action, { kind: 'zoom', phase: 'begin', ratio: 1 });
  assert.equal(store.getState().geometry, geometry);
  controller.update(pair(0.6));
  assert.equal(store.getState().hand.action.kind, 'zoom');
  assert.equal(store.getState().hand.action.phase, 'move');
  assert.equal(store.getState().geometry, geometry);
  assert.equal(store.getState().interaction.gesture, 'Camera zoom');
  assert.equal(select(store.getState()).point, model.point);
});

test('two-hand gesture on Plane requests camera zoom without changing geometry', () => {
  const { store, controller } = controllerHarness();
  store.dispatch({ type: 'manifold/select', id: 'plane' });
  const before = store.getState().geometry;
  const pair = [
    { id: 1, x: 0.3, y: 0.5, pinching: true },
    { id: 2, x: 0.7, y: 0.5, pinching: true },
  ];
  controller.update(pair);
  controller.update(pair.map((pointer, index) => ({ ...pointer, x: index ? 0.9 : 0.1 })));
  assert.equal(store.getState().geometry, before);
  assert.equal(store.getState().hand.action.kind, 'zoom');
  assert.equal(store.getState().interaction.gesture, 'Camera zoom');
});

test('two separated hands rebase after overlap without a no-hands frame', () => {
  const { store, controller } = controllerHarness();
  controller.update([pointer(1, 0.2), pointer(2, 0.8)]);
  controller.update([], 1, 2); // Two detected wrists overlap.
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update([pointer(3, 0.3), pointer(4, 0.7)]);
  assert.deepEqual(store.getState().hand.action, { kind: 'zoom', phase: 'begin', ratio: 1 });
  controller.update([pointer(3, 0.2), pointer(4, 0.8)]);
  near(store.getState().hand.action.ratio, 1.5);
  const replacement = [pointer(3, 0.1), pointer(5, 0.9)];
  controller.update(replacement);
  assert.equal(store.getState().hand.action.phase, 'end');
  controller.update(replacement);
  assert.deepEqual(store.getState().hand.action, { kind: 'zoom', phase: 'begin', ratio: 1 });
  controller.update([pointer(3, 0.2)]);
  assert.equal(store.getState().hand.action.phase, 'end');
});
