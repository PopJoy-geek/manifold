import { atomic, checkArray, fault, finite, four, largest, positive, requireValue, sum4, unwrap } from './results.js';
import { gram } from './metric.js';
import { checkEvent, components } from './registry.js';

export function signedProduct(rt, event, V, W) {
  return atomic('signedProduct', () => gram(unwrap(rt.at(checkEvent(rt, event))).g,
    components(rt, event, V), components(rt, event, W)));
}

export function causalData(rt, event, v, { expectedClass, referenceObserver, tolerances = {} } = {}) {
  checkArray(v, 4, 'tangent');
  const q = checkEvent(rt, event);
  const { g } = unwrap(rt.at(q));
  const metricScale = largest(g.flat());
  const scaled = g.map(row => row.map(x => x / metricScale));
  const model = positive(tolerances.model ?? 1e-12, 'causal tolerance', true);
  requireValue(expectedClass === undefined || ['timelike', 'null', 'spacelike', 'zero'].includes(expectedClass),
    'causal.expectedClass', 'Unknown causal constraint.');
  const field = checkArray(rt.chart.futureTimelikeAt(rt.local(q), rt.parameters), 4, 'futureTimelikeAt');
  function unitDirection(vector) {
    const mag = largest(vector);
    requireValue(mag > 0, 'orientation', 'Zero observer.');
    const d = vector.map(x => x / mag);
    const norm = gram(scaled, d, d);
    const budget = 32 * Number.EPSILON * sum4(i => sum4(j => Math.abs(scaled[i][j] * d[i] * d[j])));
    requireValue(norm < -budget, 'orientation', 'Unresolved timelike reference.');
    return d.map(x => x / Math.sqrt(-norm));
  }
  let T = unitDirection(field);
  if (referenceObserver) {
    const observer = components(rt, event, referenceObserver);
    const U = unitDirection(observer);
    requireValue(Math.abs(gram(g, observer, observer) + 1) <= 1e-10 && gram(scaled, T, U) < 0,
      'orientation', 'Reference observer must be future unit timelike.');
    T = U;
  }
  const magnitude = largest(v);
  let kind = 'zero', orientation = 'undefined', normSquared = 0, scaledResidual = 0, uncertainty = 0;
  let evidence = 'zero-components';
  if (magnitude > 0) {
    const d = v.map(x => x / magnitude);
    const s = gram(scaled, d, d), time = gram(scaled, T, d);
    const H = finite(s + 2 * time ** 2, 'causal reference scale');
    requireValue(H > 0, 'classification', 'Unresolved reference scale.');
    const absoluteSum = sum4(i => sum4(j => Math.abs(scaled[i][j] * d[i] * d[j])));
    uncertainty = model + 32 * Number.EPSILON * absoluteSum / H;
    scaledResidual = s / H;
    normSquared = finite(((s * magnitude) * metricScale) * magnitude, 'signed norm');
    if (s !== 0 && normSquared === 0) fault('out-of-range', 'classification', 'Signed norm underflows.');
    if (scaledResidual < -uncertainty) kind = 'timelike';
    else if (scaledResidual > uncertainty) kind = 'spacelike';
    else kind = expectedClass === 'null' ? 'null' : 'near-null';
    evidence = kind === 'null' ? 'constraint-compatible' : 'metric-contraction';
    if (['timelike', 'null'].includes(kind)) {
      const bound = 32 * Number.EPSILON * sum4(i => sum4(j => Math.abs(scaled[i][j] * T[i] * d[j])));
      orientation = Math.abs(time) <= bound ? 'indeterminate' : time < 0 ? 'future' : 'past';
    }
  }
  if (expectedClass && kind !== expectedClass) fault('constraint-violation', 'classifyTangent',
    'Causal constraint disagrees with metric.', { expectedClass, kind, normSquared, scaledResidual, uncertainty }, 'constraint-violation');
  return { kind, orientation, normSquared, scaledResidual, uncertainty, evidence };
}

export function classifyTangent(rt, event, tangent, options) {
  return atomic('classifyTangent', () => causalData(rt, event, components(rt, event, tangent), options));
}
