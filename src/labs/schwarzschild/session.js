import { schwarzschildRuntime } from '../../math/lorentzian/spacetimes/schwarzschild.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { staticClock } from '../spacetime/experiments/staticClocks.js';
import { exteriorTrajectory } from '../spacetime/experiments/schwarzschildGeodesics.js';
import { sampleRefs } from '../spacetime/timeNavigation.js';

export const defaults = { experiment: 'clocks', m: 1, r: 6, rB: 10, t: 0, theta: Math.PI / 2, phi: 0,
  duration: 3, direction: -1, ur: -.15, uphi: .055 };
export function compute(spec) {
  const start = performance.now(), rt = unwrap(schwarzschildRuntime(spec.m));
  const initial = [spec.t, spec.r, spec.experiment === 'particle' ? Math.PI / 2 : spec.theta, spec.phi];
  const lines = spec.experiment === 'clocks' ?
    [staticClock(rt, 'A', spec.r, spec.duration, initial), staticClock(rt, 'B', spec.rB, spec.duration, initial)] :
    [exteriorTrajectory(rt, { ...spec, role: spec.experiment, initial })];
  if (lines.length === 2) lines[1].color = '#ffca7c';
  return { spec: { ...spec }, runtime: rt, modelRevision: rt.modelRevision, chartId: rt.chartId,
    worldlinesById: Object.fromEntries(lines.map(l => [l.id, l])),
    selectedWorldlineId: lines[0].id, selectedEvent: sampleRefs(lines[0])[0], elapsedMs: performance.now() - start };
}
export function createSession() {
  return { ...compute(defaults), viewMode: 'diagram', projectionAxes: [1, 3], fixed: [0, 0, 0, 0],
    visible: {}, filter: 'projection', slice: { axis: 0 }, observer: 'stationary', coneSettings: false,
    axisLabels: ['t', 'r', 'θ (rad)', 'φ (rad)'], showClockMarkers: true, si: false };
}
