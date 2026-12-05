import { unwrap } from '../../../math/lorentzian/results.js';
import { gram } from '../../../math/lorentzian/metric.js';
import { validSample, withinInterval } from './worldlines.js';

export const coordinateSlice = (axis, value) => ({ axis, value, coordinate: true, evaluate: q => q[axis] });
export function sliceGeometry(rt, event, gradient = [1, 0, 0, 0], basis = [[0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]) {
  const { g, inverse } = unwrap(rt.at(event.q));
  const normalNorm = gram(inverse, gradient, gradient);
  if (!(normalNorm < 0)) return { spacelike: false, normalNorm, induced: null, reason: 'The normal is null or spacelike.' };
  if (basis.some(b => Math.abs(b.reduce((sum, x, i) => sum + x * gradient[i], 0)) > 1e-10)) throw new Error('Basis is not tangent to the slice.');
  return { spacelike: true, normalNorm, induced: basis.map(a => basis.map(b => gram(g, a, b))) };
}

export function intersectSlice(line, spec, tolerance = 1e-9) {
  const events = [], coincidentRanges = [], unresolved = [];
  const add = (segment, sample, kind) => {
    if (!events.some(e => e.segment === segment && Math.abs(e.sample.lambda - sample.lambda) <= tolerance))
      events.push({ lineId: line.id, segment, sample, kind });
  };
  if (!(Number.isFinite(tolerance) && tolerance > 0 && Number.isFinite(spec?.value)) || typeof spec.evaluate !== 'function')
    return { events, coincidentRanges, unresolved: [{ reason: 'invalid slice' }] };
  for (const [si, seg] of line.segments.entries()) {
    for (const sample of seg.samples) {
      try {
        if (!validSample(sample,seg.chartId)) throw new Error('invalid sample');
        const residual = spec.evaluate(sample.event.q) - spec.value;
        if (!Number.isFinite(residual)) throw new Error('non-finite slice function');
        if (Math.abs(residual) <= tolerance) add(si, sample, 'sample');
      }
      catch { unresolved.push({ segment: si, reason: 'invalid function at sample' }); }
    }
    for (let j = 0; j + 1 < seg.samples.length; j++) {
      const a = seg.samples[j], b = seg.samples[j + 1];
      const range = { segment: si, interval: j, range: [a?.lambda, b?.lambda] };
      try {
        if (!validSample(a,seg.chartId) || !validSample(b,seg.chartId) || !seg.dense[j]) throw new Error('unavailable continuous interval');
        const at = f => withinInterval(line, si, j, f);
        const F = f => {
          const v = spec.evaluate(at(f).event.q) - spec.value;
          if (!Number.isFinite(v)) throw new Error('non-finite slice function');
          return v;
        };
        // Coordinate functions on a Cartesian Minkowski inertial leg are affine.
        // For a general supplied F, finite probes cannot certify root completeness.
        const linear = seg.affineCartesian && Number.isInteger(spec.axis) && spec.axis >= 0 && spec.axis < 4 && spec.coordinate === true;
        const n = linear ? 1 : 12;
        const values = Array.from({ length: n + 1 }, (_, k) => F(k / n));
        if (values.every(v => v === 0)) {
          coincidentRanges.push({ ...range, certified: linear });
          if (!linear) unresolved.push({ ...range, reason: 'sampled coincidence only' });
          continue;
        }
        if (!linear) unresolved.push({ ...range, reason: 'additional roots cannot be excluded' });
        for (let k = 0; k < n; k++) {
          const x = k / n, y = (k + 1) / n, v = values[k], w = values[k + 1];
          if (Math.abs(v) <= tolerance) add(si, at(x), 'sample');
          if (Math.sign(v) * Math.sign(w) < 0) {
            let lo = x, hi = y;
            if (linear) lo = hi = x + (y - x) * v / (v - w);
            else for (let m = 0; m < 54; m++) {
              const mid = (lo + hi) / 2;
              if (Math.sign(F(mid)) === Math.sign(v)) lo = mid; else hi = mid;
            }
            add(si, at((lo + hi) / 2), 'crossing');
          }
        }
        // Minimize |F| around sampled extrema to locate off-grid grazing roots.
        for (let k = 1; k < n; k++) {
          if ((values[k] - values[k - 1]) * (values[k + 1] - values[k]) >= 0) continue;
          let lo = (k - 1) / n, hi = (k + 1) / n;
          const sign = values[k] <= values[k - 1] ? 1 : -1;
          for (let m = 0; m < 56; m++) {
            const p = (2 * lo + hi) / 3, q = (lo + 2 * hi) / 3;
            if (sign * F(p) < sign * F(q)) hi = q; else lo = p;
          }
          const f = (lo + hi) / 2;
          if (Math.abs(F(f)) <= tolerance) add(si, at(f), 'tangent');
        }
      } catch (error) { unresolved.push({ ...range, reason: error.message }); }
    }
  }
  return { events: events.sort((a, b) => a.sample.lambda - b.sample.lambda), coincidentRanges, unresolved };
}
