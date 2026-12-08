import { classifyMetric, inverseMatrix } from './matrix.js';
import { assertFinite } from './validation.js';

function metricFunction(metric) {
  if (typeof metric === 'function') return metric;
  if (Array.isArray(metric)) return () => metric;
  throw new TypeError('metric must be a square matrix or a function of coordinates.');
}

/**
 * Dimension-independent metric boundary. Coordinates may have any finite
 * dimension; only non-degenerate Riemannian or Lorentzian metrics are accepted.
 */
export function createMetricKernel(metric, { dimension = null, tolerance = 1e-10 } = {}) {
  const evaluate = metricFunction(metric);
  let inferredDimension = dimension ?? (Array.isArray(metric) ? metric.length : null);
  function at(coordinates) {
    if (!Array.isArray(coordinates) || coordinates.length === 0) {
      throw new TypeError('coordinates must be a non-empty array.');
    }
    coordinates.forEach((value, i) => assertFinite(value, `coordinates[${i}]`));
    if (inferredDimension === null) inferredDimension = coordinates.length;
    if (coordinates.length !== inferredDimension) {
      throw new TypeError(`coordinates must have dimension ${inferredDimension}.`);
    }
    const matrix = evaluate([...coordinates]);
    const classification = classifyMetric(matrix, { tolerance });
    if (classification.dimension !== coordinates.length) {
      throw new TypeError(`metric dimension ${classification.dimension} does not match coordinate dimension ${coordinates.length}.`);
    }
    return Object.freeze({
      coordinates: Object.freeze([...coordinates]),
      components: matrix,
      inverse: inverseMatrix(matrix, tolerance),
      ...classification,
    });
  }
  return {
    get dimension() { return inferredDimension; },
    at,
    inverseAt: (coordinates) => at(coordinates).inverse,
    classifyAt: (coordinates) => at(coordinates),
  };
}

export function validateMetric(metric, coordinates, options = {}) {
  return createMetricKernel(metric, options).at(coordinates);
}
