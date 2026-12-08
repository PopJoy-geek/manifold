import { atomic, checkArray, finite, four, requireValue, unwrap } from './results.js';
import { checkEvent } from './registry.js';
import { changeChart } from './charts.js';

// Cubic Hermite dense output interpolates the accepted positions AND tangents;
// a chart seam has two representations of one endpoint and no interval of its own.
export function pathFromTrajectory(rt, result) {
  return atomic('pathFromTrajectory', () => {
    const data = result.value;
    requireValue(data?.samples?.length >= 2, 'trajectory', 'No accepted interval.');
    const samples = [...data.samples];
    if (samples[0].lambda > samples.at(-1).lambda) samples.reverse();
    const segments = [];
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i], h = b.lambda - a.lambda;
      if (h === 0 && a.event.chartId !== b.event.chartId) continue;
      requireValue(h > 0 && a.event.chartId === b.event.chartId, 'trajectory', 'Invalid segment order or chart seam.');
      const local = rt.inChart(a.event.chartId);
      const x = [...checkEvent(local, a.event)], y = [...checkEvent(local, b.event)];
      const u = [...checkArray(a.u, 4, 'trajectory tangent')], v = [...checkArray(b.u, 4, 'trajectory tangent')];
      const expectedClass = a.causal?.kind === b.causal?.kind ? a.causal?.kind : undefined;
      const start = a.lambda, end = b.lambda;
      segments.push({
        chartId: local.chartId, expectedClass, lambdaRange: [start, end], at(lambda) {
          if (lambda === start) return { event: local.event(x), u: [...u] };
          if (lambda === end) return { event: local.event(y), u: [...v] };
          const t = (lambda - start) / h;
          const q = four(j => x[j] + t * t * (3 - 2 * t) * (y[j] - x[j]) + h * t * (1 - t) * ((1 - t) * u[j] - t * v[j]));
          const velocity = four(j => 6 * t * (1 - t) * (y[j] - x[j]) / h + (1 - 4 * t + 3 * t * t) * u[j] + (3 * t * t - 2 * t) * v[j]);
          return { event: local.event(q), u: velocity };
        }
      });
    }
    requireValue(segments.length, 'trajectory', 'No nonempty intervals.');
    return { segments, coveredRange: [...data.coveredRange], sourceStatus: result.status };
  });
}

export function intervals(path, requested) {
  requireValue(Array.isArray(path?.segments) && path.segments.length, 'path', 'Expected a nonempty piecewise path.');
  const { segments } = path;
  for (const [i, s] of segments.entries()) {
    const [a, b] = checkArray(s.lambdaRange, 2, 'segment range');
    requireValue(b > a && (!i || a === segments[i - 1].lambdaRange[1]) && typeof s.at === 'function', 'path', 'Segments must be ordered, contiguous and differentiable.');
  }
  const range = requested ?? path.coveredRange ?? [segments[0].lambdaRange[0], segments.at(-1).lambdaRange[1]];
  const [start, end] = checkArray(range, 2, 'lambdaRange');
  const lo = Math.min(start, end), hi = Math.max(start, end);
  requireValue(lo >= segments[0].lambdaRange[0] && hi <= segments.at(-1).lambdaRange[1], 'path range', 'Requested interval is outside the path.');
  const pieces = segments.map(segment => ({ segment, a: Math.max(lo, segment.lambdaRange[0]), b: Math.min(hi, segment.lambdaRange[1]) }))
    .filter(p => p.a < p.b || (start === end && p.a === p.b));
  if (start === end) return pieces.slice(0, 1);
  return start < end ? pieces : pieces.reverse().map(({ segment, a, b }) => ({ segment, a: b, b: a }));
}

export function pathPoint(rt, segment, time) {
  const point = segment.at(finite(time, 'path time'));
  checkEvent(rt, point.event);
  rt.local(point.event.q);
  checkArray(point.u, 4, 'path tangent');
  return point;
}

// Compare endpoints only when reaching a segment junction so a broken later
// segment cannot erase an already integrated clock or transported vector.
export function checkJunction(rt, previous, next, vectors = []) {
  const source = rt.inChart(previous.chartId);
  const moved = source.chartId === rt.chartId ? { event: previous, vectorList: vectors }
    : unwrap(changeChart(source, previous, vectors, rt.chartId));
  const samePoint = next.q.every((x, i) => {
    const period = rt.chart.axes[i].period;
    let difference = x - moved.event.q[i];
    if (period) difference -= Math.round(difference / period) * period;
    return Math.abs(difference) <= 1e-9 * Math.max(1, Math.abs(x));
  });
  requireValue(samePoint, 'path.junction', 'Adjacent segments must meet at the same event.');
  return moved.vectorList;
}
