import { registerManifold } from './registry.js';

const TAU = 2 * Math.PI;

/**
 * Standard ring torus
 *
 * X(u,v) = ((R + r cos v) cos u, (R + r cos v) sin u, r sin v).
 *
 * Both coordinates are 2π-periodic. This module is intentionally not imported
 * by the production manifold selector until the Stage 5 interactive scene is
 * implemented.
 */
export const torusManifold = registerManifold({
  id: 'torus',
  name: { en: 'Torus', zh: '环面' },
  dimension: 2,
  geometryType: 'embedded-surface',
  defaultChartId: 'angular',
  defaultParameters: { R: 2, r: 0.75 },
  parameterDefinitions: [
    { id: 'R', label: 'Major radius R', min: 0.4, max: 5, step: 0.05 },
    { id: 'r', label: 'Minor radius r', min: 0.1, max: 2.4, step: 0.05 },
  ],
  validateParameters: ({ R, r }) => {
    if (!(R > r)) {
      throw new RangeError('Torus requires a standard ring with major radius R greater than minor radius r.');
    }
  },
  metric: ([u, v], { R, r }) => {
    const a = R + r * Math.cos(v);
    return [[a * a, 0], [0, r * r]];
  },
  metricDerivatives: ([u, v], { R, r }) => {
    const a = R + r * Math.cos(v);
    return [
      [[0, 0], [0, 0]],
      [[-2 * r * Math.sin(v) * a, 0], [0, 0]],
    ];
  },
  embedding: ([u, v], { R, r }) => {
    const a = R + r * Math.cos(v);
    return [a * Math.cos(u), a * Math.sin(u), r * Math.sin(v)];
  },
  jacobian: ([u, v], { R, r }) => {
    const a = R + r * Math.cos(v);
    return [
      [-a * Math.sin(u), a * Math.cos(u), 0],
      [-r * Math.sin(v) * Math.cos(u), -r * Math.sin(v) * Math.sin(u), r * Math.cos(v)],
    ];
  },
  inverseEmbedding: (position, { R, r }) => {
    const [x, y, z] = position;
    const rho = Math.hypot(x, y);
    return [Math.atan2(y, x), Math.atan2(z, rho - R)];
  },
  contains: ([u, v]) => Number.isFinite(u) && Number.isFinite(v),
  periodicCoordinates: [
    { index: 0, id: 'u', period: TAU },
    { index: 1, id: 'v', period: TAU },
  ],
  domain: {
    periodicAngular: true,
    bothCoordinatesPeriodic: true,
    unbounded: false,
    ringTorusOnly: true,
  },
  experiments: ['geodesic', 'parallel-transport', 'holonomy', 'curvature', 'periodicity'],
  explanations: {},
  renderer: 'torus',
});
