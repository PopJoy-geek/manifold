import { createSphereAtlas } from './sphereCharts.js';
import { solveParallelTransport } from './parallelTransport.js';
import { assertFinite, assertFiniteArray, assertRadius } from './validation.js';
import { angleDifferenceModuloTwoPi, signedSphericalPolygonArea } from './sphericalArea.js';

const distance = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));

function normalizePathSample(sample) {
  assertFinite(sample.time, 'sample time');
  assertFiniteArray(sample.position, 3, 'sample position');
  assertFiniteArray(sample.velocity, 3, 'sample velocity');
  return { time: sample.time, position: [...sample.position], velocity: [...sample.velocity] };
}

function insertEquatorCrossing(left, right, radius) {
  if (left.position[2] === 0 || right.position[2] === 0 || left.position[2] * right.position[2] > 0) return null;
  const fraction = Math.abs(left.position[2]) / (Math.abs(left.position[2]) + Math.abs(right.position[2]));
  const raw = left.position.map((value, i) => value + fraction * (right.position[i] - value));
  const length = Math.hypot(...raw);
  const position = raw.map((value) => value * radius / length);
  const velocity = left.velocity.map((value, i) => value + fraction * (right.velocity[i] - value));
  return {
    time: left.time + fraction * (right.time - left.time),
    position,
    velocity,
  };
}

function chartSegments(atlas, path) {
  const expanded = [path[0]];
  for (let i = 1; i < path.length; i += 1) {
    const crossing = insertEquatorCrossing(path[i - 1], path[i], atlas.radius);
    if (crossing) expanded.push(crossing);
    expanded.push(path[i]);
  }
  const groups = [];
  let current = [];
  for (const sample of expanded) {
    const chartId = atlas.chartIdForPosition(sample.position);
    if (current.length && current[0].chartId !== chartId) {
      groups.push(current);
      // The equator sample belongs to both charts. Keeping it in both groups
      // makes the parameter intervals contiguous at a transition.
      current = [{ ...current.at(-1), chartId }];
      current.push({ ...sample, chartId });
    } else {
      current.push({ ...sample, chartId });
    }
  }
  if (current.length) groups.push(current);
  return groups.map((group) => {
    const sphereChart = atlas.chart(group[0].chartId);
    return {
      chartId: group[0].chartId,
      chart: sphereChart,
      samples: group.map((sample) => ({
        ...sample,
        coordinates: sphereChart.fromPosition(sample.position),
        components: sphereChart.tangentComponents(sphereChart.fromPosition(sample.position), sample.velocity),
      })),
    };
  });
}

function hermiteCurve(segment) {
  const samples = segment.samples;
  const start = samples[0].time;
  const end = samples.at(-1).time;
  if (samples.length === 1 || end === start) {
    return {
      start,
      end,
      at: () => ({ coordinates: [...samples[0].coordinates], velocity: [...samples[0].components] }),
    };
  }
  function interval(time) {
    let low = 0;
    let high = samples.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (time <= samples[middle].time) high = middle;
      else low = middle;
    }
    return samples[low].time === time && low > 0 ? [low - 1, low] : [low, low + 1];
  }
  return {
    start,
    end,
    at(time) {
      const clamped = Math.max(start, Math.min(end, time));
      const [leftIndex, rightIndex] = interval(clamped);
      const left = samples[leftIndex];
      const right = samples[rightIndex];
      const duration = right.time - left.time;
      if (duration <= 0) {
        return { coordinates: [...right.coordinates], velocity: [...right.components] };
      }
      const s = (clamped - left.time) / duration;
      const s2 = s * s;
      const s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1;
      const h10 = s3 - 2 * s2 + s;
      const h01 = -2 * s3 + 3 * s2;
      const h11 = s3 - s2;
      const d00 = 6 * s2 - 6 * s;
      const d10 = 3 * s2 - 4 * s + 1;
      const d01 = -6 * s2 + 6 * s;
      const d11 = 3 * s2 - 2 * s;
      const coordinates = left.coordinates.map((value, i) =>
        h00 * value + h10 * duration * left.components[i]
        + h01 * right.coordinates[i] + h11 * duration * right.components[i]);
      const velocity = left.coordinates.map((value, i) =>
        (d00 * value + d10 * duration * left.components[i]
          + d01 * right.coordinates[i] + d11 * duration * right.components[i]) / duration);
      return { coordinates, velocity };
    },
  };
}

export function createSphereChartPath({ radius, samples }) {
  assertRadius(radius);
  if (!Array.isArray(samples) || samples.length === 0) throw new TypeError('samples must be a non-empty array.');
  const path = samples.map(normalizePathSample).sort((a, b) => a.time - b.time);
  const atlas = createSphereAtlas(radius);
  const segments = chartSegments(atlas, path).map((segment) => {
    const curve = hermiteCurve(segment);
    return { ...segment, curve };
  });
  return { radius, atlas, path, segments };
}

export function pathLength(samples) {
  let length = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const dt = samples[i].time - samples[i - 1].time;
    length += dt * (Math.hypot(...samples[i].velocity) + Math.hypot(...samples[i - 1].velocity)) / 2;
  }
  return length;
}

export function signedParallelTransportAngle(initialVector, finalVector, position) {
  assertFiniteArray(initialVector, 3, 'initial vector');
  assertFiniteArray(finalVector, 3, 'final vector');
  assertFiniteArray(position, 3, 'position');
  const normalLength = Math.hypot(...position);
  if (normalLength === 0) throw new RangeError('position must be nonzero.');
  const normal = position.map((value) => value / normalLength);
  const dot = initialVector.reduce((sum, value, i) => sum + value * finalVector[i], 0);
  const cross = [
    initialVector[1] * finalVector[2] - initialVector[2] * finalVector[1],
    initialVector[2] * finalVector[0] - initialVector[0] * finalVector[2],
    initialVector[0] * finalVector[1] - initialVector[1] * finalVector[0],
  ];
  const orientedCross = cross.reduce((sum, value, i) => sum + value * normal[i], 0);
  return Math.atan2(orientedCross, dot);
}

export function parallelTransportSpherePath({
  radius,
  samples,
  initialAmbientVector,
  stepSize = 0.01,
  sourcePathStatus = 'completed',
  sourcePathMessage = '',
}) {
  assertFiniteArray(initialAmbientVector, 3, 'initial ambient vector');
  if (!['completed', 'chart-boundary', 'step-limit', 'numerical-failure'].includes(sourcePathStatus)) {
    throw new RangeError(`Unknown source path status: ${sourcePathStatus}`);
  }
  const path = createSphereChartPath({ radius, samples });
  let ambientVector = [...initialAmbientVector];
  const transported = [];
  const transitions = [];
  let status = 'completed';
  let message = 'Parallel transport completed through the sphere chart overlap.';
  for (let index = 0; index < path.segments.length; index += 1) {
    const segment = path.segments[index];
    if (index > 0) {
      transitions.push({ time: segment.curve.start, from: path.segments[index - 1].chartId, to: segment.chartId });
    }
    const initialCoordinates = segment.curve.at(segment.curve.start).coordinates;
    const initialVector = segment.chart.tangentComponents(initialCoordinates, ambientVector);
    const result = solveParallelTransport({
      christoffel: segment.chart.christoffel,
      curve: (time) => segment.curve.at(segment.curve.start + time),
      initialVector,
      duration: segment.curve.end - segment.curve.start,
      stepSize,
    });
    if (result.status !== 'completed') {
      status = result.status;
      message = result.message;
    }
    const segmentSamples = result.samples.map((sample, sampleIndex) => {
      const localTime = sample.time + segment.curve.start;
      const position = segment.chart.toPosition(sample.coordinates);
      const vector = segment.chart.ambientVector(sample.coordinates, sample.vector);
      return {
        time: localTime,
        chartId: segment.chartId,
        coordinates: sample.coordinates,
        components: sample.vector,
        position,
        vector,
        normSquared: (() => {
          const metric = segment.chart.metric(sample.coordinates);
          return sample.vector.reduce((sum, value, i) =>
            sum + value * metric[i].reduce((inner, entry, j) => inner + entry * sample.vector[j], 0), 0);
        })(),
        isSegmentStart: sampleIndex === 0,
      };
    });
    if (index === 0) transported.push(...segmentSamples);
    else transported.push(...segmentSamples.slice(1));
    ambientVector = segmentSamples.at(-1).vector;
    if (result.status !== 'completed') break;
  }
  const start = path.path[0].position;
  const end = path.path.at(-1).position;
  const closureDistance = distance(start, end);
  const closedTolerance = 1e-7 * Math.max(1, radius);
  const closed = closureDistance <= closedTolerance;
  const transportCompleted = status === 'completed';
  const sourcePathCompleted = sourcePathStatus === 'completed';
  const completeLoop = closed && sourcePathCompleted;
  const angle = completeLoop && transportCompleted && transported.length
    && Math.hypot(...initialAmbientVector) > 0 && Math.hypot(...transported.at(-1).vector) > 0
    ? signedParallelTransportAngle(initialAmbientVector, transported.at(-1).vector, start)
    : null;
  const area = completeLoop && path.path.length >= 3
    ? signedSphericalPolygonArea({ positions: path.path.map((sample) => sample.position), radius })
    : completeLoop
      ? { solidAngle: 0, signedArea: 0, absoluteArea: 0, areaOverRadiusSquared: 0 }
      : null;
  const holonomyDifferenceModuloTwoPi = angle === null || area === null
    ? null
    : angleDifferenceModuloTwoPi(angle, area.areaOverRadiusSquared);
  const initialNormSquared = transported[0]?.normSquared ?? null;
  const finalNormSquared = transported.at(-1)?.normSquared ?? initialNormSquared;
  const maxAbsoluteNormDrift = initialNormSquared === null
    ? null
    : Math.max(...transported.map((sample) => Math.abs(sample.normSquared - initialNormSquared)));
  const relativeNormDrift = initialNormSquared === null || Math.abs(initialNormSquared) === 0
    ? null
    : maxAbsoluteNormDrift / Math.abs(initialNormSquared);
  const maxTangencyResidual = transported.length
    ? Math.max(...transported.map((sample) => {
      const dot = sample.position.reduce((sum, value, i) => sum + value * sample.vector[i], 0);
      return Math.abs(dot) / (radius * radius);
    }))
    : null;
  const signedMetricNorm = (squaredNorm) => {
    if (squaredNorm === null) return null;
    return Math.sign(squaredNorm) * Math.sqrt(Math.abs(squaredNorm));
  };
  return {
    status,
    transportStatus: status,
    transportCompleted,
    sourcePathStatus,
    sourcePathMessage,
    sourcePathCompleted,
    completed: transportCompleted && sourcePathCompleted,
    message,
    radius,
    chartIds: path.segments.map((segment) => segment.chartId),
    transitions,
    samples: transported,
    acceptedSamples: transported.length,
    initialVector: [...initialAmbientVector],
    initialPathTangent: [...path.path[0].velocity],
    finalVector: transported.length ? [...transported.at(-1).vector] : [...initialAmbientVector],
    endpointPosition: transported.length ? [...transported.at(-1).position] : [...start],
    pathLength: pathLength(path.path),
    initialNormSquared,
    finalNormSquared,
    initialMetricNorm: signedMetricNorm(initialNormSquared),
    finalMetricNorm: signedMetricNorm(finalNormSquared),
    maxAbsoluteNormDrift,
    relativeNormDrift,
    maxTangencyResidual,
    closed,
    closureDistance,
    signedArea: area?.signedArea ?? null,
    absoluteArea: area?.absoluteArea ?? null,
    solidAngle: area?.solidAngle ?? null,
    areaOverRadiusSquared: area?.areaOverRadiusSquared ?? null,
    holonomyAngle: angle,
    holonomyDegrees: angle === null ? null : angle * 180 / Math.PI,
    holonomyDifferenceModuloTwoPi,
  };
}

export function sampleSphereCurve({
  radius,
  duration,
  stepSize,
  positionAt,
  velocityAt = null,
}) {
  assertRadius(radius);
  assertFinite(duration, 'duration');
  assertFinite(stepSize, 'stepSize');
  if (duration < 0 || stepSize <= 0) throw new RangeError('duration must be nonnegative and stepSize positive.');
  const steps = Math.ceil(duration / stepSize);
  const actualStep = steps ? duration / steps : 0;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const time = index * actualStep;
    const position = positionAt(time);
    const velocity = velocityAt
      ? velocityAt(time)
      : positionAt(Math.min(duration, time + 1e-6)).map((value, i) =>
        (value - positionAt(Math.max(0, time - 1e-6))[i]) / (Math.min(duration, time + 1e-6) - Math.max(0, time - 1e-6)));
    return { time, position, velocity };
  });
}

function greatCircleBasis(start, end) {
  const a = start.map((value) => value / Math.hypot(...start));
  const b = end.map((value) => value / Math.hypot(...end));
  const cosine = Math.max(-1, Math.min(1, a.reduce((sum, value, i) => sum + value * b[i], 0)));
  const sine = Math.hypot(...[
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]);
  const angle = Math.atan2(sine, cosine);
  if (sine > 1e-12) return { a, b, sine, angle };
  const candidate = Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const normal = [
    a[1] * candidate[2] - a[2] * candidate[1],
    a[2] * candidate[0] - a[0] * candidate[2],
    a[0] * candidate[1] - a[1] * candidate[0],
  ];
  const normalLength = Math.hypot(...normal);
  return {
    a,
    normal: normal.map((value) => value / normalLength),
    sine: 0,
    angle: Math.acos(cosine),
  };
}

function greatCircleState(start, end, fraction, radius) {
  const basis = greatCircleBasis(start, end);
  const angle = basis.angle * fraction;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  let unit;
  let tangent;
  if (basis.sine > 1e-12) {
    const coefficientA = Math.sin((1 - fraction) * basis.angle) / basis.sine;
    const coefficientB = Math.sin(fraction * basis.angle) / basis.sine;
    unit = basis.a.map((value, i) => coefficientA * value + coefficientB * basis.b[i]);
    tangent = basis.a.map((value, i) =>
      (-basis.angle * Math.cos((1 - fraction) * basis.angle) * value
        + basis.angle * Math.cos(fraction * basis.angle) * basis.b[i]) / basis.sine);
  } else {
    unit = basis.a.map((value, i) => cosine * value + sine * basis.normal[i]);
    tangent = basis.a.map((value, i) => -sine * value + cosine * basis.normal[i]);
  }
  return {
    position: unit.map((value) => radius * value),
    velocity: tangent.map((value) => radius * value),
  };
}

/**
 * Approximate a captured sphere polyline by geodesic arcs between successive
 * positions. Times use cumulative arc length; interior samples make the
 * Christoffel transport curve numerically faithful to those arcs.
 */
export function createPiecewiseGeodesicSpherePath({
  radius,
  positions,
  subdivisions = 8,
  close = false,
}) {
  assertRadius(radius);
  if (!Array.isArray(positions) || positions.length < 2) {
    throw new TypeError('A drawn path needs at least two positions.');
  }
  if (!Number.isInteger(subdivisions) || subdivisions < 1) {
    throw new RangeError('subdivisions must be a positive integer.');
  }
  const captured = positions.map((position) => {
    assertFiniteArray(position, 3, 'drawn path position');
    const length = Math.hypot(...position);
    if (Math.abs(length - radius) > 1e-6 * Math.max(1, radius)) {
      throw new RangeError('Drawn path positions must lie on the sphere.');
    }
    return position.map((value) => value * radius / length);
  });
  if (close && distance(captured[0], captured.at(-1)) > 1e-8 * Math.max(1, radius)) {
    captured.push([...captured[0]]);
  }
  const samples = [];
  let currentTime = 0;
  for (let segment = 1; segment < captured.length; segment += 1) {
    const start = captured[segment - 1];
    const end = captured[segment];
    const basis = greatCircleBasis(start, end);
    const segmentLength = radius * basis.angle;
    for (let step = segment === 1 ? 0 : 1; step <= subdivisions; step += 1) {
      const fraction = step / subdivisions;
      const state = greatCircleState(start, end, fraction, radius);
      samples.push({
        time: currentTime + fraction * segmentLength,
        position: state.position,
        velocity: segmentLength === 0
          ? [0, 0, 0]
          : state.velocity.map((value) => value / (radius * basis.angle)),
      });
    }
    currentTime += segmentLength;
  }
  return samples;
}

export function createLatitudeLoopSamples({ radius, theta, phi = 0, stepSize = 0.02 }) {
  return sampleSphereCurve({
    radius,
    duration: 2 * Math.PI,
    stepSize,
    positionAt: (time) => [
      radius * Math.sin(theta) * Math.cos(phi + time),
      radius * Math.sin(theta) * Math.sin(phi + time),
      radius * Math.cos(theta),
    ],
    velocityAt: (time) => [
      -radius * Math.sin(theta) * Math.sin(phi + time),
      radius * Math.sin(theta) * Math.cos(phi + time),
      0,
    ],
  });
}

export function createEquatorLoopSamples({ radius, phi = 0, stepSize = 0.02 }) {
  return createLatitudeLoopSamples({ radius, theta: Math.PI / 2, phi, stepSize });
}

export function createOctantTriangleSamples({ radius, reverse = false, subdivisions = 32 }) {
  const positions = reverse
    ? [[radius, 0, 0], [0, 0, radius], [0, radius, 0], [radius, 0, 0]]
    : [[radius, 0, 0], [0, radius, 0], [0, 0, radius], [radius, 0, 0]];
  return createPiecewiseGeodesicSpherePath({ radius, positions, subdivisions });
}
