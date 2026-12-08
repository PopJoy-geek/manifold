import { classifyTangent, pathFromTrajectory, properTime, solveSpacetimeGeodesic } from '../../../math/lorentzian/index.js';
import { checkArray, requireValue, unwrap } from '../../../math/lorentzian/results.js';

export function initialTangent(role, velocity) {
  checkArray(velocity, 3, 'spatial velocity or ray direction');
  const speed = Math.hypot(...velocity);
  if (role === 'light') {
    requireValue(speed > 0 && Number.isFinite(speed), 'light ray', 'Specify a finite nonzero direction.');
    return [1, ...velocity.map(x => x / speed)];
  }
  requireValue(['observer', 'particle'].includes(role) && speed < 1, 'velocity', 'A massive clock needs |v| < c.');
  return [1, ...velocity]; // λ is laboratory coordinate duration, independently of the clock.
}

export function integrateWorldline(rt, spec, options = {}) {
  const { id, name, role, initial, duration, velocity, corners = [] } = spec;
  requireValue(typeof name === 'string' && name.trim().length > 0, 'name', 'Enter a worldline name.');
  requireValue(Number.isFinite(duration) && duration > 0, 'duration', 'Duration must be positive.');
  let event = rt.event(initial), tau = 0;
  const legs = [{ lambda: 0, velocity }, ...corners];
  const expectedClass = role === 'light' ? 'null' : 'timelike';
  const segments = [];
  let integrationStatus, termination;
  let legVelocity = velocity;
  for (const [i, leg] of legs.entries()) {
    const start = leg.lambda, end = legs[i + 1]?.lambda ?? duration;
    requireValue(Number.isFinite(end) && end > start, 'corner', 'Corners must lie in order inside the integration interval.');
    if (!leg.continuation) legVelocity = leg.velocity;
    const components = initialTangent(role, legVelocity);
    const result = solveSpacetimeGeodesic(rt, {
      event, tangent: { baseEvent: event, components }, expectedClass,
      parameterKind: 'affine', lambdaRange: [start, end], stepSize: (end - start) / 24, ...options
    });
    integrationStatus = result.status;
    termination = result.termination;
    if (!result.value) {
      if (!segments.length || termination.reason === 'invalid-input') throw new Error(result.error?.message ?? termination.reason);
      integrationStatus = result.status === 'cancelled' ? 'cancelled' : 'partial';
      break;
    }
    const { samples, diagnostics } = result.value;
    const dense = samples.length > 1 ? unwrap(pathFromTrajectory(rt, result)).segments : [];
    const path = { segments: dense, coveredRange: result.value.coveredRange };
    const clock = dense.length ? properTime(rt, path, { expectedClass, quadrature: { subdivisions: 1 } }) : null;
    if (clock && clock.status !== 'completed') throw new Error(clock.error?.message ?? clock.termination.reason);
    const enriched = samples.map((sample, j) => {
      if (j) tau += rt.seconds(clock.value.segments[j - 1].valueInternal);
      return { ...sample, properTime: tau, diagnostics: j ? diagnostics.stepErrors[j - 1] : null };
    });
    segments.push({
      chartId: rt.chartId, samples: enriched, dense, diagnostics, corner: i > 0 && !leg.continuation,
      affineCartesian: rt.id === 'minkowski' && ['cartesian', 'boosted'].includes(rt.chartId)
    });
    event = enriched.at(-1).event;
    if (integrationStatus !== 'completed') break;
  }
  return { id, name, role, spec, runtime: rt, modelRevision: rt.modelRevision, integrationStatus, termination, segments };
}

export function validSample(sample, chartId) {
  const q = sample?.event?.q;
  return Number.isFinite(sample?.lambda) && sample.event?.chartId === chartId &&
    Array.isArray(q) && q.length === 4 && Array.from(q).every(Number.isFinite);
}

// Evaluate only an accepted continuous interval. Dense and chord disagreement
// plus endpoint RK error gives an estimate, not a certified error bound.
export function withinInterval(line, si, j, fraction) {
  const seg = line.segments[si], a = seg.samples[j], b = seg.samples[j + 1];
  if (!validSample(a, seg.chartId) || !validSample(b, seg.chartId)) return null;
  if (fraction === 0) return a;
  if (fraction === 1) return b;
  if (!(fraction > 0 && fraction < 1) || !seg.dense[j] || a.event.chartId !== b.event.chartId) return null;
  const lambda = a.lambda + fraction * (b.lambda - a.lambda);
  const { event, u } = seg.dense[j].at(lambda);
  const rt = line.runtime.inChart(seg.chartId);
  const classification = classifyTangent(rt, event, { baseEvent: event, components: u }, { expectedClass: a.causal.kind, tolerances: seg.tolerances });
  // A Hermite interpolant of a curved null ray may leave the null cone.
  // Only accepted samples or constraint-compatible interpolants can be selected.
  if (!classification.ok) return null;
  const causal = classification.value;
  const estimatedError = Math.max(...event.q.map((v, k) => Math.abs(v - (a.event.q[k] + fraction * (b.event.q[k] - a.event.q[k])))),
    ...(b.diagnostics?.localErrorEstimate ?? []).map(Math.abs));
  return {
    event, u, lambda, causal, normSquared: causal.normSquared, properTime: (seg.affineCartesian || seg.linearClock) && a.properTime != null && b.properTime != null ? a.properTime + fraction * (b.properTime - a.properTime) : null,
    interpolation: { segment: si, interval: j, estimatedError }
  };
}
