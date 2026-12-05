import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createManifoldRuntime } from '../src/math/manifolds/index.js';
import { unwrapManifoldCoordinates } from '../src/scene/genericSurfaceScene.js';

const turn = 2 * Math.PI;
const cylinder = createManifoldRuntime('cylinder', { radius: 2 });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} should equal ${b}`);

for (const [label, start, sweep, rise, winding, append] of [
  ['one positive turn', 0, turn, 0, 1, false],
  ['one negative turn', 0, -turn, 0, -1, false],
  ['two positive turns', 0, 2 * turn, 0, 2, false],
  ['two negative turns', 0, -2 * turn, 0, -2, false],
  ['open helix crossing the seam', turn - 0.3, 0.7, 0.4, 0, true],
  ['multi-seam open helix', -1, 2 * turn - 0.3, 0.2, 2, true],
  ['almost physically closed', 0, turn - 1e-8, 0, 1, true],
]) {
  test(`closing cylinder path: ${label}`, () => {
    const store = createStore();
    const send = (type, command = {}) => store.dispatch({ type, ...command });
    send('manifold/select', { id: 'cylinder' });
    send('geometry/parameter', { key: 'radius', value: 2 });
    send('point/coordinates', { coordinates: [start, 0] });
    let reference = [start, 0];
    for (let i = 0; i <= 16; i++) {
      const lifted = [start + sweep * i / 16, rise * i / 16];
      const raw = cylinder.inverseEmbedding(cylinder.embedding(lifted));
      reference = unwrapManifoldCoordinates(cylinder, raw, reference);
      send(i ? 'path/append' : 'path/begin', { coordinates: reference });
    }
    send('path/end');
    const before = store.getState().drawnPath;
    send('path/close');
    send('path/close'); // Closing twice must preserve the same geometry.
    const after = store.getState().drawnPath;
    assert.ok(after.closed);
    assert.equal(after.points.length, before.points.length + Number(append));
    assert.equal(after.pathCoordinates.length, after.points.length);
    assert.deepEqual(after.pathCoordinates.slice(0, before.points.length), before.pathCoordinates);
    after.points.forEach((p, i) => cylinder.embedding(after.pathCoordinates[i]).forEach((x, j) => near(x, p[j])));
    const final = after.pathCoordinates.at(-1);
    near(final[0], start + winding * turn);
    near(final[1], 0);
    const transport = createModelSelector()(store.getState()).parallelTransport;
    assert.ok(transport.closed && transport.completed);
    assert.equal(transport.pathClosed, true);
    assert.equal(transport.holonomyCompleted, true);
    assert.equal(transport.holonomyStatus, 'completed');
    assert.equal(transport.windingNumbers[0], winding);
    assert.equal(transport.windingNumbers[1], 0);
    near(transport.pathLength, Math.hypot(2 * sweep, rise) + Math.hypot(2 * (winding * turn - sweep), rise));
  });
}

test('nearest lift respects independent windings in two angular coordinates', () => {
  const runtime = { definition: { periodicCoordinates: [true, true] } };
  assert.deepEqual(unwrapManifoldCoordinates(runtime, [0.2, 0.4], [2 * turn, -turn]), [2 * turn + 0.2, -turn + 0.4]);
});

test('open and still-capturing generic drawn paths never expose completed holonomy', () => {
  const store = createStore();
  const send = (type, command = {}) => store.dispatch({ type, ...command });
  send('manifold/select', { id: 'plane' });
  send('point/coordinates', { coordinates: [0.2, 0.3] });
  send('path/begin', { coordinates: [0, 0] });
  send('path/append', { coordinates: [1, 0] });
  send('path/append', { coordinates: [1, 1] });

  send('parallel/path', { path: 'drawn' });
  const partialCapture = createModelSelector()(store.getState()).parallelTransport;
  assert.equal(partialCapture.captureCompleted, false);
  assert.equal(partialCapture.holonomyStatus, 'capture-incomplete');
  assert.equal(partialCapture.holonomyAngle, null);

  send('path/finish');
  const open = createModelSelector()(store.getState()).parallelTransport;
  assert.equal(open.captureCompleted, true);
  assert.equal(open.sourcePathFullySampled, true);
  assert.equal(open.transportCoversPath, true);
  assert.equal(open.pathClosed, false);
  assert.equal(open.holonomyStatus, 'path-open');
  assert.equal(open.holonomyAngle, null);
});
