import { changeChart, classifyTangent, pathFromTrajectory, properTime, signedProduct, solveSpacetimeGeodesic } from '../../math/lorentzian/index.js';
import { atomic, requireValue, unwrap } from '../../math/lorentzian/results.js';
import { boostMatrix, inertialEndpoint } from '../../math/lorentzian/spacetimes/minkowski.js';
import { matrixVectorMultiply } from '../../math/matrix.js';

function complete(result) {
  if (result.status !== 'completed') throw Object.assign(new Error(result.error?.message ?? result.termination.reason),
    { info: result.error ?? { code: result.status, where: 'clock', message: result.termination.reason, details: result.termination } });
  return result.value;
}

export function clockVelocity(speed) {
  const boost = boostMatrix(speed);
  return [boost[0][0], -boost[1][0], 0, 0];
}

// Affine parameter Δt in S. Quadrature measures the moving clock independently
// of the proper-time formula used in the analytical comparison.
export function runClock(rt, initial, fourVelocity, deltaTime) {
  return atomic('runClock', warnings => {
    requireValue(Number.isFinite(deltaTime) && deltaTime > 0, 'clock duration', 'Expected positive coordinate time.');
    const event = rt.event(initial);
    const observer = { baseEvent: event, components: fourVelocity };
    const causal = unwrap(classifyTangent(rt, event, observer));
    requireValue(causal.orientation === 'future' && Math.abs(causal.normSquared + 1) < 1e-9, 'clock',
      'Expected a future-directed unit four-velocity.');
    const velocity = fourVelocity.map(x => x / fourVelocity[0]);
    const trajectory = solveSpacetimeGeodesic(rt, {
      event, tangent: { baseEvent: event, components: velocity },
      expectedClass: 'timelike', parameterKind: 'affine', lambdaRange: [0, deltaTime], stepSize: deltaTime / 16
    });
    const data = complete(trajectory);
    const path = unwrap(pathFromTrajectory(rt, trajectory));
    const elapsed = properTime(rt, path, { expectedClass: 'timelike' });
    const clock = complete(elapsed);
    warnings.push(...trajectory.warnings, ...elapsed.warnings);
    const analytical = deltaTime / fourVelocity[0];
    const target = unwrap(inertialEndpoint(initial, velocity, deltaTime));
    return {
      samples: data.samples, observer, properSeconds: clock.seconds, analyticalSeconds: analytical,
      coordinateSeconds: deltaTime, diagnostics: {
        ...data.diagnostics, quadratureError: clock.estimatedError,
        clockResidual: Math.abs(clock.seconds - analytical),
        endpointResidual: Math.max(...target.map((x, i) => Math.abs(x - data.lastAccepted.event.q[i])))
      }
    };
  });
}

export function deriveExperiment(rt, { initial, speed, duration }) {
  return {
    moving: unwrap(runClock(rt, initial, clockVelocity(speed), duration)),
    stationary: unwrap(runClock(rt, initial, [1, 0, 0, 0], duration))
  };
}

export function representations(rt, experiment, selected) {
  const start = experiment.moving.samples[0].event;
  const event = rt.event(selected.q);
  const vector = experiment.moving.observer.components;
  const moved = unwrap(changeChart(rt, event, [{ baseEvent: event, components: vector }], 'boosted'));
  const displacement = event.q.map((x, i) => x - start.q[i]);
  const delta = { baseEvent: event, components: displacement };
  const interval = unwrap(signedProduct(rt, event, delta, delta));
  const causal = unwrap(classifyTangent(rt, event, delta));
  const boostedDelta = matrixVectorMultiply(moved.jacobian, displacement);
  const transformed = { baseEvent: moved.event, components: boostedDelta };
  const boostedInterval = unwrap(signedProduct(rt.inChart('boosted'), moved.event, transformed, transformed));
  // The Lorentz map is linear everywhere. Reuse the validated global Jacobian
  // for the sampled worldlines, retaining all four coordinates in both charts.
  const worldline = (clock, boosted) => clock.samples.map(({ event: e }) =>
    boosted ? matrixVectorMultiply(moved.jacobian, e.q) : e.q);
  const arrival = experiment.moving.samples.at(-1).event;
  const total = { baseEvent: event, components: arrival.q.map((x, i) => x - start.q[i]) };
  const arrivalInterval = selected === arrival ? interval : unwrap(signedProduct(rt, event, total, total));
  return {
    arrivalInterval,
    interval, boostedInterval, causal, transition: moved.diagnostics,
    cartesian: { event: event.q, velocity: vector, moving: worldline(experiment.moving, false), stationary: worldline(experiment.stationary, false) },
    boosted: { event: moved.event.q, velocity: moved.vectorList[0].components, moving: worldline(experiment.moving, true), stationary: worldline(experiment.stationary, true) }
  };
}
