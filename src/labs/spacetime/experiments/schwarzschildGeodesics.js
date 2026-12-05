import { classifyTangent, pathFromTrajectory, properTime, solveSpacetimeGeodesic } from '../../../math/lorentzian/index.js';
import { requireValue, unwrap } from '../../../math/lorentzian/results.js';
import { lapseSquared, integrationFloor } from '../../../math/lorentzian/spacetimes/schwarzschild.js';

export function particleVelocity(rt, q, ur, uphi) {
  const { g } = unwrap(rt.at(q));
  return [Math.sqrt((1 + g[1][1] * ur ** 2 + g[3][3] * uphi ** 2) / -g[0][0]), ur, 0, uphi];
}
export function constants(m, sample) {
  const [, r, theta] = sample.event.q;
  return { E: lapseSquared(r, m) * sample.u[0], L: (r * Math.sin(theta)) ** 2 * sample.u[3] };
}
export function radialReference(m, initial, r, sign) {
  const [t0, r0] = initial;
  return t0 + sign * (r - r0 + 2 * m * Math.log1p((r - r0) / (r0 - 2 * m)));
}
export function exteriorTrajectory(rt, { role, initial, duration, direction = 1, ur = 0, uphi = 0, velocity,
  stepSize, maxSteps = 2048 }) {
  const event = rt.event(initial), m = rt.parameters.m;
  unwrap(rt.at(initial));
  requireValue(initial[1] > integrationFloor(m), 'radius', 'Integration requires r > 2.2m (near-horizon safety limit).');
  requireValue(Number.isFinite(duration) && duration !== 0, 'duration', 'Enter a finite nonzero interval.');
  const light = role === 'light';
  requireValue(light || role === 'particle', 'role', 'Unknown trajectory.');
  requireValue(light ? Math.abs(direction) === 1 : Math.abs(initial[2] - Math.PI / 2) < 1e-12, 'initial event',
    'Use a radial light direction ±1 or an equatorial particle.');
  const f = lapseSquared(initial[1], m);
  const components = light ? [1 / f, direction, 0, 0] : velocity ?? particleVelocity(rt, initial, ur, uphi);
  requireValue(light || components[2] === 0, 'velocity', 'Equatorial motion requires Uθ = 0.');
  const expectedClass = light ? 'null' : 'timelike', tangent = { baseEvent: event, components };
  const causal = unwrap(classifyTangent(rt, event, tangent, { expectedClass }));
  requireValue(causal.orientation === 'future' && (light || Math.abs(causal.normSquared + 1) < 1e-8),
    'initial velocity', 'A future-directed normalized initial tangent is required.');
  const tolerances = { model: 1e-7, norm: 1e-7 };
  const result = solveSpacetimeGeodesic(rt, { event, tangent, expectedClass, parameterKind: light ? 'affine' : 'proper-time',
    lambdaRange: [0, duration], stepSize: stepSize ?? Math.min(Math.abs(duration) / 64, m * .0125), maxSteps, tolerances });
  if (!result.value) throw new Error(result.error?.message ?? result.termination.reason);
  const { samples, diagnostics, coveredRange } = result.value;
  const path = samples.length > 1 ? unwrap(pathFromTrajectory(rt, result)) : null;
  const clock = !light && path ? properTime(rt, path, { expectedClass, quadrature: { subdivisions: 1 } }) : null;
  const dense = path ? [...path.segments] : [];
  if (duration < 0) dense.reverse();
  let tau = 0, energyDrift = 0, momentumDrift = 0, timeError = 0, slopeError = 0;
  const first = constants(m, samples[0]);
  const enriched = samples.map((sample, i) => {
    const { E, L } = constants(m, sample), [, r] = sample.event.q;
    energyDrift = Math.max(energyDrift, Math.abs(E - first.E));
    momentumDrift = Math.max(momentumDrift, Math.abs(L - first.L));
    if (light) {
      timeError = Math.max(timeError, Math.abs(sample.event.q[0] - radialReference(m, initial, r, direction)));
      slopeError = Math.max(slopeError, Math.abs(sample.u[1] / sample.u[0] - direction * lapseSquared(r, m)));
    } else if (i) {
      const panel = clock?.value?.segments[i - 1];
      tau = panel && tau !== null ? tau + panel.valueInternal : null;
    }
    return { ...sample, properTime: tau };
  });
  return { id: role, name: light ? 'γ' : 'P', role, runtime: rt, modelRevision: rt.modelRevision,
    integrationStatus: result.status, termination: result.termination, error: result.error, diagnostics, coveredRange,
    warnings: [...result.warnings, ...(clock?.warnings ?? []), ...(clock && clock.status !== 'completed' ? [clock.termination.reason] : [])],
    first, energyDrift, momentumDrift, timeError, slopeError,
    segments: [{ chartId: rt.chartId, samples: enriched, dense, diagnostics, monotonicTime: true, tolerances, linearClock: true }] };
}
