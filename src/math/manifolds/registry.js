import { createMetricKernel } from '../metricKernel.js';
import { createChristoffelEngine } from '../christoffelEngine.js';
import { assertFiniteArray } from '../validation.js';

const definitions = new Map();

export function defineManifold(definition) {
  if (!definition?.id || !definition.name?.en || definition.dimension !== 2) {
    throw new TypeError('A v1.3 manifold definition needs an id, bilingual name and dimension 2.');
  }
  definitions.set(definition.id, Object.freeze(definition));
  return definition;
}

export function registerManifold(definition) {
  return defineManifold(definition);
}

export function getManifoldDefinition(id) {
  const definition = definitions.get(id);
  if (!definition) throw new RangeError(`Unknown manifold: ${id}`);
  return definition;
}

export function listManifoldDefinitions() {
  return [...definitions.values()];
}

export function createManifoldRuntime(id, parameters = {}) {
  const definition = getManifoldDefinition(id);
  const resolved = Object.freeze({ ...definition.defaultParameters, ...parameters });
  const metricFunction = (coordinates) => definition.metric(validateCoordinates(coordinates), resolved);
  const metric = createMetricKernel(metricFunction, { dimension: definition.dimension });
  const christoffel = createChristoffelEngine(metric, {
    relativeStep: 1e-6,
    absoluteStep: 1e-8,
    derivativeAt: definition.metricDerivatives
      ? (coordinates) => definition.metricDerivatives(coordinates, resolved)
      : null,
  });
  function validateCoordinates(coordinates) {
    assertFiniteArray(coordinates, definition.dimension, `${definition.name.en} coordinates`);
    if (!definition.contains(coordinates, resolved)) {
      throw new RangeError(`Coordinates lie outside the ${definition.name.en} domain.`);
    }
    return coordinates;
  }
  function basis(coordinates) {
    validateCoordinates(coordinates);
    if (definition.jacobian) return definition.jacobian(coordinates, resolved);
    const h = 1e-6;
    return Array.from({ length: definition.dimension }, (_, direction) => {
      const plus = [...coordinates];
      const minus = [...coordinates];
      plus[direction] += h;
      minus[direction] -= h;
      const a = definition.embedding(plus, resolved);
      const b = definition.embedding(minus, resolved);
      return a.map((value, i) => (value - b[i]) / (2 * h));
    });
  }
  function point(coordinates) {
    validateCoordinates(coordinates);
    const metricAt = metric.at(coordinates);
    return {
      coordinates: Object.freeze([...coordinates]),
      parameters: resolved,
      position: definition.embedding(coordinates, resolved),
      basis: basis(coordinates),
      metric: metricAt.components,
      inverseMetric: metricAt.inverse,
      kind: metricAt.kind,
    };
  }
  function tangentVelocity(coordinates, components) {
    validateCoordinates(coordinates);
    assertFiniteArray(components, definition.dimension, 'tangent components');
    const frame = basis(coordinates);
    return Array.from({ length: 3 }, (_, i) =>
      frame.reduce((sum, axis, j) => sum + axis[i] * components[j], 0));
  }
  function tangentComponents(coordinates, ambientVelocity) {
    validateCoordinates(coordinates);
    assertFiniteArray(ambientVelocity, 3, 'ambient velocity');
    const frame = basis(coordinates);
    const inner = frame.map((axis) =>
      axis.reduce((sum, value, i) => sum + value * ambientVelocity[i], 0));
    const inverse = metric.at(coordinates).inverse;
    return inverse.map((row) => row.reduce((sum, value, i) => sum + value * inner[i], 0));
  }
  return {
    definition,
    parameters: resolved,
    metric,
    christoffel,
    validateCoordinates,
    basis,
    point,
    tangentVelocity,
    tangentComponents,
    embedding: (coordinates) => definition.embedding(coordinates, resolved),
    inverseEmbedding: (position) => definition.inverseEmbedding(position, resolved),
  };
}
