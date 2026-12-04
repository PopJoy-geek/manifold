import { assertFinite, assertFiniteArray } from './validation.js';

export function genericGeodesicPhaseDerivative(christoffel, state) {
  if (!Array.isArray(state) || state.length === 0 || state.length % 2 !== 0) {
    throw new TypeError('geodesic state must contain an even number of values.');
  }
  const dimension = state.length / 2;
  assertFiniteArray(state, dimension * 2, 'geodesic state');
  const coordinates = state.slice(0, dimension);
  const velocity = state.slice(dimension);
  const symbols = typeof christoffel?.at === 'function' ? christoffel.at(coordinates) : christoffel;
  const acceleration = symbols.map((upper) => {
    let value = 0;
    for (let i = 0; i < dimension; i += 1) {
      for (let j = 0; j < dimension; j += 1) {
        value += upper[i][j] * velocity[i] * velocity[j];
      }
    }
    return assertFinite(-value, 'geodesic acceleration');
  });
  return [...velocity, ...acceleration];
}

function rk4Step(christoffel, runtime, state, h) {
  runtime.validateCoordinates(state.slice(0, runtime.definition.dimension));
  const k1 = genericGeodesicPhaseDerivative(christoffel, state);
  const k2State = state.map((value, i) => value + h * k1[i] / 2);
  runtime.validateCoordinates(k2State.slice(0, runtime.definition.dimension));
  const k2 = genericGeodesicPhaseDerivative(christoffel, k2State);
  const k3State = state.map((value, i) => value + h * k2[i] / 2);
  runtime.validateCoordinates(k3State.slice(0, runtime.definition.dimension));
  const k3 = genericGeodesicPhaseDerivative(christoffel, k3State);
  const k4State = state.map((value, i) => value + h * k3[i]);
  runtime.validateCoordinates(k4State.slice(0, runtime.definition.dimension));
  const k4 = genericGeodesicPhaseDerivative(christoffel, k4State);
  const next = state.map((value, i) =>
    value + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
  assertFiniteArray(next, state.length, 'generic geodesic RK4 result');
  runtime.validateCoordinates(next.slice(0, runtime.definition.dimension));
  return next;
}

export function solveGenericGeodesic({
  manifold,
  initialCoordinates,
  initialVelocity,
  duration,
  stepSize = 0.01,
  maxSteps = 100000,
}) {
  const dimension = manifold.definition.dimension;
  assertFiniteArray(initialCoordinates, dimension, 'initial coordinates');
  assertFiniteArray(initialVelocity, dimension, 'initial velocity');
  assertFinite(duration, 'duration');
  assertFinite(stepSize, 'stepSize');
  if (duration < 0 || stepSize <= 0) throw new RangeError('duration must be nonnegative and stepSize positive.');
  if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100000) {
    throw new RangeError('maxSteps must be an integer in [1, 100000].');
  }
  manifold.validateCoordinates(initialCoordinates);
  let state = [...initialCoordinates, ...initialVelocity];
  let time = 0;
  function speedSquared(current) {
    const coordinates = current.slice(0, dimension);
    const velocity = current.slice(dimension);
    const metric = manifold.metric.at(coordinates).components;
    return velocity.reduce((sum, value, i) =>
      sum + value * metric[i].reduce((inner, entry, j) => inner + entry * velocity[j], 0), 0);
  }
  function sample(current, sampleTime) {
    const coordinates = current.slice(0, dimension);
    const velocity = current.slice(dimension);
    return {
      time: sampleTime,
      coordinates,
      velocity,
      position: manifold.embedding(coordinates),
      ambientVelocity: manifold.tangentVelocity(coordinates, velocity),
      speedSquared: speedSquared(current),
    };
  }
  const samples = [sample(state, 0)];
  const initialSpeedSquared = samples[0].speedSquared;
  let maxSpeedDrift = 0;
  const finish = (status, message) => ({
    status,
    message,
    samples,
    diagnostics: {
      steps: samples.length - 1,
      requestedDuration: duration,
      integratedDuration: time,
      initialSpeedSquared,
      maxAbsoluteSpeedSquaredDrift: maxSpeedDrift,
      maxRelativeSpeedSquaredDrift: initialSpeedSquared === 0 ? 0 : maxSpeedDrift / Math.abs(initialSpeedSquared),
    },
  });
  for (let step = 0; time < duration; step += 1) {
    if (step >= maxSteps) return finish('step-limit', 'Maximum number of geodesic integration steps reached.');
    const scheduledTime = (step + 1) * stepSize;
    const nextTime = scheduledTime >= duration || duration - scheduledTime <= 4 * Number.EPSILON * duration
      ? duration
      : scheduledTime;
    const h = nextTime - time;
    if (time + h === time) return finish('numerical-failure', 'Step is too small to advance floating-point time.');
    try {
      state = rk4Step(manifold.christoffel, manifold, state, h);
      time = nextTime;
      const nextSample = sample(state, time);
      samples.push(nextSample);
      maxSpeedDrift = Math.max(maxSpeedDrift, Math.abs(nextSample.speedSquared - initialSpeedSquared));
    } catch (error) {
      if (error instanceof RangeError) return finish('domain-boundary', error.message);
      throw error;
    }
  }
  return finish('completed', 'Geodesic integrated over the requested affine interval.');
}
