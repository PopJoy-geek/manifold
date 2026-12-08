import test from 'node:test';
import assert from 'node:assert/strict';
import * as lab from '../../src/math/lorentzian/index.js';
import { ok, near, chart, definition, runtime, eta, diag, basis, four, tangent, rindler } from '../../test-support/lorentzian-fixtures.js';

const off = chart('null-coordinate', { metricAt: () => [[0, 1, 0, 0], [1, 1, 0, 0], basis(2), basis(3)], futureTimelikeAt: () => [1, -1, 0, 0] });

test('inertia uses eigenvalues, handles scaled determinants, checks optional inverse', () => {
  for (const scale of [1e-70, 1, 1e70]) {
    const m = ok(lab.validateLorentzMetric(diag(-2 * scale, 3 * scale, 4 * scale, 5 * scale)));
    assert.deepEqual(m.inertia, { negative: 1, positive: 3, zero: 0 });
    near(m.determinant / scale ** 4, -120, 1e-12); near(m.inverse[0][0] * scale, -.5); near(m.inverseResidual, 0);
  }
  const mixed = ok(lab.validateLorentzMetric(off.metricAt()));
  near(mixed.inverse[0][0], -1); near(mixed.determinant, -1);
  for (const [g, code] of [[diag(-1, 1, 1, 0), 'degenerate'], [diag(1, 1, 1, 1), 'wrong-inertia'],
  [diag(-1, -1, 1, 1), 'wrong-inertia'], [diag(-1, 1, 1, 1e-15), 'ill-conditioned'],
  [diag(-1e100, 1e100, 1e100, 1e100), 'out-of-range'], [diag(-1e-100, 1e-100, 1e-100, 1e-100), 'out-of-range'],
  [[...eta.slice(0, 3), [0, 1, 0, 1]], 'asymmetric']]) assert.equal(lab.validateLorentzMetric(g).error.code, code);
  for (const bad of [null, [[]], Array(4), diag(-1, 1, NaN, 1)]) assert.equal(lab.validateLorentzMetric(bad).ok, false);
  assert.equal(lab.validateLorentzMetric(eta, { analyticInverse: diag(1, 1, 1, 1) }).error.code, 'invalid-inverse');
});

test('runtime validates registry transaction, chart coordinates, metric callbacks, units and identity', () => {
  const d = definition(), reg = new Map();
  ok(lab.registerSpacetime(reg, d)); assert.equal(lab.registerSpacetime(reg, d).ok, false);
  assert.equal(lab.defineSpacetime({ ...d, dimension: 3 }).ok, false);
  assert.equal(lab.createSpacetimeRuntime(reg, d.id, { chartId: 'missing' }).ok, false);
  assert.equal(lab.createSpacetimeRuntime(reg, d.id, { parameters: { unexpected: 1 } }).ok, false);
  const rt = runtime(d, { lengthUnitMeters: 299792458 }), e = rt.event([0, 0, 0, 0]);
  near(rt.seconds(1), 1);
  assert.equal(rt.at(Array(4)).ok, false);
  const other = runtime(d).event(e.q);
  assert.equal(lab.signedProduct(rt, e, tangent(other, basis(0)), tangent(e, basis(1))).ok, false);
  d.charts[0].metricAt = () => null;
  near(ok(rt.at(e.q)).determinant, -1);
});

test('causal classes, scaled near-cone uncertainty, orientation and original components', () => {
  const rt = runtime(), e = rt.event([0, 0, 0, 0]);
  for (const [v, kind, orientation, expectedClass] of [
    [[1.25, .75, 0, 0], 'timelike', 'future'], [[-1, 0, 0, 0], 'timelike', 'past'], [basis(1), 'spacelike', 'undefined'],
    [[0, 0, 0, 0], 'zero', 'undefined'], [[-1, -1, 0, 0], 'null', 'past', 'null'], [[1, 1, 0, 0], 'null', 'future', 'null']
  ]) {
    const frozen = Object.freeze([...v]);
    const c = ok(lab.classifyTangent(rt, e, tangent(e, frozen), { expectedClass }));
    assert.equal(c.kind, kind); assert.equal(c.orientation, orientation);
    near(c.normSquared, ok(lab.signedProduct(rt, e, tangent(e, v), tangent(e, v))));
  }
  for (const scale of [1e-100, 1, 1e100]) {
    const c = ok(lab.classifyTangent(rt, e, tangent(e, [scale, scale * (1 + 1e-15), 0, 0])));
    assert.equal(c.kind, 'near-null'); assert.ok(Math.abs(c.scaledResidual) <= c.uncertainty);
  }
  assert.equal(lab.classifyTangent(rt, e, tangent(e, basis(1)), { expectedClass: 'null' }).error.code, 'constraint-violation');
});

test('observer tetrads: rest, boosted, Rindler, off-diagonal; independent Gram verification', t => {
  const cases = [[runtime(), [0, 0, 0, 0], [1, 0, 0, 0]], [runtime(), [0, 0, 0, 0], [1.25, .75, 0, 0]],
  [runtime(definition([rindler])), [0, 2, 0, 0], [.5, 0, 0, 0]], [runtime(definition([off])), [0, 0, 0, 0], [1, -1, 0, 0]]];
  for (const [rt, q, u] of cases) {
    const e = rt.event(q), U = tangent(e, u), seeds = [1, 2, 3].map(i => tangent(e, basis(i)));
    const { frame, diagnostics } = ok(lab.constructObserverFrame(rt, e, { U, seeds }));
    assert.deepEqual(ok(lab.validateObserverFrame(rt, e, frame)), diagnostics);
    assert.equal(diagnostics.orientationStatus, 'future');
    for (const key of ['timelikeNormalizationResidual', 'orthogonalityResidual', 'spatialOrthonormalityResidual']) near(diagnostics[key], 0);
    if (u[1] === .75) { near(frame.e1.components[0], .75); near(frame.e1.components[1], 1.25); }
    t.diagnostic(JSON.stringify({ chart: rt.chartId, u, ...diagnostics }));
    assert.equal(lab.validateObserverFrame(rt, e, { ...frame, e2: frame.e1 }).ok, false);
  }
});

test('observer input rejection and explicit positive normalization scale', () => {
  const rt = runtime(), e = rt.event(four(() => 0));
  const build = (u, seeds) => lab.constructObserverFrame(rt, e, { U: tangent(e, u), seeds: seeds.map(v => tangent(e, v)) });
  const seeds = [basis(1), basis(2), basis(3)];
  for (const u of [[2, 0, 0, 0], [-1, 0, 0, 0], basis(1), [NaN, 0, 0, 0]]) assert.equal(build(u, seeds).ok, false);
  for (const bad of [basis(0), basis(1), [0, 1, 1e-10, 0], [0, Infinity, 0, 0]]) assert.equal(build(basis(0), [basis(1), bad, basis(3)]).ok, false);
  const normalized = ok(lab.normalizeObserver(rt, e, tangent(e, [2, 0, 0, 0])));
  near(normalized.scale, .5); assert.deepEqual(normalized.U.components, basis(0));
});
