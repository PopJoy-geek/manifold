import { changeChart } from '../../math/lorentzian/index.js';
import { schwarzschild } from '../../math/lorentzian/spacetimes/schwarzschild.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { compute, defaults, emitLight, preset } from '../schwarzschild/session.js';
import { historyTime } from '../schwarzschild/history.js';
import { withinInterval } from '../spacetime/views/worldlines.js';

export const experiments = schwarzschild.experiments;
const palette = ['#8cebe3', '#ffd995', '#beaeff', '#95d3ff', '#ffc3e0', '#def4a5'];
export const orbitalDefaults = (experiment, m = 1) => ({
  ...defaults, experiment, m,
  // Dimensionful defaults scale with m for new runs. Edited values remain
  // in the original geometric coordinates and are passed through unchanged.
  r: defaults.r * m, rB: defaults.rB * m, duration: defaults.duration * m,
  uphi: defaults.uphi / m, phi: Math.PI / 2, ...preset(experiment, m)
});

// Equatorial circular timelike launch from the Schwarzschild normalization
// and circular-orbit condition. The Stage 4 solver propagates the initial data.
export function circularParticleLaunch(m) {
  const r = 8 * m;
  const uphi = Math.sqrt(m / (r ** 2 * (r - 3*m)));
  return {r, ur:0, uphi, duration:2*Math.PI/uphi};
}

export function motionSession() {
  return { groups: [], sequence: 0, selected: null, time: 0, start: 0, end: 0,
    timeAxis: 't', playing: false, speed: 1, paths: true, revision: 0, mass: 1 };
}

const timeOf = (event, axis, m) => axis === 't' ? event.q[0] : historyTime(event, m);

function rebuild(state) {
  state.timeAxis = state.groups.some(group => group.lines.some(line =>
    line.segments.some(segment => segment.chartId === 'ingoing-ef'))) ? 'T' : 't';
  const bounds = [];
  for (const group of state.groups) for (const object of group.objects) {
    object.times = object.line.segments.map(segment =>
      segment.samples.map(sample => timeOf(sample.event, state.timeAxis, group.spec.m)));
    bounds.push(object.times[0][0], object.times.at(-1).at(-1));
  }
  state.start = bounds.length ? Math.min(...bounds) : 0;
  state.end = bounds.length ? Math.max(...bounds) : 0;
  state.time = state.start;
  state.playing = false;
  state.revision++;
}
function makeGroup(id, spec, lines, firstColor) {
  return {
    id, spec, lines,
    objects: lines.map((line, i) => ({
      id: id + ':' + line.id, group: id, color: palette[(firstColor + i) % palette.length], line
    }))
  };
}

// The scene shares one mass. Commit changes only after the existing solver has
// accepted the inputs and supplied every proposed worldline.
export function runMotion(state, spec, { add = false, replace = null } = {}) {
  if ((add || replace != null) && state.groups.length && spec.m !== state.mass) {
    throw new Error('mass-conflict');
  }
  if (!Number.isFinite(spec.duration) || spec.duration <= 0) throw new Error('positive-duration');
  const result = compute(spec, undefined, { nativeChart: true, maxSteps: 12000 });
  const lines = Object.values(result.history);
  if (lines.some(line => line.segments.every(segment => segment.samples.length < 2))) {
    throw new Error('no-accepted-interval');
  }
  const before = replace == null ? null : state.groups.find(group => group.id === replace);
  const id = before?.id ?? ++state.sequence;
  const group = makeGroup(id, result.spec, lines, before?.firstColor ?? (2 * (id - 1)));
  group.baseline=before?.baseline ?? Object.freeze({...result.spec});
  group.firstColor = before?.firstColor ?? (2 * (id - 1));
  state.groups = before ? state.groups.map(g => g === before ? group : g) :
    add ? [...state.groups, group] : [group];
  state.mass = spec.m;
  if(!before || !group.objects.some(object=>object.id===state.selected))state.selected=group.objects[0].id;
  rebuild(state);
  return group;
}

export function removeMotion(state, id) {
  state.groups = state.groups.filter(group => group.id !== id);
  state.selected = state.groups[0]?.objects[0].id ?? null;
  rebuild(state);
}

export function emitMotion(state, object, sample) {
  const runtime = object.line.runtime.inChart('ingoing-ef');
  const event = sample.event.chartId === 'ingoing-ef' ? sample.event :
    unwrap(changeChart(object.line.runtime, sample.event, [], runtime.chartId)).event;
  const history = {};
  const spec = { ...state.groups.find(group => group.id === object.group).spec };
  const source = { runtime, spec, chartId: runtime.chartId, history, worldlinesById: history,
    selectedEvent: { sample: { ...sample, event } } };
  emitLight(source);
  const lines = Object.values(source.history);
  if (lines.some(line => line.segments[0].samples.length < 2)) throw new Error('no-accepted-interval');
  const id = ++state.sequence;
  const group = makeGroup(id, spec, lines, 0);
  group.emission = true;
  state.groups.push(group);
  const oldAxis = state.timeAxis;
  rebuild(state);
  seekMotion(state, timeOf(oldAxis === 't' ? event : sample.event, state.timeAxis, state.mass));
}

export const motionObjects = state => state.groups.flatMap(group => group.objects);
export function seekMotion(state, time) {
  state.time = Math.min(state.end, Math.max(state.start, time));
}
export function tickMotion(state, seconds) {
  if (!state.playing) return;
  // At 1×, traverse one complete accepted time window in ~8 wall-clock seconds.
  seekMotion(state, state.time + seconds * state.speed * (state.end - state.start) / 8);
  if (state.time >= state.end) state.playing = false;
}

// Binary search the accepted samples and invert the same dense path used by
// the mathematical views. Never extend a segment beyond its valid interval.
export function motionSample(object, time, axis) {
  const { line, times } = object;
  const m = line.runtime.parameters.m;
  for (const [index, segment] of line.segments.entries()) {
    const timeAt = times[index], { samples, dense } = segment;
    if (time < timeAt[0] || time > timeAt.at(-1)) continue;
    let lo = 0, hi = samples.length - 1;
    while (hi - lo > 1) {
      const i = Math.floor((lo + hi) / 2);
      if (time < timeAt[i]) hi = i;
      else lo = i;
    }
    if (time === timeAt[hi]) return samples[hi];
    if (time === timeAt[lo] || !dense[lo]) return samples[lo];
    const from = samples[lo].lambda, to = samples[hi].lambda;
    let left = 0, right = 1;
    for (let step = 0; step < 27; step++) {
      const fraction = (left + right) / 2;
      const { event } = dense[lo].at(from + fraction * (to - from));
      if (timeOf(event, axis, m) < time) left = fraction;
      else right = fraction;
    }
    return withinInterval(line, index, lo, (left + right) / 2) ??
      { ...samples[lo], heldSample: true };
  }
  return null;
}

export function reading(object, sample) {
  if (!sample) return null;
  const { line } = object;
  const m = line.runtime.parameters.m;
  const { event, u: affine } = sample;
  const u = line.U ?? affine;
  const staticView = (event.chartId === 'ingoing-ef' && event.q[1] > 2*m) ?
    changeChart(line.runtime, event, [{ baseEvent: event, components: u }], 'static') : null;
  const outside = event.chartId === 'static' ? { event, u } :
    staticView?.ok ? { event: staticView.value.event, u: staticView.value.vectorList[0].components } : null;
  const radialSpeed = outside ? outside.u[1] / outside.u[0] : null;
  // The local static observer's tetrad exists only outside the horizon.
  const metric = outside && line.runtime.inChart('static').at(outside.event.q);
  let localSpeed = null;
  if (metric?.ok) {
    const { g } = metric.value;
    const a = outside.u;
    localSpeed = Math.hypot(...a.slice(1).map((component, i) => component * Math.sqrt(g[i+1][i+1]))) /
      (Math.sqrt(-g[0][0]) * a[0]);
  }
  return { event, u, outside, radialSpeed, localSpeed, causal: sample.causal.kind,
    elapsed: line.role === 'light' ? null : sample.properTime,
    constants: line.first, drifts: line.first && [line.energyDrift, line.momentumDrift] };
}
