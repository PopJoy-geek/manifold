import { changeChart } from '../../math/lorentzian/index.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { matrixVectorMultiply } from '../../math/matrix.js';
import { withinInterval } from './views/worldlines.js';

const cache = new WeakMap();
export function displayedLines(state) {
  if (state.chartId !== 'boosted') return state.worldlinesById;
  if (cache.has(state.worldlinesById)) return cache.get(state.worldlinesById);
  const rt = state.runtime, local = rt.inChart('boosted');
  // For this registered linear Minkowski transition one checked Jacobian is
  // global. Keep the accepted source samples and their continuous intervals.
  const J = unwrap(changeChart(rt, rt.event([0, 0, 0, 0]), [], 'boosted')).jacobian;
  const transform = p => ({ ...p, event: local.event(matrixVectorMultiply(J, p.event.q)), u: matrixVectorMultiply(J, p.u) });
  const data = Object.fromEntries(Object.entries(state.worldlinesById).map(([id, line]) => [id, {
    ...line, runtime: local,
    segments: line.segments.map(seg => ({
      ...seg, chartId: 'boosted', samples: seg.samples.map(transform),
      dense: seg.dense.map(d => ({ ...d, chartId: 'boosted', at: lambda => transform(d.at(lambda)) }))
    }))
  }]));
  cache.set(state.worldlinesById, data);
  return data;
}
export function correspondingRef(lines, ref) {
  if (!ref) return null;
  const line = lines[ref.id], seg = line?.segments[ref.segment];
  if (!seg) return null;
  const lambda = ref.sample.lambda, index = seg.samples.findIndex(s => s.lambda >= lambda);
  if (index < 0) return null;
  const b = seg.samples[index], a = seg.samples[index - 1];
  const sample = b.lambda === lambda ? b : a && withinInterval(line, ref.segment, index - 1, (lambda - a.lambda) / (b.lambda - a.lambda));
  return sample ? { id: ref.id, segment: ref.segment, sample } : null;
}
export function displayedState(s) {
  const worldlinesById = displayedLines(s);
  return s.chartId === 'boosted' ? { ...s, canonical: s, runtime: s.runtime.inChart('boosted'), worldlinesById, selectedEvent: correspondingRef(worldlinesById, s.selectedEvent) } : s;
}
