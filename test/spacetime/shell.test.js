import test from 'node:test';
import assert from 'node:assert/strict';
import { bindRouter, resolveRoute } from '../../src/shell/router.js';
import { createLabHost } from '../../src/shell/labHost.js';
import { createDeviceLease } from '../../src/shell/deviceLease.js';

test('hash routes are allowlisted, deep links survive refresh and unavailable labs never resolve', () => {
  for (const hash of ['', '#', '#/']) assert.deepEqual(resolveRoute(hash), { lab: 'home', model: null });
  for (const id of ['sphere', 'plane', 'cylinder', 'saddle', 'torus'])
    assert.deepEqual(resolveRoute('#/geometry/' + id), { lab: 'geometry', model: id });
  assert.deepEqual(resolveRoute('#/spacetime/schwarzschild'), { lab: 'schwarzschild', model: 'schwarzschild' });
  for (const hash of ['#/spacetime', '#/spacetime/minkowski']) assert.deepEqual(resolveRoute(hash), { lab: 'spacetime', model: 'minkowski' });
  assert.deepEqual(resolveRoute('#/spacetime/navigator'), { lab: 'navigator', model: 'minkowski' });
  for (const hash of ['#/spacetime/kerr/unknown', '#/spacetime/black-hole', '#/geometry/sphere/extra', '#/%zz', 'oops'])
    assert.equal(resolveRoute(hash).lab, 'missing');
  const win = new EventTarget(), visited = [];
  win.location = { hash: '#/spacetime' };
  win.history = { replaceState: (_, __, hash) => { win.location.hash = hash; } };
  const stop = bindRouter(win, r => visited.push(r));
  assert.equal(win.location.hash, '#/spacetime/minkowski');
  for (const hash of ['#/geometry/torus', '#/spacetime/minkowski']) { win.location.hash = hash; win.dispatchEvent(new Event('hashchange')); }
  stop(); win.dispatchEvent(new Event('hashchange'));
  assert.deepEqual(visited.map(r => r.model), ['minkowski', 'torus', 'minkowski']);
});

test('host disposes before mounting and drops delayed modules and generation-bound actions', async () => {
  const events = [], sessions = [], guards = [];
  const root = { replaceChildren() { } };
  let unblock;
  const gate = new Promise(resolve => { unblock = resolve; });
  let slow = true, active = 0, errors = 0;
  const host = createLabHost({
    root, context: {}, showError: () => { errors++; }, load: async lab => {
      if (lab === 'geometry' && slow) await gate;
      return {
        createSession: () => ({ lab }), mount: (_, { session, current }) => {
          assert.equal(active++, 0); sessions.push(session); guards.push(current); events.push('mount ' + lab);
          return { dispose() { active--; events.push('dispose ' + lab); }, updateRoute: r => events.push('route ' + r.model) };
        }
      };
    }
  });
  const delayed = host.visit(resolveRoute('#/geometry/sphere'));
  await host.visit(resolveRoute('#/spacetime')); unblock(); await delayed; slow = false;
  assert.deepEqual(events, ['mount spacetime']);
  await host.visit(resolveRoute('#/geometry/torus'));
  assert.equal(guards[0](), false);
  await host.visit(resolveRoute('#/geometry/plane'));
  await host.visit(resolveRoute('#/spacetime'));
  assert.equal(sessions[2], sessions[0]);
  await host.visit(resolveRoute('#/spacetime/unknown'));
  assert.equal(errors, 1); assert.equal(active, 0);
  host.dispose(); host.dispose(); await host.visit(resolveRoute(''));
  assert.deepEqual(events, ['mount spacetime', 'dispose spacetime', 'mount geometry', 'route plane', 'dispose geometry', 'mount spacetime', 'dispose spacetime']);
});

test('device lease cancels queued starts, serializes pending acquisition across mounts and releases once', async () => {
  const manager = createDeviceLease(), events = [];
  let resolveOld;
  const old = manager.acquire(() => events.push('stop old'));
  assert.throws(() => manager.acquire(() => { }));
  const outstanding = old.start(async () => {
    events.push('loading old'); await new Promise(r => { resolveOld = r; }); events.push('settled old');
  });
  await Promise.resolve(); old.release(); old.release();
  const next = manager.acquire(() => events.push('stop next'));
  const cancelled = next.start(() => events.push('stale task')); next.stop();
  const newStart = next.start(() => events.push('start next'));
  await Promise.resolve(); assert.ok(!events.includes('start next'));
  resolveOld(); await Promise.all([outstanding, cancelled, newStart]);
  next.release(); assert.deepEqual(events, ['loading old', 'stop old', 'stop next', 'settled old', 'start next', 'stop next']);
});
