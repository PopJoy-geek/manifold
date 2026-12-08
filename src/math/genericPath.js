import { assertFinite, assertFiniteArray } from './validation.js';

function normalizeSamples(samples, dimension) {
  if (!Array.isArray(samples) || samples.length === 0) throw new TypeError('path samples must be non-empty.');
  return samples.map((sample, index) => {
    assertFinite(sample.time, `sample ${index} time`);
    assertFiniteArray(sample.coordinates, dimension, `sample ${index} coordinates`);
    return { time: sample.time, coordinates: [...sample.coordinates] };
  }).sort((left, right) => left.time - right.time);
}

/**
 * A piecewise-linear path in coordinate space. Position and velocity are both
 * derived from the same active segment, so velocity is exactly dγ/dt.
 * Periodic coordinates must already be continuously unwrapped by the caller.
 */
export function createPiecewiseLinearManifoldPath({ samples, runtime }) {
  const dimension = runtime.definition.dimension;
  const points = normalizeSamples(samples, dimension);
  if (points.length === 1) {
    runtime.validateCoordinates(points[0].coordinates);
  } else {
    for (let index = 1; index < points.length; index += 1) {
      if (!(points[index].time > points[index - 1].time)) {
        throw new RangeError('path sample times must be strictly increasing.');
      }
    }
  }
  const start = points[0].time;
  const end = points.at(-1).time;
  function segmentAt(time) {
    const clamped = Math.max(start, Math.min(end, time));
    if (points.length === 1) return 0;
    let low = 0;
    let high = points.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (clamped < points[middle].time) high = middle;
      else low = middle;
    }
    return low;
  }
  function evaluateSegment(index, time) {
    const left = points[index];
    const right = points[index + 1];
    const dt = right.time - left.time;
    const clamped = Math.max(left.time, Math.min(right.time, time));
    const fraction = Math.max(0, Math.min(1, (clamped - left.time) / dt));
    const coordinates = left.coordinates.map((value, i) =>
      value + fraction * (right.coordinates[i] - value));
    const velocity = right.coordinates.map((value, i) => (value - left.coordinates[i]) / dt);
    runtime.validateCoordinates(coordinates);
    return { coordinates, velocity };
  }
  return {
    start,
    end,
    samples: points,
    atSegment(index, time) {
      if (!Number.isInteger(index) || index < 0 || index >= points.length - 1) {
        throw new RangeError('path segment index is out of range.');
      }
      return evaluateSegment(index, time);
    },
    at(time) {
      if (points.length === 1) {
        return {
          coordinates: [...points[0].coordinates],
          velocity: Array(dimension).fill(0),
        };
      }
      const index = segmentAt(time);
      return evaluateSegment(index, time);
    },
  };
}

export function metricSpeedSquared(runtime, coordinates, velocity) {
  const metric = runtime.metric.at(coordinates).components;
  return velocity.reduce((sum, value, i) =>
    sum + value * metric[i].reduce((inner, entry, j) => inner + entry * velocity[j], 0), 0);
}

export function metricPathLength(path, runtime, { subdivisions = 8 } = {}) {
  if (!Number.isInteger(subdivisions) || subdivisions < 2 || subdivisions % 2 !== 0) {
    throw new RangeError('subdivisions must be an even integer of at least 2.');
  }
  let length = 0;
  for (let segment = 1; segment < path.samples.length; segment += 1) {
    const left = path.samples[segment - 1].time;
    const right = path.samples[segment].time;
    const h = (right - left) / subdivisions;
    let sum = 0;
    for (let index = 0; index <= subdivisions; index += 1) {
      const point = path.atSegment(segment - 1, left + index * h);
      const speedSquared = metricSpeedSquared(runtime, point.coordinates, point.velocity);
      if (!Number.isFinite(speedSquared) || speedSquared < 0) {
        throw new RangeError('Path metric speed is invalid or negative.');
      }
      const weight = index === 0 || index === subdivisions ? 1 : index % 2 ? 4 : 2;
      sum += weight * Math.sqrt(speedSquared);
    }
    length += h * sum / 3;
  }
  return length;
}
