import { assertFinite, assertFiniteArray } from './validation.js';

function curveEvaluator(curve) {
  if (typeof curve === 'function') return curve;
  if (curve && typeof curve.at === 'function') return (time) => curve.at(time);
  throw new TypeError('curve must be a function or provide at(time).');
}

function evaluateCurve(evaluate, time, dimension) {
  const value = evaluate(time);
  if (!value || typeof value !== 'object') throw new TypeError('curve must return coordinates and velocity.');
  assertFiniteArray(value.coordinates, dimension, 'curve coordinates');
  assertFiniteArray(value.velocity, dimension, 'curve velocity');
  return { coordinates: value.coordinates, velocity: value.velocity };
}

export function parallelTransportDerivative(christoffel, curveVelocity, vector) {
  const dimension = christoffel.length;
  assertFiniteArray(curveVelocity, dimension, 'curve velocity');
  assertFiniteArray(vector, dimension, 'transported vector');
  return christoffel.map((upper) => {
    let contraction = 0;
    for (let i = 0; i < dimension; i += 1) {
      for (let j = 0; j < dimension; j += 1) {
        contraction += upper[i][j] * curveVelocity[i] * vector[j];
      }
    }
    return assertFinite(-contraction, 'parallel transport derivative');
  });
}

function rk4Vector(step, h, time, vector) {
  const k1 = step(time, vector);
  const k2 = step(time + 0.5 * h, vector.map((value, i) => value + 0.5 * h * k1[i]));
  const k3 = step(time + 0.5 * h, vector.map((value, i) => value + 0.5 * h * k2[i]));
  const k4 = step(time + h, vector.map((value, i) => value + h * k3[i]));
  const next = vector.map((value, i) =>
    value + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
  assertFiniteArray(next, vector.length, 'RK4 transported vector');
  return next;
}

/**
 * Production Christoffel-based parallel transport along an arbitrary
 * parameterized curve. No ambient-space rotation or normalization is used.
 */
export function solveParallelTransport({
  christoffel,
  curve,
  initialVector,
  duration,
  stepSize = 0.01,
  maxSteps = 100000,
} = {}) {
  assertFinite(duration, 'duration');
  assertFinite(stepSize, 'stepSize');
  if (duration < 0 || stepSize <= 0) {
    throw new RangeError('duration must be nonnegative and stepSize must be positive.');
  }
  if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100000) {
    throw new RangeError('maxSteps must be an integer in [1, 100000].');
  }
  if (!christoffel || typeof christoffel.at !== 'function') {
    throw new TypeError('christoffel must provide at(coordinates).');
  }
  if (!Array.isArray(initialVector) || initialVector.length === 0) {
    throw new TypeError('initialVector must be a non-empty array.');
  }
  const piecewise = typeof curve?.atSegment === 'function' && Array.isArray(curve.samples);
  let segment = 0;
  let segmentStep = 0;
  // Keep all four stages on the same side of a corner, including k4.
  const evaluate = piecewise && curve.samples.length > 1
    ? time => curve.atSegment(segment, curve.start + time)
    : curveEvaluator(curve);
  if (piecewise && duration !== curve.end - curve.start) {
    throw new RangeError('Piecewise transport duration must match the sampled path.');
  }
  const atStart = evaluateCurve(evaluate, 0, initialVector.length);
  const initial = [...initialVector];
  assertFiniteArray(initial, atStart.coordinates.length, 'initial vector');
  const firstChristoffel = christoffel.at(atStart.coordinates);
  if (!Array.isArray(firstChristoffel) || firstChristoffel.length !== initial.length) {
    throw new TypeError('Christoffel dimension must match the transported vector.');
  }
  let vector = initial;
  let time = 0;
  const metric = christoffel.metric ?? christoffel.metricKernel ?? null;
  const normSquared = (coordinates, value) => {
    if (!metric || typeof metric.at !== 'function') return null;
    const g = metric.at(coordinates).components;
    return value.reduce((sum, component, i) =>
      sum + component * g[i].reduce((rowSum, entry, j) => rowSum + entry * value[j], 0), 0);
  };
  const initialNormSquared = normSquared(atStart.coordinates, vector);
  if (initialNormSquared !== null) assertFinite(initialNormSquared, 'initial metric norm squared');
  let maxNormDrift = 0;
  const samples = [{
    ...atStart,
    time,
    vector: [...vector],
    normSquared: initialNormSquared,
  }];
  function finish(status, message) {
    return {
      status,
      message,
      samples,
      diagnostics: {
        steps: samples.length - 1,
        requestedDuration: duration,
        integratedDuration: time,
        maxAbsoluteNormSquaredDrift: maxNormDrift,
      },
    };
  }
  for (let index = 0; time < duration; index += 1) {
    if (index >= maxSteps) return finish('step-limit', 'Maximum number of transport steps reached.');
    const start = piecewise ? curve.samples[segment].time - curve.start : 0;
    const end = piecewise ? curve.samples[segment + 1].time - curve.start : duration;
    const scheduledTime = start + (++segmentStep) * stepSize;
    const nextTime = scheduledTime >= end || end - scheduledTime <= 4 * Number.EPSILON * Math.abs(end)
      ? end
      : scheduledTime;
    const h = nextTime - time;
    if (time + h === time) return finish('numerical-failure', 'Step is too small to advance floating-point time.');
    try {
      const step = (stageTime, stageVector) => {
        const stagePoint = evaluateCurve(evaluate, stageTime, stageVector.length);
        return parallelTransportDerivative(
          christoffel.at(stagePoint.coordinates),
          stagePoint.velocity,
          stageVector,
        );
      };
      const candidate = rk4Vector(step, h, time, vector);
      const point = evaluateCurve(evaluate, nextTime, candidate.length);
      const nextNorm = normSquared(point.coordinates, candidate);
      if (nextNorm !== null) assertFinite(nextNorm, 'transported metric norm squared');
      const drift = nextNorm === null ? 0 : assertFinite(Math.abs(nextNorm - initialNormSquared), 'metric norm drift');
      vector = candidate;
      time = nextTime;
      if (piecewise && nextTime === end) {
        segment++;
        segmentStep = 0;
      }
      const pointSample = { ...point, time, vector: [...vector], normSquared: nextNorm };
      samples.push(pointSample);
      maxNormDrift = Math.max(maxNormDrift, drift);
    } catch (error) {
      if (error instanceof RangeError) return finish('numerical-failure', error.message);
      throw error;
    }
  }
  return finish('completed', 'Parallel transport integrated over the requested parameter interval.');
}
