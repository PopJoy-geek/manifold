import { coordinateUnits, curvatureAt } from '../index.js';
import { unwrap } from '../results.js';
import { modelRuntime, registerModel } from './catalog.js';

export const lapseSquared = (r, m) => (r - 2 * m) / r;
// Keep fixed-step trajectories clear of the static chart's divergent coefficients.
// Metric evaluation remains available on the exterior subject to conditioning.
export const integrationFloor = m => 2.2 * m;
const diag = entries => entries.map((v, i) => entries.map((_, j) => i === j ? v : 0));

function domain(q, { m }) {
  const [, r, theta] = q;
  if (!q.every(Number.isFinite)) return { valid: false, boundaryId: 'nonfinite' };
  if (r <= 2 * m) return { valid: false, boundaryId: 'static-chart-boundary' };
  if (theta <= 0 || theta >= Math.PI) return { valid: false, boundaryId: 'polar-axis' };
  if (Math.sin(theta) < 1e-6) return { valid: false, boundaryId: 'polar-conditioning' };
  if (lapseSquared(r, m) < 1e-6) return { valid: false, boundaryId: 'horizon-conditioning' };
  return { valid: true };
}
function entries([, r, theta], { m }) {
  const f = lapseSquared(r, m);
  return [-f, 1 / f, r * r, (r * Math.sin(theta)) ** 2];
}
const chart = {
  id: 'static', name: { en: 'Exterior static coordinates', zh: '外部静态坐标' },
  axes: ['t', 'r', 'θ', 'φ'].map((id, i) => ({
    id, label: id, unit: ['s', 'm', 'rad', 'rad'][i], role: i ? 'space' : 'time',
    ...[coordinateUnits.seconds, coordinateUnits.metres, coordinateUnits.radians, coordinateUnits.radians][i],
    ...(i === 3 ? { period: 2 * Math.PI } : {})
  })),
  domain, stepDomain: ({ start, end }, { m }) => ({
    valid: Math.min(start[1], end[1]) > integrationFloor(m), boundaryId: 'near-horizon-integration-limit'
  }),
  metricAt: (q, p) => diag(entries(q, p)),
  inverseMetricAt: (q, p) => diag(entries(q, p).map(x => 1 / x)),
  metricDerivativeAt: ([, r, theta], { m }) => {
    const f = lapseSquared(r, m), df = 2 * m / r ** 2;
    return [[0, 0, 0, 0], [-df, -df / f ** 2, 2 * r, 2 * r * Math.sin(theta) ** 2],
      [0, 0, 0, theta === Math.PI / 2 ? 0 : r ** 2 * Math.sin(2 * theta)], [0, 0, 0, 0]].map(diag);
  },
  futureTimelikeAt: ([, r], { m }) => [1 / Math.sqrt(lapseSquared(r, m)), 0, 0, 0]
};
const experiments = [
  ['clocks', 'Static clocks', '静止钟'], ['light', 'Radial light', '径向光线'], ['particle', 'Free fall', '自由落体']
];
export const schwarzschild = {
  id: 'schwarzschild', name: { en: 'Schwarzschild exterior', zh: '史瓦西外部时空' },
  dimension: 4, signature: [-1, 1, 1, 1], defaultChartId: chart.id, charts: [chart], transitions: [],
  parameters: [{ id: 'm', default: 1, unit: 'GM/(c²L₀)' }], validateParameters: ({ m }) => m > 0,
  initialConditions(p, chartId) {
    const event = { chartId, q: [0, 6 * p.m, Math.PI / 2, 0] };
    return experiments.map(([id]) => ({
      id, event, tangent: { baseEvent: event, components: id === 'light' ? [1.5, 1, 0, 0] : chart.futureTimelikeAt(event.q, p) },
      expectedClass: id === 'light' ? 'null' : 'timelike', parameterKind: id === 'light' ? 'affine' : 'proper-time', lambda0: 0
    }));
  },
  experiments: experiments.map(([id, en, zh]) => ({ id, name: { en, zh }, initialDataId: id, allowedCharts: ['static'] }))
};
registerModel(schwarzschild);
export const schwarzschildRuntime = (m = 1, lengthUnitMeters = 1000) =>
  modelRuntime(schwarzschild.id, { parameters: { m }, lengthUnitMeters });

export function exteriorCurvature(rt, event, outerStep = 1e-4) {
  const result = curvatureAt(rt, event, { derivativePolicy: { outerStep }, requested: ['lowered', 'ricci', 'scalar'] });
  if (!result.ok) return result;
  const { lowered } = result.value, inverse = unwrap(rt.at(event.q)).inverse;
  let K = 0;
  for (const [a, A] of lowered.entries()) for (const [b, B] of A.entries())
    for (const [c, C] of B.entries()) for (const [d, v] of C.entries())
      K += v * v * inverse[a][a] * inverse[b][b] * inverse[c][c] * inverse[d][d];
  const reference = 48 * rt.parameters.m ** 2 / event.q[1] ** 6;
  const reliable = Number.isFinite(K) && reference > 0 && Math.abs(K / reference - 1) <= 1e-5;
  if (!reliable) result.warnings.push('kretschmann-precision');
  return { ...result, value: { ...result.value, K: reliable ? K : null, reference } };
}
