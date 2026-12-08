import assert from 'node:assert/strict';
import * as lab from '../src/math/lorentzian/index.js';

export const four = fn => Array.from({ length: 4 }, (_, i) => fn(i));
export const diag = (...entries) => four(i => four(j => i === j ? entries[i] : 0));
export const eta = diag(-1, 1, 1, 1);
export const basis = i => four(j => Number(i === j));
export const zeroDG = () => four(() => diag(0, 0, 0, 0));
export const tangent = (baseEvent, components) => ({ baseEvent, components });
export function ok(result) { assert.equal(result.ok, true, JSON.stringify(result.error)); return result.value; }
export function completed(result) { assert.equal(result.status, 'completed', JSON.stringify(result.termination)); return result.value; }
export function near(got, want, tol = 1e-12) { assert.ok(Math.abs(got - want) <= tol, got + ' vs ' + want + ' tolerance ' + tol); }
export const maxError = (x, y) => Math.max(...x.map((v, i) => Math.abs(v - y[i])));
export function chart(id, additions = {}) {
  return {
    id, name: { zh: id, en: id }, axes: ['time', 'x', 'y', 'z'].map(id => ({ id, label: id, unit: 'internal', role: id === 'time' ? 'time' : 'space', toInternal: x => x, fromInternal: x => x })),
    domain: () => ({ valid: true }), metricAt: () => eta, metricDerivativeAt: zeroDG, futureTimelikeAt: () => basis(0), ...additions
  };
}
export function definition(charts = [chart('cart')], transitions = []) {
  return {
    id: 'fixture', name: { zh: '解析夹具', en: 'analytic fixture' }, dimension: 4, signature: [-1, 1, 1, 1],
    parameters: [], defaultChartId: charts[0].id, charts, transitions, initialConditions: () => [], experiments: []
  };
}
export function runtime(d = definition(), options = {}) {
  const registry = new Map();
  ok(lab.registerSpacetime(registry, d));
  return ok(lab.createSpacetimeRuntime(registry, d.id, options));
}
export const rindler = chart('rindler', {
  domain: ([, x]) => ({ valid: x > 0 }),
  metricAt: ([, x]) => diag(-x * x, 1, 1, 1),
  metricDerivativeAt: ([, x]) => { const d = zeroDG(); d[1][0][0] = -2 * x; return d; },
  futureTimelikeAt: ([, x]) => [1 / x, 0, 0, 0]
});
export function reference(lambda) {
  const x = Math.sqrt(4 - lambda * lambda);
  return { q: [Math.atanh(lambda / 2), x, 0, 0], u: [2 / (x * x), -lambda / x, 0, 0] };
}
export function rindlerRun(rt, h, end = 1, extra = {}) {
  const event = rt.event([0, 2, 0, 0]);
  return lab.solveSpacetimeGeodesic(rt, {
    event, tangent: tangent(event, [.5, 0, 0, 0]), expectedClass: 'timelike',
    parameterKind: 'proper-time', lambdaRange: [0, end], stepSize: h, tolerances: { norm: 1e-3 }, ...extra
  });
}
export function atlas() {
  const map = ([t, x, y, z]) => [x * Math.sinh(t), x * Math.cosh(t), y, z];
  const inverseMap = ([T, X, y, z]) => [Math.atanh(T / X), Math.sqrt((X - T) * (X + T)), y, z];
  const jacobianAt = ([t, x]) => [[x * Math.cosh(t), Math.sinh(t), 0, 0], [x * Math.sinh(t), Math.cosh(t), 0, 0], basis(2), basis(3)];
  const reverseJacobian = ([T, X]) => {
    const r = Math.sqrt((X - T) * (X + T));
    return [[X / (r * r), -T / (r * r), 0, 0], [-T / r, X / r, 0, 0], basis(2), basis(3)];
  };
  return definition([rindler, chart('cart')], [
    {
      id: 'forward', from: 'rindler', to: 'cart', overlap: ([, x]) => x > 0, map, jacobianAt, reverseTransitionId: 'back',
      validationPoints: [[.3, 2, 0, 0], [.1, .05, 0, 0]]
    },
    {
      id: 'back', from: 'cart', to: 'rindler', overlap: ([t, x]) => x > Math.abs(t), map: inverseMap, jacobianAt: reverseJacobian,
      reverseTransitionId: 'forward', validationPoints: [[.2, 2, 0, 0]]
    }]);
}
export const expanding = chart('deSitter', {
  metricAt: ([t], { H }) => {
    const a2 = Math.exp(2 * H * t); return diag(-1, a2, a2, a2);
  }, metricDerivativeAt: ([t], { H }) => {
    const d = zeroDG(), v = 2 * H * Math.exp(2 * H * t); d[0] = diag(0, v, v, v); return d;
  }
});
export function curve(rt, f, range = [0, 1]) {
  return {
    segments: [{
      chartId: rt.chartId, lambdaRange: range, at(t) {
        const { q, u } = f(t); return { event: rt.event(q), u };
      }
    }]
  };
}
