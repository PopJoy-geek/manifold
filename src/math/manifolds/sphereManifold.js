import { registerManifold } from './registry.js';
import { spherePosition, sphericalCoordinates } from '../sphere.js';

export const sphereManifold = registerManifold({
  id: 'sphere',
  name: { en: 'Sphere', zh: '球面' },
  dimension: 2,
  geometryType: 'embedded-surface',
  defaultChartId: 'spherical',
  defaultParameters: { radius: 1 },
  parameterDefinitions: [
    { id: 'radius', label: 'Radius', min: 0.5, max: 2.5, step: 0.1 },
  ],
  metric: ([theta], { radius }) => [
    [radius ** 2, 0],
    [0, radius ** 2 * Math.sin(theta) ** 2],
  ],
  metricDerivatives: ([theta], { radius }) => [
    [[0, 0], [0, 2 * radius ** 2 * Math.sin(theta) * Math.cos(theta)]],
    [[0, 0], [0, 0]],
  ],
  embedding: ([theta, phi], { radius }) => spherePosition(radius, theta, phi),
  inverseEmbedding: (position) => {
    const point = sphericalCoordinates(position);
    return [point.theta, point.phi];
  },
  contains: ([theta, phi]) => Number.isFinite(phi) && theta > 1e-6 && theta < Math.PI - 1e-6,
  periodicCoordinates: [false, true],
  domain: { polesExcluded: true, poleMargin: 1e-6 },
  experiments: ['geodesic', 'parallel-transport', 'holonomy', 'charts', 'drawn-path', 'curvature'],
  explanations: {},
  renderer: 'sphere',
});
