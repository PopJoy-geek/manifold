import assert from 'node:assert/strict';
import test from 'node:test';
import { createStore } from '../src/app/store.js';
import { bindExplorerScene } from '../src/scene/createExplorerScene.js';

// Use the production store and lifecycle. Substitute only the WebGL mount.
function workspace() {
  const store = createStore();
  const canvases = new Set();
  const history = [];
  const dispose = bindExplorerScene(store, () => {
    assert.equal(canvases.size, 0, 'dispose the old canvas before mounting its successor');
    const canvas = { id: store.getState().manifoldId, gestures: 0 };
    canvases.add(canvas);
    history.push(canvas);
    const off = store.subscribe((_state, command) => {
      if (command.type === 'hand/frame') canvas.gestures++;
    });
    return { dispose() { off(); assert.ok(canvases.delete(canvas)); } };
  });
  const select = id => store.dispatch({ type: 'manifold/select', id });
  const reset = () => store.dispatch({ type: 'lab/reset' });
  const check = id => {
    assert.equal(store.getState().manifoldId, id);
    assert.deepEqual([...canvases].map(c => c.id), [id]);
  };
  return { store, canvases, history, dispose, select, reset, check };
}
for (const id of ['cylinder', 'plane', 'saddle', 'torus']) {
  test(`Reset lab replaces ${id} with Sphere`, async () => {
    const w = workspace();
    w.select(id); await Promise.resolve(); w.check(id);
    w.reset(); await Promise.resolve(); w.check('sphere');
    w.dispose();
    assert.equal(w.canvases.size, 0);
  });
}

test('repeated switches dispose old scenes and their gesture subscriptions', async () => {
  const w = workspace();
  w.store.dispatch({ type: 'hand/status', status: 'tracking', message: 'synthetic' });
  for (const id of ['plane', 'sphere', 'cylinder', 'saddle', 'torus', 'plane']) {
    const old = w.history.at(-1);
    w.store.dispatch({ type: 'hand/frame', pointers: [], action: { phase: 'begin' }, detectedHands: 1 });
    const count = old.gestures;
    w.select(id); await Promise.resolve(); w.check(id);
    w.store.dispatch({ type: 'hand/frame', pointers: [], action: { phase: 'move' }, detectedHands: 1 });
    assert.equal(old.gestures, count);
  }
  w.dispose();
});

test('switch followed by immediate teardown leaves no canvas or late mount', async () => {
  const w = workspace();
  w.select('cylinder');
  w.dispose();
  const mounts = w.history.length;
  await Promise.resolve();
  w.select('plane'); await Promise.resolve();
  assert.equal(w.history.length, mounts);
  assert.equal(w.canvases.size, 0);
});

test('reset followed immediately by select renders the latest manifold', async () => {
  const w = workspace();
  w.select('cylinder'); await Promise.resolve();
  w.reset(); w.select('plane'); await Promise.resolve();
  w.check('plane');
  w.dispose();
});
