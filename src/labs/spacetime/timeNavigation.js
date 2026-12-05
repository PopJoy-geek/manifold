import { validSample, withinInterval } from './views/worldlines.js';

export function sampleRefs(line) {
  return line.segments.flatMap((s, segment) => s.samples.filter(sample => validSample(sample, s.chartId)).map(sample => ({ id: line.id, segment, sample })));
}
export function atTime(line, time) {
  if (!Number.isFinite(time)) return null;
  for (const [si, seg] of line.segments.entries()) {
    for (const [j, a] of seg.samples.entries()) {
      if (!validSample(a, seg.chartId)) continue;
      const t = a.event.q[0], b = seg.samples[j + 1];
      if (t === time) return { id: line.id, segment: si, sample: a };
      if (!validSample(b, seg.chartId) || !seg.dense[j]) continue;
      const end = b.event.q[0];
      if (time > Math.min(t, end) && time < Math.max(t, end) && seg.affineCartesian)
        return { id: line.id, segment: si, sample: withinInterval(line, si, j, (time - t) / (end - t)) };
    }
  }
  return null;
}
export function stepTime(line, ref, key) {
  const refs = sampleRefs(line);
  if (key === 'Home') return refs[0];
  if (key === 'End') return refs.at(-1);
  const t = ref?.sample.lambda ?? -Infinity;
  if (['ArrowRight', 'ArrowUp'].includes(key)) return refs.find(r => r.sample.lambda > t) ?? refs.at(-1);
  if (['ArrowLeft', 'ArrowDown'].includes(key)) return refs.findLast(r => r.sample.lambda < t) ?? refs[0];
  return null;
}
