import { registerManifold } from './registry.js';

const zeroDerivatives = () => [
  [[0, 0], [0, 0]],
  [[0, 0], [0, 0]],
];

export const planeManifold = registerManifold({
  id: 'plane',
  name: { en: 'Euclidean Plane', zh: '欧氏平面' },
  dimension: 2,
  geometryType: 'embedded-surface',
  defaultChartId: 'cartesian',
  defaultParameters: {},
  parameterDefinitions: [],
  metric: () => [[1, 0], [0, 1]],
  metricDerivatives: zeroDerivatives,
  embedding: ([x, y]) => [x, y, 0],
  jacobian: () => [[1, 0, 0], [0, 1, 0]],
  inverseEmbedding: ([x, y]) => [x, y],
  contains: ([x, y]) => Number.isFinite(x) && Number.isFinite(y),
  periodicCoordinates: [false, false],
  domain: { unbounded: true, renderWindow: [-5, 5, -5, 5] },
  experiments: ['geodesic', 'parallel-transport', 'drawn-path', 'curvature', 'holonomy'],
  explanations: {},
  renderer: 'plane',
});
