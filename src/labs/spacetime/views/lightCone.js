import { changeChart, classifyTangent, constructObserverFrame, normalizeObserver, validateObserverFrame } from '../../../math/lorentzian/index.js';
import { gram } from '../../../math/lorentzian/metric.js';
import { unwrap } from '../../../math/lorentzian/results.js';

export function observerFrame(rt, event, velocity, seeds = [[0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]) {
  const vector = components => ({ baseEvent: event, components });
  const { frame } = unwrap(constructObserverFrame(rt, event, { U: vector(velocity), seeds: seeds.map(vector) }));
  return { frame, diagnostics: unwrap(validateObserverFrame(rt, event, frame)) };
}
export function observerInChart(rt, event, components, chartId) {
  const original = observerFrame(rt, event, unitObserver(rt, event, components));
  if (chartId === rt.chartId) return original;
  const keys = ['U', 'e1', 'e2', 'e3'];
  const moved = unwrap(changeChart(rt, event, keys.map(k => original.frame[k]), chartId));
  const frame = Object.fromEntries(keys.map((k, i) => [k, moved.vectorList[i]]));
  return { frame, diagnostics: unwrap(validateObserverFrame(rt.inChart(chartId), moved.event, frame)) };
}
export function unitObserver(rt, event, components) {
  return unwrap(normalizeObserver(rt, event, { baseEvent: event, components })).U.components;
}
export function nullGenerator(rt, event, frame, n, sign) {
  if (Math.abs(Math.hypot(...n) - 1) > 1e-9 || n.length !== 3 || !n.every(Number.isFinite) || ![1, -1].includes(sign)) throw new Error('Expected a unit direction and a time orientation.');
  const axes = [frame.e1, frame.e2, frame.e3];
  const components = frame.U.components.map((u, k) => sign * u + axes.reduce((s, e, i) => s + n[i] * e.components[k], 0));
  const causal = unwrap(classifyTangent(rt, event, { baseEvent: event, components }, { expectedClass: 'null' }));
  if (causal.orientation !== (sign === 1 ? 'future' : 'past')) throw new Error('Unexpected null orientation.');
  return { components, causal };
}

// A section of the exact Minkowski cone in coordinate directions. Resolve each
// requested ray into the physical observer's tetrad before constructing it.
export function coneSection(rt, event, frame, spatialAxes, count = 32) {
  if (rt.id !== 'minkowski') return { scope: 'local', rings: [], reachability: 'undetermined' };
  const { g } = unwrap(rt.at(event.q));
  const ring = sign => Array.from({ length: spatialAxes.length === 1 ? 2 : count }, (_, i) => {
    const direction = [sign, 0, 0, 0];
    direction[spatialAxes[0]] = spatialAxes.length === 1 ? (i ? 1 : -1) : Math.cos(2 * Math.PI * i / count);
    if (spatialAxes.length > 1) direction[spatialAxes[1]] = Math.sin(2 * Math.PI * i / count);
    const energy = Math.abs(gram(g, frame.U.components, direction));
    const n = [frame.e1, frame.e2, frame.e3].map(e => gram(g, e.components, direction) / energy);
    return nullGenerator(rt, event, frame, n, sign);
  });
  return { scope: 'exact-minkowski', rings: [ring(1), ring(-1)], reachability: 'undetermined' };
}
