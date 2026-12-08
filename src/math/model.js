import { spherePosition, tangentBasis } from './sphere.js';
import { metricTensor, inverseMetric } from './metric.js';
import { christoffelSymbols } from './christoffel.js';
import { gaussianCurvature } from './curvature.js';

// A derived snapshot shared by scene and formula consumers through app/model.
// Computed from central-state parameters, never a second mutable model.
export function evaluateSpherePoint({ radius, theta, phi }) {
  return {
    radius, theta, phi,
    position: spherePosition(radius, theta, phi),
    basis: tangentBasis(radius, theta, phi),
    metric: metricTensor(radius, theta),
    inverseMetric: inverseMetric(radius, theta),
    christoffel: christoffelSymbols(theta),
    gaussianCurvature: gaussianCurvature(radius),
  };
}
