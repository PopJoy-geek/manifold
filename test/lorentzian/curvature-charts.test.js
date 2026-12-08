import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as lab from '../../src/math/lorentzian/index.js';
import {
  ok, near, chart, definition, runtime, tangent, rindler, reference, rindlerRun, atlas, expanding, completed,
  maxError, basis, four, diag
} from '../../test-support/lorentzian-fixtures.js';

test('de Sitter: every Riemann component and all three contractions match analytical signs', t => {
  const H = .4, d = definition([expanding]); d.parameters = [{ id: 'H', default: H, permittedRange: [0, 1] }];
  const rt = runtime(d);
  for (const time of [0, .7, 1.3]) {
    const e = rt.event([time, .2, -.4, .7]), g = ok(rt.at(e.q)).g;
    const { lowered, ricci, scalar, einstein, diagnostics } = ok(lab.curvatureAt(rt, e));
    let riemannError = 0, ricciError = 0, einsteinError = 0;
    for (let a = 0; a < 4; a++)for (let b = 0; b < 4; b++) {
      ricciError = Math.max(ricciError, Math.abs(ricci[a][b] - 3 * H * H * g[a][b]));
      einsteinError = Math.max(einsteinError, Math.abs(einstein[a][b] + 3 * H * H * g[a][b]));
      for (let c = 0; c < 4; c++)for (let j = 0; j < 4; j++) {
        const analytical = H * H * (g[a][c] * g[b][j] - g[a][j] * g[b][c]);
        riemannError = Math.max(riemannError, Math.abs(lowered[a][b][c][j] - analytical));
      }
    }
    near(riemannError, 0, 4e-9); near(ricciError, 0, 4e-9); near(einsteinError, 0, 4e-9); near(scalar, 12 * H * H, 4e-9);
    for (const field of ['metricCompatibility', 'bianchi', 'ricciSymmetry', 'einsteinSymmetry', 'riemannSymmetry']) near(diagnostics[field], 0, 4e-9);
    t.diagnostic(JSON.stringify({
      H, time, riemannError, ricciError, einsteinError, scalar, scalarError: scalar - 12 * H * H,
      stepDifference: diagnostics.stepDifference, outerSteps: diagnostics.outerSteps
    }));
  }
  const e = rt.event([.7, 0, 0, 0]);
  assert.deepEqual(Object.keys(ok(lab.curvatureAt(rt, e, { requested: ['scalar'] }))).sort(), ['diagnostics', 'scalar']);
  const fail = lab.curvatureAt(rt, e, { requested: ['ricci', 'scalar'], precisionBudget: 0 });
  assert.equal(fail.ok, false); assert.equal(fail.error.code, 'precision-budget'); assert.equal(fail.value, undefined);
  assert.equal(lab.curvatureAt(rt, e, { requested: ['invalid'] }).ok, false);
});

test('flat Cartesian and nonlinear Rindler charts; analytic and finite metric derivatives', () => {
  for (const c of [chart('cart'), rindler, { ...rindler, metricDerivativeAt: undefined }]) {
    const rt = runtime(definition([c])), e = rt.event([.1, 2, 0, 0]);
    const data = ok(rt.connectionAt(e.q)), curvedCoordinates = c.id === 'rindler';
    near(data.gamma[1][0][0], curvedCoordinates ? 2 : 0, 1e-10); near(data.gamma[0][1][0], curvedCoordinates ? .5 : 0, 1e-10);
    const R = ok(lab.curvatureAt(rt, e));
    near(Math.max(...R.riemann.flat(3).map(Math.abs)), 0, c.metricDerivativeAt ? 1e-8 : 5e-7);
    if (!c.metricDerivativeAt) assert.equal(R.diagnostics.innerSteps[0].length, 4);
  }
  const edge = runtime(definition([chart('edge', { domain: ([t]) => ({ valid: t >= 0 }), metricDerivativeAt: undefined })]));
  assert.ok(edge.connectionAt([0, 0, 0, 0]).warnings.includes('one-sided-metric-derivative'));
  const malformed = runtime(definition([chart('bad', { metricDerivativeAt: () => Array(4) })]));
  assert.equal(malformed.connectionAt([0, 0, 0, 0]).ok, false);
});

test('nonlinear chart transitions validate independent derivatives, metric, orientations and tangent round trips', t => {
  const rt = runtime(atlas()), q = reference(.5).q, event = rt.event(q), u = reference(.5).u;
  const v = tangent(event, u), a = ok(lab.changeChart(rt, event, [v], 'cart'));
  near(maxError(a.event.q, [.5, 2, 0, 0]), 0); near(maxError(a.vectorList[0].components, basis(0)), 0);
  const back = ok(lab.changeChart(rt.inChart('cart'), a.event, a.vectorList, 'rindler'));
  near(maxError(back.event.q, q), 0); near(maxError(back.vectorList[0].components, u), 0);
  for (const key of ['jacobianDerivativeResidual', 'inverseJacobianResidual', 'eventRoundTripResidual', 'tangentRoundTripResidual',
    'metricPushforwardResidual', 'metricRoundTripResidual']) assert.ok(a.diagnostics[key] <= 1);
  near(ok(rt.connectionAt(q)).gamma[1][0][0], q[1]); near(ok(rt.inChart('cart').connectionAt(a.event.q)).gamma[1][0][0], 0);
  t.diagnostic(JSON.stringify({
    roundTripEvent: maxError(back.event.q, q), roundTripTangent: maxError(back.vectorList[0].components, u),
    normalizedJacobian: a.diagnostics.jacobianDerivativeResidual, normalizedMetric: a.diagnostics.metricPushforwardResidual
  }));
  const one = atlas(); const [forward, reverse] = one.transitions;
  delete forward.reverseTransitionId; forward.inverseMap = reverse.map; one.transitions = [forward];
  const single = runtime(one);
  const moved = ok(lab.changeChart(single, single.event(q), [], 'cart'));
  const restored = ok(lab.changeChart(single.inChart('cart'), moved.event, [], 'rindler'));
  near(maxError(restored.event.q, q), 0);
});

test('chart registration is atomic for missing inverse, map/J mismatch, bad metric and reversed time', () => {
  for (const corrupt of [
    d => delete d.transitions[0].reverseTransitionId,
    d => d.transitions[0].jacobianAt = () => diag(1, 1, 1, 1),
    d => d.transitions[1].map = () => [0, 2, 0, 0],
    d => d.transitions[1].jacobianAt = () => diag(0, 0, 1, 1),
    d => d.charts[1].metricAt = () => diag(-2, 1, 1, 1),
    d => d.charts[1].futureTimelikeAt = () => [-1, 0, 0, 0],
    d => d.transitions[0].validationPoints = [[.2, -1, 0, 0]]
  ]) {
    const d = atlas(), registry = new Map(); corrupt(d);
    const result = lab.registerSpacetime(registry, d);
    assert.equal(result.ok, false); assert.equal(registry.size, 0);
  }
});

test('integration switches charts at an accepted event; paths carry their own chart for quadrature and transport', () => {
  const rt = runtime(atlas());
  const solve = rindlerRun(rt, .03125, 1, { chartPolicy: { transitions: [{ lambda: .5, chartId: 'cart' }] } });
  const data = completed(solve);
  near(maxError(data.lastAccepted.event.q, [1, 2, 0, 0]), 0, 2e-9);
  const path = ok(lab.pathFromTrajectory(rt, solve));
  near(completed(lab.properTime(rt, path)).valueInternal, 1, 2e-8);
  const f = completed(lab.transportVector(rt, { path, initial: tangent(rt.event(reference(0).q), basis(1)), stepSize: .015625 }));
  near(maxError(f.lastAccepted.V, basis(1)), 0, 2e-7);
  const b = completed(lab.transportVector(rt, { path, initial: tangent(f.lastAccepted.event, f.lastAccepted.V), lambdaRange: [1, 0], stepSize: .015625 }));
  near(maxError(b.lastAccepted.V, basis(1)), 0, 2e-7);
});

test('public math entry has only transitive pure math imports; default application cannot reach the new engine', () => {
  function dependencies(entry, mathOnly) {
    const seen = new Set();
    function walk(file) {
      if (seen.has(file.href)) return;
      seen.add(file.href);
      const source = readFileSync(file, 'utf8');
      for (const [, id] of source.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g)) {
        if (mathOnly) assert.ok(id.startsWith('.') && new URL(id, file).pathname.includes('/src/math/'), id);
        if (id.startsWith('.') && id.endsWith('.js')) walk(new URL(id, file));
      }
    }
    walk(new URL(entry, import.meta.url)); return [...seen];
  }
  assert.ok(dependencies('../../src/math/lorentzian/index.js', true).length > 12);
  assert.ok(dependencies('../../src/main.js', false).every(url => !url.includes('/math/lorentzian/')));
});
