import { assertChart, assertFinite, assertRadius } from './validation.js';

export function metricTensor(radius, theta) {
  assertRadius(radius);
  assertChart(theta);
  const r2 = radius * radius;
  const azimuthal = r2 * Math.sin(theta) ** 2;
  if (azimuthal === 0) throw new RangeError('Metric underflows at this radius and theta.');
  return [[r2, 0], [0, azimuthal]];
}

export function inverseMetric(radius, theta) {
  const g = metricTensor(radius, theta);
  return [[assertFinite(1 / g[0][0], 'inverse metric'), 0], [0, assertFinite(1 / g[1][1], 'inverse metric')]];
}
