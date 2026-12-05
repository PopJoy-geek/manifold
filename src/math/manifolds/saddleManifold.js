import { registerManifold } from './registry.js';

/**
 * Hyperbolic paraboloid
 *
 * X(u,v) = (u, v, (u^2 - v^2) / (2a)).
 *
 * This module is intentionally not imported by the production manifold
 * selector until the Stage 3 interactive scene is implemented.
 */
export const saddleManifold = registerManifold({
  id: 'saddle',
  name: { en: 'Saddle Surface', zh: '鞍面' },
  dimension: 2,
  geometryType: 'embedded-surface',
  defaultChartId: 'graph',
  defaultParameters: { a: 1 },
  parameterDefinitions: [
    { id: 'a', label: 'Shape parameter a', min: 0.1, max: 10, step: 0.05 },
  ],
  metric: ([u, v], { a }) => {
    const inverseASquared = 1 / (a * a);
    return [
      [1 + u * u * inverseASquared, -u * v * inverseASquared],
      [-u * v * inverseASquared, 1 + v * v * inverseASquared],
    ];
  },
  metricDerivatives: ([u, v], { a }) => {
    const inverseASquared = 1 / (a * a);
    return [
      [
        [2 * u * inverseASquared, -v * inverseASquared],
        [-v * inverseASquared, 0],
      ],
      [
        [0, -u * inverseASquared],
        [-u * inverseASquared, 2 * v * inverseASquared],
      ],
    ];
  },
  embedding: ([u, v], { a }) => [u, v, (u * u - v * v) / (2 * a)],
  jacobian: ([u, v], { a }) => [
    [1, 0, u / a],
    [0, 1, -v / a],
  ],
  inverseEmbedding: ([u, v]) => [u, v],
  contains: ([u, v]) => Number.isFinite(u) && Number.isFinite(v),
  periodicCoordinates: [],
  domain: {
    unbounded: true,
    renderWindow: [-4, 4, -4, 4],
    renderWindowIsMathematicalBoundary: false,
  },
  experiments: ['geodesic', 'parallel-transport', 'curvature'],
  explanations: {},
  renderer: 'saddle',
});
