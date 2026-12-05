import { coordinateUnits, SPEED_OF_LIGHT, registerSpacetime, createSpacetimeRuntime } from '../index.js';
import { matrixVectorMultiply } from '../../matrix.js';
import { atomic, checkArray, finite, four, requireValue, unwrap } from '../results.js';

export function boostMatrix(beta) {
  if (!Number.isFinite(beta) || Math.abs(beta) >= 1) throw new RangeError('A boost requires finite |β| < 1.');
  const gamma = 1 / Math.sqrt((1 - beta) * (1 + beta));
  return [[gamma, -gamma * beta, 0, 0], [-gamma * beta, gamma, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
}

const metric = () => [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
const origin = () => [0, 0, 0, 0];
const axes = ['ct', 'x', 'y', 'z'].map((id, i) => ({
  id, label: id, role: i === 0 ? 'time' : 'space', unit: i === 0 ? 's' : 'm',
  ...(i === 0 ? coordinateUnits.seconds : coordinateUnits.metres),
}));
function chart(id, en, zh) {
  return {
    id, name: { en, zh }, axes, metricAt: metric, inverseMetricAt: metric,
    domain: q => ({ valid: Array.isArray(q) && q.length === 4 && Array.from(q).every(Number.isFinite) }),
    metricDerivativeAt: () => four(() => four(() => origin())), futureTimelikeAt: () => [1, 0, 0, 0]
  };
}
function transition(from, to, sign) {
  return {
    id: from + '-to-' + to, from, to, reverseTransitionId: to + '-to-' + from,
    overlap: () => true, validationPoints: [origin(), [2, -1, 1, 3]],
    jacobianAt: (_, p) => boostMatrix(sign * p.beta),
    map: (q, p) => matrixVectorMultiply(boostMatrix(sign * p.beta), q)
  };
}

export const minkowski = {
  id: 'minkowski', name: { en: 'Minkowski spacetime', zh: '闵可夫斯基时空' },
  dimension: 4, signature: [-1, 1, 1, 1], defaultChartId: 'cartesian',
  parameters: [{ id: 'beta', default: 0.6, permittedRange: [-1, 1], unit: 'v/c' }],
  validateParameters: ({ beta }) => Math.abs(beta) < 1,
  charts: [chart('cartesian', 'Laboratory frame S', '实验室系 S'), chart('boosted', 'Moving frame S′', '运动系 S′')],
  transitions: [transition('cartesian', 'boosted', 1), transition('boosted', 'cartesian', -1)],
  initialConditions: (_, chartId) => {
    const event = { chartId, q: origin() };
    return [{
      id: 'rest', event, tangent: { baseEvent: event, components: [1, 0, 0, 0] },
      expectedClass: 'timelike', parameterKind: 'proper-time', lambda0: 0
    }];
  },
  experiments: [{
    id: 'inertial-clock', name: { en: 'Inertial clocks', zh: '惯性钟' },
    initialDataId: 'rest', allowedCharts: ['cartesian', 'boosted']
  }],
};

const registry = new Map();
unwrap(registerSpacetime(registry, minkowski));
export function minkowskiRuntime(beta = 0.6) {
  return createSpacetimeRuntime(registry, minkowski.id, { parameters: { beta }, lengthUnitMeters: SPEED_OF_LIGHT });
}

// Closed-form endpoint for comparison with the independent Stage 1 numerical solve.
export function inertialEndpoint(initial, tangent, affineInterval) {
  return atomic('inertialEndpoint', () => {
    checkArray(initial, 4, 'initial event'); checkArray(tangent, 4, 'affine tangent');
    requireValue(Number.isFinite(affineInterval), 'affineInterval', 'Expected a finite interval.');
    return initial.map((x, i) => finite(x + affineInterval * tangent[i], 'inertial endpoint'));
  });
}
