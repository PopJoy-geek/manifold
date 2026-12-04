import { christoffelSymbols } from './christoffel.js';
import { metricTensor } from './metric.js';
import { contractConnection, innerProduct } from './tensor.js';
import { spherePosition, tangentVelocity } from './sphere.js';
import { assertChart, assertFinite, assertFiniteArray, assertRadius, ChartBoundaryError, POLE_MARGIN } from './validation.js';

// State order: [theta, phi, thetaDot, phiDot]. The parameter t is affine;
// it is arc length only if the initial metric speed equals 1.
export function geodesicDerivative(state) {
  assertFiniteArray(state, 4, 'state');
  const [theta, , thetaDot, phiDot] = state;
  const acceleration = contractConnection(christoffelSymbols(theta), [thetaDot, phiDot]);
  // theta'' = sin(theta)cos(theta)phi'^2;
  // phi'' = -2 cot(theta)theta'phi'. No normalization of velocity is applied.
  return [thetaDot, phiDot, -acceleration[0], -acceleration[1]];
}

// Classical four-stage RK4 for this autonomous first-order system.
export function rk4Step(state, stepSize) {
  assertFinite(stepSize, 'stepSize');
  if (stepSize <= 0) throw new RangeError('stepSize must be positive.');
  const offset = (derivative, scale) => state.map((value, i) => value + scale * derivative[i]);
  const k1 = geodesicDerivative(state);
  const k2 = geodesicDerivative(offset(k1, stepSize / 2));
  const k3 = geodesicDerivative(offset(k2, stepSize / 2));
  const k4 = geodesicDerivative(offset(k3, stepSize));
  const next = state.map((value, i) => value + stepSize * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
  assertFiniteArray(next, 4, 'RK4 result');
  assertChart(next[0]);
  return next;
}

function sample(radius, time, state) {
  const [theta, phi, thetaDot, phiDot] = state;
  const velocity = [thetaDot, phiDot];
  const speedSquared = innerProduct(metricTensor(radius, theta), velocity, velocity);
  return {
    time, theta, phi, thetaDot, phiDot,
    position: spherePosition(radius, theta, phi),
    velocity: tangentVelocity(radius, theta, phi, thetaDot, phiDot),
    speedSquared,
    angularMomentum: assertFinite(radius * radius * Math.sin(theta) ** 2 * phiDot, 'angular momentum'),
  };
}

/**
 * Fixed-step, forward-time RK4 in one spherical coordinate chart.
 * Invalid arguments throw. Integration stops return the last valid samples
 * and a status, never NaN, a silently shortened "success", or pole clamping.
 * This solver does not cross poles or estimate local truncation error.
 */
export function solveGeodesic({ radius = 1, initial, duration = 1, stepSize = 0.01, maxSteps = 20000 } = {}) {
  assertRadius(radius);
  assertFiniteArray(initial, 4, 'initial');
  assertChart(initial[0]);
  assertFinite(duration, 'duration');
  assertFinite(stepSize, 'stepSize');
  if (duration < 0 || stepSize <= 0) throw new RangeError('duration must be nonnegative and stepSize positive.');
  if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100000) throw new RangeError('maxSteps must be an integer in [1, 100000].');
  let state = [...initial];
  let time = 0;
  const samples = [sample(radius, time, state)];
  const initialSpeed = samples[0].speedSquared;
  const initialMomentum = samples[0].angularMomentum;
  let maxSpeedDrift = 0;
  let maxMomentumDrift = 0;
  const finish = (status, message) => ({
    status, message, samples,
    diagnostics: {
      steps: samples.length - 1,
      requestedDuration: duration,
      integratedDuration: time,
      maxAbsoluteSpeedSquaredDrift: maxSpeedDrift,
      maxRelativeSpeedSquaredDrift: initialSpeed === 0 ? 0 : maxSpeedDrift / initialSpeed,
      maxAbsoluteAngularMomentumDrift: maxMomentumDrift,
    },
  });

  for (let step = 0; time < duration; step += 1) {
    if (step >= maxSteps) return finish('step-limit', 'Maximum number of integration steps reached.');
    // Derive time from the integer step index rather than accumulating h:
    // 500 additions of 0.01 can otherwise require a spurious 501st step.
    const scheduledTime = (step + 1) * stepSize;
    const nextTime = scheduledTime >= duration || duration - scheduledTime <= 4 * Number.EPSILON * duration ? duration : scheduledTime;
    const h = nextTime - time;
    if (time + h === time) return finish('numerical-failure', 'Step is too small to advance floating-point time.');
    // A path of angular length speed*h/R cannot change colatitude by more
    // than that length. Reject a potentially pole-crossing step BEFORE RK4,
    // including a large step which could leap over a singularity. This bound
    // is deliberately conservative; a smaller step may continue farther.
    const angularSpeed = Math.sqrt(samples.at(-1).speedSquared) / radius;
    const chartDistance = Math.min(state[0], Math.PI - state[0]) - POLE_MARGIN;
    if (angularSpeed * h >= chartDistance) {
      return finish('chart-boundary', 'Step may reach a pole exclusion zone; reduce stepSize or switch charts.');
    }
    let next;
    let nextSample;
    try {
      next = rk4Step(state, h);
      nextSample = sample(radius, nextTime, next);
    } catch (error) {
      if (error instanceof ChartBoundaryError) return finish('chart-boundary', error.message);
      if (error instanceof RangeError) return finish('numerical-failure', error.message);
      throw error;
    }
    state = next;
    time = nextTime;
    samples.push(nextSample);
    maxSpeedDrift = Math.max(maxSpeedDrift, Math.abs(nextSample.speedSquared - initialSpeed));
    maxMomentumDrift = Math.max(maxMomentumDrift, Math.abs(nextSample.angularMomentum - initialMomentum));
  }
  return finish('completed', 'Requested duration integrated within the spherical coordinate chart.');
}
