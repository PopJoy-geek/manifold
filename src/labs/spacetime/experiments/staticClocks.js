import { properTime, classifyTangent } from '../../../math/lorentzian/index.js';
import { positive, unwrap } from '../../../math/lorentzian/results.js';
import { lapseSquared } from '../../../math/lorentzian/spacetimes/schwarzschild.js';

export function staticClock(rt, id, radius, duration, initial = [0, radius, Math.PI / 2, 0]) {
  positive(duration, 'clock interval');
  const q = [...initial]; q[1] = radius;
  const event = rt.event(q);
  unwrap(rt.at(q));
  const rate = Math.sqrt(positive(lapseSquared(radius, rt.parameters.m), 'Static clocks require r > 2m.')), u = [1, 0, 0, 0];
  const causal = unwrap(classifyTangent(rt, event, { baseEvent: event, components: u }, { expectedClass: 'timelike' }));
  const at = lambda => ({ event: rt.event([q[0] + lambda, ...q.slice(1)]), u });
  const subdivisions = 32;
  const clock = properTime(rt, { segments: [{ chartId: rt.chartId, lambdaRange: [0, duration], at }] },
    { expectedClass: 'timelike', quadrature: { subdivisions } });
  if (clock.status !== 'completed') throw new Error(clock.error?.message ?? clock.termination.reason);
  let tau = 0;
  const samples = Array.from({ length: subdivisions + 1 }, (_, i) => {
    const lambda = duration * (i / subdivisions);
    if (i) tau += clock.value.segments[i - 1].valueInternal;
    return { lambda, ...at(lambda), causal, normSquared: causal.normSquared, properTime: tau };
  });
  return { id, name: id, role: 'observer', runtime: rt, modelRevision: rt.modelRevision,
    integrationStatus: clock.status, termination: clock.termination, warnings: clock.warnings,
    rate, U: [1 / rate, 0, 0, 0], error: Math.abs(tau - duration * rate),
    segments: [{ chartId: rt.chartId, samples, dense: samples.slice(1).map(() => ({ at })), linearClock: true, monotonicTime: true }] };
}
