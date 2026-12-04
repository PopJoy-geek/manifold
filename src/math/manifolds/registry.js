import { createMetricKernel } from '../metricKernel.js';
import { createChristoffelEngine } from '../christoffelEngine.js';
import { assertFiniteArray } from '../validation.js';

const definitions = new Map();

function assertFunction(value, name) {
  if (typeof value !== 'function') throw new TypeError(`${name} must be a function.`);
}

function validateDefinition(definition) {
  if (!definition || typeof definition !== 'object') throw new TypeError('Manifold definition must be an object.');
  if (typeof definition.id !== 'string' || !definition.id.trim()) throw new TypeError('Manifold id must be a non-empty string.');
  if (definitions.has(definition.id)) throw new RangeError(`Manifold id "${definition.id}" is already registered.`);
  if (!definition.name || typeof definition.name.en !== 'string' || typeof definition.name.zh !== 'string') {
    throw new TypeError(`Manifold "${definition.id}" needs bilingual name.en and name.zh strings.`);
  }
  if (!Number.isInteger(definition.dimension) || definition.dimension < 1) {
    throw new TypeError(`Manifold "${definition.id}" dimension must be a positive integer.`);
  }
  if (typeof definition.geometryType !== 'string' || typeof definition.defaultChartId !== 'string') {
    throw new TypeError(`Manifold "${definition.id}" needs geometryType and defaultChartId strings.`);
  }
  assertFunction(definition.metric, `Manifold "${definition.id}" metric`);
  assertFunction(definition.embedding, `Manifold "${definition.id}" embedding`);
  assertFunction(definition.inverseEmbedding, `Manifold "${definition.id}" inverseEmbedding`);
  assertFunction(definition.contains, `Manifold "${definition.id}" contains`);
  if (definition.metricDerivatives !== undefined && definition.metricDerivatives !== null) {
    assertFunction(definition.metricDerivatives, `Manifold "${definition.id}" metricDerivatives`);
  }
  if (definition.jacobian !== undefined && definition.jacobian !== null) {
    assertFunction(definition.jacobian, `Manifold "${definition.id}" jacobian`);
  }
  if (!definition.domain || typeof definition.domain !== 'object') throw new TypeError(`Manifold "${definition.id}" needs a domain object.`);
  if (!Array.isArray(definition.periodicCoordinates)
    || definition.periodicCoordinates.length !== definition.dimension
    || definition.periodicCoordinates.some((value) => typeof value !== 'boolean')) {
    throw new TypeError(`Manifold "${definition.id}" periodicCoordinates must contain one boolean per dimension.`);
  }
  if (!Array.isArray(definition.parameterDefinitions)) throw new TypeError(`Manifold "${definition.id}" parameterDefinitions must be an array.`);
  if (!definition.defaultParameters || typeof definition.defaultParameters !== 'object') {
    throw new TypeError(`Manifold "${definition.id}" needs a defaultParameters object.`);
  }
  const parameterIds = new Set();
  for (const parameter of definition.parameterDefinitions) {
    if (!parameter || typeof parameter.id !== 'string' || !parameter.id) throw new TypeError(`Manifold "${definition.id}" parameter needs an id.`);
    if (parameterIds.has(parameter.id)) throw new RangeError(`Manifold "${definition.id}" has duplicate parameter "${parameter.id}".`);
    parameterIds.add(parameter.id);
    if (!Number.isFinite(parameter.min) || !Number.isFinite(parameter.max) || parameter.min >= parameter.max) {
      throw new RangeError(`Manifold "${definition.id}" parameter "${parameter.id}" needs finite min < max.`);
    }
    const value = definition.defaultParameters[parameter.id];
    if (!Number.isFinite(value) || value < parameter.min || value > parameter.max) {
      throw new RangeError(`Manifold "${definition.id}" default parameter "${parameter.id}" is outside its range.`);
    }
  }
  for (const key of Object.keys(definition.defaultParameters)) {
    if (!parameterIds.has(key)) throw new TypeError(`Manifold "${definition.id}" default parameter "${key}" has no definition.`);
  }
  if (!Array.isArray(definition.experiments)) throw new TypeError(`Manifold "${definition.id}" experiments must be an array.`);
}

export function defineManifold(definition) {
  validateDefinition(definition);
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
  if (!parameters || typeof parameters !== 'object' || Array.isArray(parameters)) {
    throw new TypeError('Manifold parameters must be an object.');
  }
  const resolved = Object.freeze({ ...definition.defaultParameters, ...parameters });
  for (const key of Object.keys(parameters)) {
    if (!definition.parameterDefinitions.some((parameter) => parameter.id === key)) {
      throw new RangeError(`Unknown parameter "${key}" for manifold "${id}".`);
    }
  }
  for (const parameter of definition.parameterDefinitions) {
    const value = resolved[parameter.id];
    if (!Number.isFinite(value) || value < parameter.min || value > parameter.max) {
      throw new RangeError(`${parameter.label ?? parameter.id} must be in [${parameter.min}, ${parameter.max}].`);
    }
  }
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
