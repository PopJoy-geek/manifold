import test from 'node:test';
import assert from 'node:assert/strict';
import { createNavigatorStore } from '../../src/labs/spacetime/navigatorStore.js';
import { buildScene } from '../../src/labs/spacetime/views/navigatorScene.js';
import { displayedState } from '../../src/labs/spacetime/referenceFrame.js';
import { handMotion } from '../../src/labs/spacetime/navigatorInput.js';
import { resolveRoute } from '../../src/shell/router.js';
import { createLabHost } from '../../src/shell/labHost.js';
const send = (store, a) => { const r = store.update(a); assert.ok(r.ok, r.error?.message); return store.getState(); };

test('all projections share a physical selection; rotations, scrubbing, visibility and observer choices preserve trajectories', () => {
  const store = createNavigatorStore(), s = send(store, { type: 'time', time: 2.2 }), ref = s.selectedEvent;
  for (const mode of ['diagram', 'volume', 'slice']) {
    send(store, { type: 'view', mode });
    const state = send(store, { type: 'camera', camera: { zoom: 2, yaw: .3, pitch: .4, panX: 4, panY: 8 } });
    const d = buildScene(state);
    const selected = d.shapes.find(f => f.kind === 'selected');
    assert.deepEqual(selected.coords[0], d.axes.map(k => ref.sample.event.q[k]));
    assert.equal(state.runtime.unitSystemId, ref.sample.event.unitSystemId);
    assert.equal(state.worldlinesById, s.worldlinesById); assert.equal(state.selectedEvent, ref);
  }
  for (const id of ['boosted', 'line:particle', 'stationary']) {
    const st = send(store, { type: 'observer', id, beta: -.4 });
    assert.equal(st.selectedEvent, ref); assert.ok(buildScene(st).observer);
  }
  const boosted = send(store, { type: 'chart', id: 'boosted' }), display = displayedState(boosted);
  assert.equal(boosted.selectedEvent, ref); assert.ok(Math.abs(display.selectedEvent.sample.event.q[1]) < 1e-10);
  assert.equal(display.selectedEvent.sample.properTime, ref.sample.properTime);
  const browsed = send(store, { type: 'time', time: 1 }); assert.equal(browsed.modelRevision, s.modelRevision);
  assert.ok(Math.abs(displayedState(browsed).selectedEvent.sample.event.q[0] - 1) < 1e-10);
  const early = send(store, { type: 'time', time: -77 }); assert.equal(early.selectedEvent, null);
  assert.equal(early.worldlinesById, s.worldlinesById);
});

test('edits publish new revisions atomically and stale results cannot replace a worldline', () => {
  const store = createNavigatorStore(), old = store.getState(), spec = { ...old.specs[0], id: 'new', name: 'Test' };
  const fresh = send(store, { type: 'save', spec }); assert.notEqual(fresh.modelRevision, old.modelRevision);
  assert.equal(store.update({ type: 'pick', ref: old.selectedEvent }).ok, false);
  assert.equal(store.update({ type: 'save', revision: old.modelRevision, spec }).ok, false);
  assert.equal(store.update({ type: 'save', spec: { ...spec, velocity: [2, 0, 0] } }).ok, false);
  assert.equal(store.getState(), fresh);
  send(store, { type: 'time', time: 2 }); const corner = send(store, { type: 'corner', velocity: [0, .5, 0] });
  assert.equal(corner.worldlinesById.new.segments.length, 2);
  assert.equal(corner.selectedEvent.sample.event.q[0], 2);
  assert.equal(send(store, { type: 'delete', id: 'new' }).worldlinesById.new, undefined);
});

test('view-only palm controls rebase after identity loss and never dispatch physical edits', () => {
  const hand = (id, x, y) => ({ id, openPalm: true, palm: { x, y } });
  const a = hand(1, .2, .3), b = hand(2, .6, .3), first = handMotion(null, [a]);
  assert.equal(first.motion, undefined);
  assert.ok(handMotion(first.pose, [hand(1, .3, .3)]).motion.dx > 0);
  const pair = handMotion(first.pose, [a, b]); assert.equal(pair.motion, undefined);
  const zoom = handMotion(pair.pose, [a, hand(2, .8, .3)]).motion; assert.deepEqual(Object.keys(zoom), ['zoom']); assert.ok(zoom.zoom > 1);
  assert.deepEqual(handMotion(first.pose, []), {});
});

test('navigator has an independent lazy mount, expires pending generations and restores its session', async () => {
  const order = [], guards = [], sessions = [];
  let resolve;
  const host = createLabHost({
    root: { replaceChildren() { } }, context: {}, showError: () => assert.fail(), load: async lab => {
      if (lab === 'geometry') await new Promise(r => { resolve = r; });
      return { createSession: () => ({ lab }), mount(_, ctx) { guards.push(ctx.current); sessions.push(ctx.session); order.push(lab); return { dispose: () => order.push('-' + lab) }; } };
    }
  });
  const goto = hash => host.visit(resolveRoute(hash));
  const delayed = goto('#/geometry/sphere'); await goto('#/spacetime/navigator'); resolve(); await delayed;
  await goto('#/spacetime'); await goto('#/spacetime/navigator');
  assert.deepEqual(order, ['navigator', '-navigator', 'spacetime', '-spacetime', 'navigator']);
  assert.equal(sessions[2], sessions[0]); assert.equal(guards[0](), false);
  host.dispose(); host.dispose(); assert.equal(guards[2](), false);
});

test('explicit observer extension continues the last leg and leaves the time cursor at the selected past event', () => {
  const store = createNavigatorStore();
  send(store,{type:'line',id:'clock'});
  send(store,{type:'time',time:2});
  const before = store.getState();
  const next = send(store,{type:'advance',duration:1});
  const line = next.worldlinesById.clock;
  assert.notEqual(next.modelRevision,before.modelRevision);
  assert.equal(next.coordinateTimeCursor,before.coordinateTimeCursor);
  assert.deepEqual(next.selectedEvent.sample.event.q,before.selectedEvent.sample.event.q);
  assert.deepEqual(line.segments[0].samples.map(s=>s.event.q),before.worldlinesById.clock.segments[0].samples.map(s=>s.event.q));
  assert.equal(line.segments[1].corner,false);
  assert.ok(Math.abs(line.segments.at(-1).samples.at(-1).properTime-6)<1e-10);
});
