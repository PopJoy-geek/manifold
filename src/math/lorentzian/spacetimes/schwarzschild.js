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
// Advanced time convention v = t + r*, with no additive constant.
export function tortoise(r, m) {
  if (!(r > 2 * m)) throw new RangeError('Static chart requires r > 2m.');
  return r + 2 * m * Math.log((r - 2 * m) / (2 * m));
}
export const interiorFloor = m => .5 * m;
const ef = {
  id: 'ingoing-ef', name: { en: 'Ingoing Eddington–Finkelstein', zh: '入射 Eddington–Finkelstein' },
  axes: [{ ...chart.axes[0], id: 'v', label: 'v' }, ...chart.axes.slice(1)],
  domain: (q) => {
    if (!q.every(Number.isFinite) || q[1] <= 0) return { valid: false, boundaryId: 'physical-singularity' };
    return { valid: q[2] > 0 && q[2] < Math.PI && Math.sin(q[2]) >= 1e-6, boundaryId: 'polar-axis' };
  },
  stepDomain: ({start,end}, {m}) => ({ valid: Math.min(start[1],end[1]) > interiorFloor(m), boundaryId: 'singularity-safety-limit' }),
  metricAt: ([,r,theta], {m}) => [[-lapseSquared(r,m),1,0,0],[1,0,0,0],[0,0,r*r,0],[0,0,0,(r*Math.sin(theta))**2]],
  inverseMetricAt: ([,r,theta], {m}) => [[0,1,0,0],[1,lapseSquared(r,m),0,0],[0,0,1/(r*r),0],[0,0,0,1/(r*Math.sin(theta))**2]],
  metricDerivativeAt: ([,r,theta], {m}) => [[0,0,0,0],[-2*m/r**2,0,2*r,2*r*Math.sin(theta)**2],
    [0,0,0,theta === Math.PI/2 ? 0 : r*r*Math.sin(2*theta)],[0,0,0,0]].map(diag),
  futureTimelikeAt: ([,r], {m}) => [1,-m/r,0,0]
};
function transition(from, to, sign) {
  return {
    id: from + '-to-' + to, from, to, reverseTransitionId: to + '-to-' + from,
    overlap: (q, p) => domain(q,p).valid,
    map: ([time,r,theta,phi], {m}) => [time + sign*tortoise(r,m),r,theta,phi],
    jacobianAt: ([,r], {m}) => [[1,sign/lapseSquared(r,m),0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]
  };
}
const experiments = [
  ['clocks', 'Static clocks', '静止钟'], ['light', 'Radial light', '径向光线'], ['particle', 'Free fall', '自由落体'],
  ['horizon','Observer through the horizon','观察者跨越视界'], ['radial-ef','Horizon and interior light rays','视界与内部光线'],
  ['photon','Photon sphere','光子球'], ['bending','Light bending','引力光偏折']
];
export const schwarzschild = {
  id: 'schwarzschild', name: { en: 'Schwarzschild spacetime', zh: '史瓦西时空' },
  dimension: 4, signature: [-1, 1, 1, 1], defaultChartId: chart.id, charts: [chart, ef], transitions: [transition(chart.id, ef.id, 1), transition(ef.id, chart.id, -1)],
  parameters: [{ id: 'm', default: 1, unit: 'GM/(c²L₀)' }], validateParameters: ({ m }) => m > 0,
  initialConditions(p, chartId) {
    const r = 6 * p.m, f = lapseSquared(r,p.m);
    return experiments.map(([id]) => {
      const light = ['light','radial-ef','photon','bending'].includes(id);
      const radius = id === 'photon' ? 3*p.m : r;
      const event = { chartId, q: [0,radius,Math.PI/2,0] };
      let u = light ? [1/f,1,0,0] : chart.futureTimelikeAt(event.q,p);
      if (id === 'radial-ef') u = [1/f,-1,0,0];
      if (id === 'bending') u = [1/f,-Math.sqrt(1-f),0,1/r];
      if (id === 'horizon') u = [1/f,-Math.sqrt(2*p.m/r),0,0];
      if (id === 'photon') u = [3,0,0,1/(Math.sqrt(3)*p.m)];
      if (chartId === ef.id) u = [u[0]+u[1]/lapseSquared(radius,p.m), ...u.slice(1)];
      return { id,event,tangent:{baseEvent:event,components:u}, expectedClass:light?'null':'timelike',
        parameterKind:light?'affine':'proper-time',lambda0:0 };
    });
  },
  experiments: experiments.map(([id,en,zh]) => ({id,name:{en,zh},initialDataId:id,allowedCharts:[chart.id,ef.id]}))
};
registerModel(schwarzschild);
export const schwarzschildRuntime = (m = 1, lengthUnitMeters = 1000) =>
  modelRuntime(schwarzschild.id, { parameters: { m }, lengthUnitMeters });

export function schwarzschildCurvature(rt, event, outerStep = rt.chartId === ef.id ? 5e-5 : 1e-4) {
  const result = curvatureAt(rt, event, { derivativePolicy: { outerStep }, requested: ['lowered', 'ricci', 'scalar'] });
  if (!result.ok) return result;
  const { lowered } = result.value, inverse = unwrap(rt.at(event.q)).inverse;
  // Raise one index at a time, including the EF inverse's off-diagonal terms.
  const flat = lowered.flat(3);
  let raised = flat;
  for (const stride of [64,16,4,1]) {
    const previous = raised;
    raised = previous.map((_, i) => {
      const axis = Math.floor(i / stride) % 4;
      return inverse[axis].reduce((sum, g, j) => sum + g * previous[i + (j-axis)*stride], 0);
    });
  }
  const K = flat.reduce((sum, v, i) => sum + v*raised[i], 0);
  const reference = 48 * rt.parameters.m ** 2 / event.q[1] ** 6;
  const reliable = Number.isFinite(K) && reference > 0 && Math.abs(K / reference - 1) <= 1e-5;
  if (!reliable) result.warnings.push('kretschmann-precision');
  return { ...result, value: { ...result.value, K: reliable ? K : null, reference } };
}

// Stage 4 public name retained for existing callers.
export { schwarzschildCurvature as exteriorCurvature };
