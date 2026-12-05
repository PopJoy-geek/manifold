import test from 'node:test';
import assert from 'node:assert/strict';
import { minkowskiRuntime } from '../../src/math/lorentzian/spacetimes/minkowski.js';
import { integrateWorldline } from '../../src/labs/spacetime/views/worldlines.js';
import { unitObserver, observerFrame, nullGenerator, coneSection } from '../../src/labs/spacetime/views/lightCone.js';
import { coordinateSlice, intersectSlice, sliceGeometry } from '../../src/labs/spacetime/views/slice.js';
import { pickEvent, projectSegments } from '../../src/labs/spacetime/views/picking.js';
import { atTime, stepTime } from '../../src/labs/spacetime/timeNavigation.js';

const rt = minkowskiRuntime(.6).value, event = rt.event([1, -2, 3, 4]);
const make = (over = {}, options = {}) => integrateWorldline(rt, { id: 'a', name: 'A', role: 'particle', velocity: [.6, 0, 0], initial: [0, 0, 0, 0], duration: 5, ...over }, options);
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, a + ' vs ' + b);
const dot = (a, b) => -a[0] * b[0] + a.slice(1).reduce((v, x, i) => v + x * b[i + 1], 0);

test('orthonormal observers at a shared event and future/past null directions in four dimensions', t => {
  let worst = 0, nullResidual = 0;
  for (const v of [[1, 0, 0, 0], [1, .6, 0, 0], [1, -.65, .3, .2]]) {
    const U = unitObserver(rt, event, v), { frame } = observerFrame(rt, event, U);
    const basis = [frame.U, frame.e1, frame.e2, frame.e3].map(v => v.components);
    for (let i = 0; i < 4; i++)for (let j = 0; j < 4; j++)worst = Math.max(worst, Math.abs(dot(basis[i], basis[j]) - (i !== j ? 0 : i === 0 ? -1 : 1)));
    for (const sign of [-1, 1]) for (const n of [[1, 0, 0], [0, -1, 0], [.6, 0, .8]]) {
      const k = nullGenerator(rt, event, frame, n, sign);
      nullResidual = Math.max(nullResidual, Math.abs(dot(k.components, k.components)));
      assert.equal(Math.sign(k.components[0]), sign); assert.equal(k.causal.orientation, sign === 1 ? 'future' : 'past');
    }
    const section = coneSection(rt, event, frame, [2, 3]);
    assert.equal(section.scope, 'exact-minkowski');
    for (const k of section.rings.flat()) near(k.components[1], 0);
  }
  near(worst, 0); near(nullResidual, 0); t.diagnostic(JSON.stringify({ worst, nullResidual }));
  for (const v of [[-1, 0, 0, 0], [1, 2, 0, 0], [2, 0, 0, 0]]) assert.throws(() => observerFrame(rt, event, v));
  assert.throws(() => observerFrame(rt, event, [1, 0, 0, 0], [[0, 1, 0, 0], [0, 1, 1e-16, 0], [0, 0, 0, 1]]));
});

test('geodesic legs retain affine parameters, physical tangents, clocks, corners and accepted prefixes', () => {
  for (const role of ['observer', 'particle', 'light']) {
    const l = make({ role }), last = l.segments[0].samples.at(-1);
    assert.equal(l.integrationStatus, 'completed'); assert.equal(last.causal.orientation, 'future');
    near(last.properTime, role === 'light' ? 0 : 4); near(last.lambda, 5);
    assert.equal(last.event.modelRevision, l.modelRevision); assert.ok(last.diagnostics);
  }
  assert.throws(() => make({ velocity: [.8, .8, 0] })); assert.throws(() => make({ duration: -1 }));
  assert.throws(() => make({ role: 'light', velocity: [0, 0, 0] }));
  const piece = make({ corners: [{ lambda: 2, velocity: [0, .8, 0] }] });
  const [a, b] = piece.segments;
  assert.deepEqual(a.samples.at(-1).event, b.samples[0].event); assert.notDeepEqual(a.samples.at(-1).u, b.samples[0].u);
  near(b.samples.at(-1).properTime, 3.4); assert.ok(b.corner);
  const partial = make({}, { maxSteps: 2 }); assert.equal(partial.integrationStatus, 'partial'); assert.equal(partial.termination.reason, 'budget-exceeded');
  assert.equal(partial.segments[0].samples.length, 3); assert.equal(atTime(partial, 5), null);
});

test('spatial slices use inverse metric for causal character and pull back the covariant metric', () => {
  assert.deepEqual(sliceGeometry(rt, event).induced, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
  for (const grad of [[1, 1, 0, 0], [0, 1, 0, 0]]) {
    const s = sliceGeometry(rt, event, grad); assert.equal(s.spacelike, false); assert.equal(s.induced, null);
  }
  const tilted = sliceGeometry(rt, event, [1, -.5, 0, 0], [[.5, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]);
  near(tilted.normalNorm, -.75); near(tilted.induced[0][0], .75);
});

test('non-monotonic slices refine crossings, find grazing roots, and report unresolved sampling', () => {
  const l = make();
  const f = fn => intersectSlice(l, { value: 0, evaluate: q => fn(q[0]) });
  let roots = f(t => (t - .87) * (t - 3.41));
  assert.equal(roots.events.length, 2); near(roots.events[0].sample.lambda, .87); near(roots.events[1].sample.lambda, 3.41);
  assert.ok(roots.unresolved.length);
  roots = f(t => (t - 1.071) ** 2); assert.equal(roots.events.length, 1); near(roots.events[0].sample.lambda, 1.071, 1e-7);
  assert.equal(roots.events[0].kind, 'tangent');
  const coincident = intersectSlice(l, coordinateSlice(2, 0)); assert.ok(coincident.coincidentRanges.length); assert.equal(coincident.unresolved.length, 0);
  assert.ok(f(() => NaN).unresolved.length); assert.ok(intersectSlice(l, {}).unresolved.length);
  const one = intersectSlice(l, coordinateSlice(0, 2.1)); assert.equal(one.events.length, 1); near(one.events[0].sample.lambda, 2.1); assert.equal(one.unresolved.length, 0);
});

test('hidden-axis light ray, fixed sections, and ambiguous projected picking preserve all four coordinates', () => {
  const light = make({ id: 'ray', role: 'light', velocity: [0, 1, 0] });
  const p = projectSegments(light, { axes: [1, 0] });
  assert.ok(p.primitives.flat().every(v => v.coords[0] === 0 && v.sample.causal.kind === 'null'));
  const collapse = pickEvent([0,0],p.pickIndex,{screen:()=>[0,0]});
  assert.equal(collapse.ranges.length,light.segments[0].samples.length-1);
  assert.ok(collapse.constraintsNeeded);
  const h = intersectSlice(light, coordinateSlice(2, 0)); assert.equal(h.events.length, 1); near(h.events[0].sample.lambda, 0);
  const fixed = projectSegments(light, { axes: [1, 0], fixed: { 2: 0, 3: 0 } }); assert.ok(fixed.omittedRanges.length);
  assert.ok(fixed.primitives.flat().every(v => v.sample.lambda === 0));
  const other = make({ id: 'elsewhere', initial: [0, 0, 7, 8], velocity: [0, 0, 0] });
  const q = projectSegments(other, { axes: [1, 0] });
  const hits = pickEvent([0, 1.1], [...p.pickIndex, ...q.pickIndex], { screen: v => v, tolerance: .001 });
  assert.equal(hits.candidates.length, 2); assert.ok(hits.constraintsNeeded);
  assert.deepEqual(hits.candidates.map(r => r.sample.event.q[3]), [0, 8]);
  for (const hit of hits.candidates) assert.ok(Number.isFinite(hit.sample.interpolation.estimatedError));
});

test('time browsing restricts interpolation to a continuous accepted interval and records the source', () => {
  const l = make(); const ref = atTime(l, 1.234);
  near(ref.sample.event.q[1], 1.234 * .6); near(ref.sample.properTime, 1.234 * .8);
  assert.equal(ref.sample.causal.kind, 'timelike'); assert.equal(ref.sample.interpolation.segment, 0);
  near(ref.sample.interpolation.estimatedError, 0); assert.equal(atTime(l, -1), null);
  assert.ok(stepTime(l, ref, 'ArrowLeft').sample.lambda < ref.sample.lambda);
  assert.ok(stepTime(l, ref, 'ArrowRight').sample.lambda > ref.sample.lambda);
  near(stepTime(l, ref, 'Home').sample.lambda, 0); near(stepTime(l, ref, 'End').sample.lambda, 5);
  const seg = l.segments[0], a = seg.samples[0], b = seg.samples[1];
  const gap={...l,segments:[{...seg,samples:[a,null,b]}]};
  assert.equal(atTime(gap,.1),null);
  assert.ok(projectSegments(gap,{axes:[1,0]}).primitives.every(run=>run.length===1));
  assert.ok(intersectSlice(gap,coordinateSlice(0,.1)).unresolved.length);
  for (const segments of [[{ ...seg, samples: [a] }, { ...seg, samples: [b] }], [{ ...seg, samples: [a, b], dense: [] }],
  [{ ...seg, samples: [a, { ...b, event: { ...b.event, chartId: 'other' } }] }]]) assert.equal(atTime({ ...l, segments }, .1), null);
});
