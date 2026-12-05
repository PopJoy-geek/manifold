import test from 'node:test';
import assert from 'node:assert/strict';
import { bindNavigatorInput } from '../../src/labs/spacetime/navigatorInput.js';
import { createDeviceLease } from '../../src/shell/deviceLease.js';

class Surface extends EventTarget {
  ids = new Set();
  setPointerCapture(id) { this.ids.add(id); }
  releasePointerCapture(id) { this.ids.delete(id); }
  hasPointerCapture(id) { return this.ids.has(id); }
}
const fire = (target, type) => target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, clientX: 2, clientY: 3 }));
test('navigator releases captured pointers, tracks, frame callbacks and exclusive lease once on disposal', async t => {
  const doc = new EventTarget(), win = new EventTarget();
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  globalThis.document = doc; globalThis.window = win;
  t.after(() => { if (prevDoc) globalThis.document = prevDoc; else delete globalThis.document; if (prevWin) globalThis.window = prevWin; else delete globalThis.window; });
  const plot = new Surface(), slider = new Surface(), devices = createDeviceLease();
  const video = { pause() { }, play() { return Promise.resolve(); }, readyState: 3, videoWidth: 20, videoHeight: 20, currentTime: 1 };
  const owners = [], statuses = [], frames = new Map(); let stopped = 0, closed = 0, moves = 0, count = 0;
  const input = bindNavigatorInput({
    root: { querySelector: () => video }, plot, slider, devices, current: () => true,
    getState: () => ({ modelRevision: 1 }), update: a => owners.push(a.owner), move: () => moves++, pick: () => { }, status: c => statuses.push(c)
  },
    {
      loadLandmarker: async () => ({ close: () => closed++, detectForVideo: () => ({ landmarks: [] }) }),
      getUserMedia: async () => ({ getTracks: () => [{ stop: () => stopped++ }] }), requestFrame: cb => { frames.set(++count, cb); return count; },
      cancelFrame: id => frames.delete(id), now: () => 120
    });
  input.start(); await new Promise(r => setImmediate(r));
  assert.equal(statuses.at(-1), 'tracking'); assert.throws(() => devices.acquire(() => { }));
  fire(slider, 'pointerdown'); assert.ok(slider.hasPointerCapture(1)); fire(plot, 'pointerdown'); assert.equal(plot.ids.size, 0);
  const late = [...frames.values()][0], before = statuses.length;
  input.dispose(); input.dispose(); late(); fire(slider, 'pointerdown');
  assert.deepEqual(owners, ['time', null]); assert.equal(slider.ids.size, 0); assert.equal(stopped, 1); assert.equal(closed, 1);
  assert.equal(frames.size, 0); assert.equal(statuses.length, before); assert.equal(moves, 0);
  const next = devices.acquire(() => { }); next.release();
});
