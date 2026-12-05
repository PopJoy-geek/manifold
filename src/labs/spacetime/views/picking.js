import { validSample, withinInterval } from './worldlines.js';
import { coordinateSlice, intersectSlice } from './slice.js';

export function projectSegments(line, { axes, fixed = {}, chartId = 'cartesian' }) {
  const primitives = [], pickIndex = [], omittedRanges = [];
  const point = (sample, segment, interval, fraction) => ({ coords: axes.map(k => sample.event.q[k]), sample, line, segment, interval, fraction });
  const append = points => { primitives.push(points); pickIndex.push(points); };
  for (const [si, seg] of line.segments.entries()) {
    if (seg.chartId !== chartId) { omittedRanges.push({ segment: si, reason: 'different chart' }); continue; }
    let run = [];
    function flush() { if (run.length) append(run); run = []; }
    for (let j = 0; j < seg.samples.length; j++) {
      const a = seg.samples[j], b = seg.samples[j + 1];
      if (!validSample(a, chartId)) { flush(); omittedRanges.push({ segment: si, index: j, reason: 'missing or invalid sample' }); continue; }
      const fits = s => Object.entries(fixed).every(([k, v]) => Math.abs(s.event.q[k] - v) <= 1e-9);
      if (!validSample(b, chartId) || !seg.dense[j]) {
        if (fits(a) && !run.length) run.push(point(a, si, j, 0));
        flush(); continue;
      }
      if (fits(a) && fits(b) && (seg.affineCartesian || !Object.keys(fixed).length)) {
        if (!run.length) run.push(point(a, si, j, 0));
        run.push(point(b, si, j, 1)); continue;
      }
      flush();
      omittedRanges.push({ segment: si, range: [a.lambda, b.lambda], reason: 'fixed coordinates' });
      if (!seg.affineCartesian) continue;
      const key = Object.keys(fixed).find(k => a.event.q[k] !== b.event.q[k]);
      if (key === undefined) continue;
      const f = (fixed[key] - a.event.q[key]) / (b.event.q[key] - a.event.q[key]);
      if (f >= 0 && f <= 1) {
        const hit = withinInterval(line, si, j, f);
        if (fits(hit)) append([point(hit, si, j, f)]);
      }
    }
  }
  return { primitives, pickIndex, omittedRanges };
}

export { intersectSlice, coordinateSlice };

export function pickEvent(screenPoint, pickIndex, { screen, tolerance = 8 }) {
  const candidates = [], ranges = [];
  for (const points of pickIndex) for (let i = 0; i < Math.max(1, points.length - 1); i++) {
    const a = points[i], b = points[i + 1] ?? a, p = screen(a.coords), q = screen(b.coords);
    if (!p || !q) continue;
    const dx = q[0] - p[0], dy = q[1] - p[1], d = dx * dx + dy * dy;
    const t = d ? Math.max(0, Math.min(1, ((screenPoint[0] - p[0]) * dx + (screenPoint[1] - p[1]) * dy) / d)) : 0;
    if (Math.hypot(p[0] + t * dx - screenPoint[0], p[1] + t * dy - screenPoint[1]) > tolerance) continue;
    // The navigator uses orthographic cameras for both diagrams.
    const collapsed = d <= 1e-18 && a !== b;
    if (collapsed) ranges.push({id:a.line.id,segment:a.segment,range:[a.sample.lambda,b.sample.lambda]});
    const options = collapsed ? [a.sample, b.sample] : [t === 0 ? a.sample : t === 1 ? b.sample : withinInterval(b.line, b.segment, b.interval, t)];
    for (const sample of options) if (sample && !candidates.some(c => c.id === a.line.id && c.segment === a.segment && c.sample.lambda === sample.lambda))
      candidates.push({ id: a.line.id, segment: a.segment, sample, hidden: sample.event.q });
  }
  return { candidates, ranges, constraintsNeeded: ranges.length > 0 || candidates.length !== 1 };
}
