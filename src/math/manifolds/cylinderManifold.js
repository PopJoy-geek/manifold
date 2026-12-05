import { registerManifold } from './registry.js';

const zeroDerivatives = () => [
  [[0, 0], [0, 0]],
  [[0, 0], [0, 0]],
];

export const cylinderManifold = registerManifold({
  id: 'cylinder',
  name: { en: 'Cylinder', zh: '圆柱面' },
  dimension: 2,
  geometryType: 'embedded-surface',
  defaultChartId: 'cylindrical',
  defaultParameters: { radius: 1.2, height: 3 },
  parameterDefinitions: [
    { id: 'radius', label: 'Radius', min: 0.4, max: 2.5, step: 0.05 },
    { id: 'height', label: 'Display height', min: 1, max: 8, step: 0.1 },
  ],
  metric: (_coordinates, { radius }) => [[radius ** 2, 0], [0, 1]],
  metricDerivatives: zeroDerivatives,
  embedding: ([theta, z], { radius }) => [radius * Math.cos(theta), radius * Math.sin(theta), z],
  jacobian: ([theta], { radius }) => [[-radius * Math.sin(theta), radius * Math.cos(theta), 0], [0, 0, 1]],
  inverseEmbedding: ([x, y, z], { radius }) => [Math.atan2(y, x), z],
  contains: ([theta, z]) => Number.isFinite(theta) && Number.isFinite(z),
  periodicCoordinates: [true, false],
  domain: { periodicAngular: true, axialUnbounded: true, renderHeightParameter: 'height' },
  experiments: ['geodesic', 'parallel-transport', 'drawn-path', 'seam', 'intrinsic-extrinsic', 'curvature', 'holonomy'],
  explanations: {},
  renderer: 'cylinder',
});
