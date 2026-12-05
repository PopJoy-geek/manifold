import { determinant } from './matrix.js';
import { assertFinite, assertFiniteArray } from './validation.js';

function bilinearForm(metric, left, right) {
  return left.reduce((sum, value, i) =>
    sum + value * metric[i].reduce((rowSum, entry, j) => rowSum + entry * right[j], 0), 0);
}

/**
 * Signed metric-aware angle between two vectors in the same two-dimensional
 * tangent space. No vector normalization is applied to the transported data.
 */
export function metricSignedAngle(initialVector, finalVector, metric) {
  assertFiniteArray(initialVector, 2, 'initial vector');
  assertFiniteArray(finalVector, 2, 'final vector');
  if (!Array.isArray(metric) || metric.length !== 2
    || metric.some((row) => !Array.isArray(row) || row.length !== 2)) {
    throw new TypeError('A two-dimensional metric is required for a signed holonomy angle.');
  }
  metric.forEach((row, i) => assertFiniteArray(row, 2, `metric row ${i}`));
  const initialNormSquared = bilinearForm(metric, initialVector, initialVector);
  const finalNormSquared = bilinearForm(metric, finalVector, finalVector);
  if (!(initialNormSquared > 0) || !(finalNormSquared > 0)) {
    throw new RangeError('Holonomy angle requires non-null initial and final vectors.');
  }
  const det = determinant(metric);
  if (!(det > 0) || !Number.isFinite(det)) {
    throw new RangeError('A positively oriented Riemannian metric is required for signed holonomy.');
  }
  const denominator = Math.sqrt(initialNormSquared * finalNormSquared);
  const dot = bilinearForm(metric, initialVector, finalVector);
  const orientedArea = initialVector[0] * finalVector[1] - initialVector[1] * finalVector[0];
  return Math.atan2(Math.sqrt(det) * orientedArea / denominator, dot / denominator);
}

function pathPeriodicity(runtime) {
  const dimension = runtime.definition.dimension;
  const periodic = runtime.definition.periodicCoordinates;
  const periods = runtime.definition.periodicPeriods;
  return {
    periodic: Array.from({ length: dimension }, (_, index) => Boolean(periodic?.[index])),
    periods: Array.from({ length: dimension }, (_, index) => {
      if (!periodic?.[index]) return null;
      return periods?.[index] ?? 2 * Math.PI;
    }),
  };
}

/**
 * Compares endpoints modulo registered periods without canonicalizing or
 * rewriting the path coordinates. Winding numbers remain explicit.
 */
export function assessGenericPathClosure({
  startCoordinates,
  endCoordinates,
  runtime,
  tolerance = 1e-9,
}) {
  assertFinite(tolerance, 'closure tolerance');
  if (tolerance < 0) throw new RangeError('closure tolerance must be nonnegative.');
  const dimension = runtime.definition.dimension;
  assertFiniteArray(startCoordinates, dimension, 'path start coordinates');
  assertFiniteArray(endCoordinates, dimension, 'path end coordinates');
  const { periodic, periods } = pathPeriodicity(runtime);
  const residuals = endCoordinates.map((value, index) =>
    value - startCoordinates[index]);
  const windingNumbers = residuals.map((difference, index) => {
    if (!periodic[index]) return 0;
    const turns = Math.round(difference / periods[index]);
    residuals[index] = difference - turns * periods[index];
    return turns;
  });
  const coordinateResidual = Math.max(0, ...residuals.map(Math.abs));
  const startPosition = runtime.embedding(startCoordinates);
  const endPosition = runtime.embedding(endCoordinates);
  const closureDistance = Math.hypot(
    ...startPosition.map((value, index) => value - endPosition[index]),
  );
  return {
    closed: coordinateResidual <= tolerance,
    closureDistance,
    closureTolerance: tolerance,
    coordinateClosureResidual: coordinateResidual,
    closureResiduals: residuals,
    windingNumbers,
  };
}

function finalSampleIsFinite(sample, dimension) {
  if (!sample || !Array.isArray(sample.coordinates) || !Array.isArray(sample.vector)) return false;
  if (sample.coordinates.length !== dimension || sample.vector.length !== dimension) return false;
  return sample.coordinates.every(Number.isFinite)
    && sample.vector.every(Number.isFinite)
    && (sample.normSquared === null || Number.isFinite(sample.normSquared));
}

/**
 * Determines whether a generic transport result is eligible to be presented as
 * a completed closed-loop holonomy. A complete transport along an open or
 * incompletely captured path still returns diagnostic samples, but its angle
 * is deliberately null.
 */
export function evaluateGenericHolonomy({
  path,
  transportResult,
  runtime,
  captureCompleted = true,
  sourcePathStatus = 'completed',
  sourcePathMessage = '',
  closureTolerance = 1e-9,
}) {
  if (!path || !Array.isArray(path.samples) || path.samples.length === 0) {
    throw new TypeError('path must provide at least one sample.');
  }
  if (!transportResult || !Array.isArray(transportResult.samples)
    || transportResult.samples.length === 0) {
    throw new TypeError('transportResult must provide at least one sample.');
  }
  const dimension = runtime.definition.dimension;
  const startCoordinates = path.samples[0].coordinates;
  const endCoordinates = path.samples.at(-1).coordinates;
  const closure = assessGenericPathClosure({
    startCoordinates,
    endCoordinates,
    runtime,
    tolerance: closureTolerance,
  });
  const finalSample = transportResult.samples.at(-1);
  const finalSampleValid = finalSampleIsFinite(finalSample, dimension);
  const duration = path.end - path.start;
  const durationTolerance = 1e-9 * Math.max(1, Math.abs(duration));
  const transportCompleted = transportResult.status === 'completed';
  const transportEndpointMatchesPath = finalSampleValid
    ? assessGenericPathClosure({
      startCoordinates: endCoordinates,
      endCoordinates: finalSample.coordinates,
      runtime,
      tolerance: closureTolerance,
    }).closed
    : false;
  const transportCoversPath = transportCompleted
    && Number.isFinite(finalSample?.time)
    && Math.abs(finalSample.time - duration) <= durationTolerance
    && transportEndpointMatchesPath;
  const sourcePathFullySampled = sourcePathStatus === 'completed';
  const startPoint = path.at(path.start);
  const initialMetric = runtime.metric.at(startPoint.coordinates).components;
  let angle = null;
  let angleError = null;
  const eligible = captureCompleted
    && sourcePathFullySampled
    && closure.closed
    && transportCoversPath
    && finalSampleValid;
  if (eligible) {
    try {
      angle = metricSignedAngle(
        transportResult.samples[0].vector,
        finalSample.vector,
        initialMetric,
      );
    } catch (error) {
      if (!(error instanceof RangeError || error instanceof TypeError)) throw error;
      angleError = error.message;
    }
  }
  const holonomyCompleted = angle !== null && Number.isFinite(angle);
  let holonomyStatus = 'completed';
  if (!captureCompleted) holonomyStatus = 'capture-incomplete';
  else if (!sourcePathFullySampled) holonomyStatus = 'source-incomplete';
  else if (!closure.closed) holonomyStatus = 'path-open';
  else if (!transportCompleted) holonomyStatus = 'transport-incomplete';
  else if (!finalSampleValid) holonomyStatus = 'final-sample-invalid';
  else if (!transportCoversPath) holonomyStatus = 'transport-partial';
  else if (!holonomyCompleted) holonomyStatus = 'angle-invalid';
  return {
    ...closure,
    captureCompleted: Boolean(captureCompleted),
    pathClosed: closure.closed,
    sourcePathStatus,
    sourcePathMessage,
    sourcePathCompleted: sourcePathFullySampled,
    sourcePathFullySampled,
    transportCompleted,
    transportCoversPath,
    transportEndpointMatchesPath,
    finalSampleValid,
    holonomyCompleted,
    holonomyStatus,
    holonomyAngle: holonomyCompleted ? angle : null,
    holonomyAngleError: angleError,
  };
}
