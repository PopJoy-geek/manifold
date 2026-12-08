import { createLabStore } from './store.js';
import { minkowskiRuntime } from '../../math/lorentzian/spacetimes/minkowski.js';
import { unwrap, requireValue } from '../../math/lorentzian/results.js';
import { integrateWorldline } from './views/worldlines.js';
import { atTime, sampleRefs, stepTime } from './timeNavigation.js';

import { correspondingRef, displayedLines } from './referenceFrame.js';

const defaults = [
  { id: 'clock', name: 'Clock A', role: 'observer', initial: [0, 0, 0, 0], velocity: [0, 0, 0], duration: 5 },
  { id: 'particle', name: 'Particle B', role: 'particle', initial: [0, 0, 0, 0], velocity: [.6, 0, 0], duration: 5 },
  { id: 'ray', name: 'Ray C', role: 'light', initial: [0, 0, 0, 0], velocity: [0, 1, 0], duration: 5 },
];
const camera = (yaw = 0, pitch = 0) => ({ yaw, pitch, zoom: 1, panX: 0, panY: 0 });
function select(s, id, ref, time) {
  return { ...s, selectedWorldlineId: id, selectedEvent: ref, coordinateTimeCursor: time ?? ref?.sample.event.q[0] ?? s.coordinateTimeCursor };
}
function rebuild(s, specs, id) {
  const runtime = unwrap(minkowskiRuntime(.6));
  const worldlinesById = Object.fromEntries(specs.map(spec => [spec.id, integrateWorldline(runtime, spec)]));
  const line = worldlinesById[id] ?? Object.values(worldlinesById)[0];
  const next = {
    ...s, specs, worldlinesById, runtime, modelRevision: runtime.modelRevision,
    observer: s.observer.startsWith('line:') && worldlinesById[s.observer.slice(5)]?.role !== 'observer' && worldlinesById[s.observer.slice(5)]?.role !== 'particle' ? 'stationary' : s.observer
  };
  const visible = line && displayedLines(next)[line.id];
  const ref = visible ? atTime(visible, s.coordinateTimeCursor) ?? sampleRefs(visible)[0] : null;
  return select(next, line?.id ?? null, correspondingRef(worldlinesById, ref), ref?.sample.event.q[0]);
}
export function createNavigatorStore() {
  const initial = rebuild({
    chartId: 'cartesian', viewMode: 'diagram', projectionAxes: [1, 2], filter: 'projection', fixed: [0, 0, 0, 0],
    slice: { axis: 0 }, coordinateTimeCursor: 0, observer: 'stationary', observerBeta: .6, coneSettings: true,
    visible: {}, camerasByView: { diagram: camera(), volume: camera(.62, .30), slice: camera(.62, .30) }, activeInputOwner: null
  }, defaults, 'particle');
  return createLabStore(initial, (s, a) => {
    const lines = displayedLines(s), line = lines[s.selectedWorldlineId];
    const selectDisplay = (id, r, time) => select(s, id, correspondingRef(s.worldlinesById, r), time ?? r?.sample.event.q[0]);
    if (a.revision !== undefined) requireValue(a.revision === s.modelRevision, 'revision', 'Result belongs to an earlier revision.');
    switch (a.type) {
      case 'save': {
        const spec = structuredClone(a.spec);
        requireValue(typeof spec.id === 'string' && /^[A-Za-z0-9_-]+$/.test(spec.id), 'id', 'Invalid worldline ID.');
        const specs = s.specs.filter(v => v.id !== spec.id);
        return rebuild(s, [...specs, spec], spec.id);
      }
      case 'advance': {
        requireValue(line?.role === 'observer' && line.integrationStatus === 'completed', 'observer', 'Select a completed observer trajectory.');
        requireValue(Number.isFinite(a.duration) && a.duration > 0, 'extension', 'Enter a positive laboratory duration.');
        const last = line.segments.at(-1).samples.at(-1);
        const duration = line.spec.duration + a.duration;
        const continuation = { lambda: last.lambda, continuation: true };
        const corners = [...(line.spec.corners ?? []), continuation];
        return rebuild(s, s.specs.map(spec => spec.id === line.id ? { ...spec, duration, corners } : spec), line.id);
      }
      case 'corner': {
        const lambda = s.selectedEvent?.sample.lambda;
        requireValue(lambda > 0 && lambda < line?.spec.duration, 'corner', 'Select an interior event on the worldline.');
        const corners = [...(line.spec.corners ?? []).filter(v => v.lambda !== lambda), { lambda, velocity: a.velocity }].sort((u, v) => u.lambda - v.lambda);
        return rebuild(s, s.specs.map(v => v.id === line.id ? { ...v, corners } : v), line.id);
      }
      case 'delete': return rebuild(s, s.specs.filter(v => v.id !== a.id), s.selectedWorldlineId);
      case 'line': {
        const target = lines[a.id];
        requireValue(target, 'worldline', 'Unknown worldline.');
        return selectDisplay(a.id, atTime(target, s.coordinateTimeCursor) ?? sampleRefs(target)[0]);
      }
      case 'pick':
        requireValue(a.ref.sample.event.modelRevision === s.modelRevision, 'event', 'Stale event.');
        return selectDisplay(a.ref.id, a.ref);
      case 'time': return selectDisplay(line?.id ?? null, line ? atTime(line, a.time) : null, a.time);
      case 'key': return line ? selectDisplay(line.id, stepTime(line, s.selectedEvent, a.key)) : s;
      case 'chart': {
        const changed = { ...s, chartId: a.id };
        const ref = correspondingRef(displayedLines(changed), s.selectedEvent);
        return { ...changed, coordinateTimeCursor: ref?.sample.event.q[0] ?? s.coordinateTimeCursor };
      }
      case 'view': return { ...s, viewMode: a.mode };
      case 'axes':
        requireValue(a.axes.length === 2 && a.axes.every(i => [1, 2, 3].includes(i)) && a.axes[0] !== a.axes[1], 'axes', 'Choose two different spatial axes.');
        return { ...s, projectionAxes: a.axes };
      case 'filter': return { ...s, filter: a.mode, fixed: a.fixed ?? s.fixed };
      case 'slice': return { ...s, slice: { axis: a.axis } };
      case 'observer':
        requireValue(Number.isFinite(a.beta) && Math.abs(a.beta) < 1, 'observer', 'Observer speed must have |β| < 1.');
        return { ...s, observer: a.id, observerBeta: a.beta };
      case 'cone': return { ...s, coneSettings: a.visible };
      case 'visibility': return { ...s, visible: { ...s.visible, [a.id]: a.visible } };
      case 'input': return { ...s, activeInputOwner: a.owner };
      case 'camera': return { ...s, camerasByView: { ...s.camerasByView, [s.viewMode]: a.camera } };
      default: throw new Error('Unknown navigator operation.');
    }
  });
}

export function viewAxes(s) {
  const axes = s.viewMode === 'slice' ? [1, 2, 3] : s.viewMode === 'volume' ? [s.projectionAxes[0], 0, s.projectionAxes[1]] : [s.projectionAxes[0], 0];
  return { axes, hiddenAxes: [0, 1, 2, 3].filter(k => !axes.includes(k)) };
}
