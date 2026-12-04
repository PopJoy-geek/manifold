import { evaluateSpherePoint } from '../math/model.js';
import { tangentVelocity } from '../math/sphere.js';
import { solveGeodesic, geodesicDerivative } from '../math/geodesic.js';
import {
  createEquatorLoopSamples,
  createLatitudeLoopSamples,
  createOctantTriangleSamples,
  createPiecewiseGeodesicSpherePath,
  parallelTransportSpherePath,
} from '../math/sphereTransport.js';
import { createManifoldRuntime } from '../math/manifolds/index.js';
import { solveGenericGeodesic, genericGeodesicPhaseDerivative } from '../math/geodesicEngine.js';
import { computeRiemannCurvature } from '../math/curvatureEngine.js';
import { solveParallelTransport } from '../math/parallelTransport.js';
import { determinant } from '../math/matrix.js';

function inner(metric, left, right) {
  return left.reduce((sum, value, i) =>
    sum + value * metric[i].reduce((row, entry, j) => row + entry * right[j], 0), 0);
}

function createLinearCoordinateCurve(samples, runtime) {
  const firstTime = samples[0].time;
  const lastTime = samples.at(-1).time;
  return {
    start: firstTime,
    end: lastTime,
    at(time) {
      const clamped = Math.max(firstTime, Math.min(lastTime, time));
      if (samples.length === 1) {
        return { coordinates: [...samples[0].coordinates], velocity: [...samples[0].velocity] };
      }
      let index = 1;
      while (index < samples.length - 1 && samples[index].time < clamped) index += 1;
      const left = samples[index - 1];
      const right = samples[index];
      const h = right.time - left.time;
      if (h <= 0) return { coordinates: [...right.coordinates], velocity: [...right.velocity] };
      const fraction = (clamped - left.time) / h;
      const coordinates = left.coordinates.map((value, i) =>
        value + fraction * (right.coordinates[i] - value));
      const velocity = left.velocity.map((value, i) =>
        value + fraction * (right.velocity[i] - value));
      runtime.validateCoordinates(coordinates);
      return { coordinates, velocity };
    },
  };
}

function createDrawnCoordinateSamples(state, runtime, subdivisions = 10) {
  const coordinates = state.drawnPath.pathCoordinates;
  if (coordinates.length < 2) return null;
  const samples = [];
  let time = 0;
  for (let segment = 1; segment < coordinates.length; segment += 1) {
    const start = coordinates[segment - 1];
    const end = coordinates[segment];
    const metric = runtime.metric.at(start).components;
    const delta = end.map((value, i) => value - start[i]);
    const length = Math.sqrt(Math.max(0, inner(metric, delta, delta)));
    const velocity = length > 1e-14 ? delta.map((value) => value / length) : delta.map(() => 0);
    for (let step = segment === 1 ? 0 : 1; step <= subdivisions; step += 1) {
      const fraction = step / subdivisions;
      const point = start.map((value, i) => value + fraction * delta[i]);
      samples.push({
        time: time + fraction * length,
        coordinates: point,
        velocity,
        position: runtime.embedding(point),
        ambientVelocity: runtime.tangentVelocity(point, velocity),
        speedSquared: inner(metric, velocity, velocity),
      });
    }
    time += length;
  }
  return samples;
}

function genericParallelTransport(state, runtime, pointModel, trajectory, drawnSamples) {
  const sourceSamples = state.parallel.path === 'drawn' ? drawnSamples : trajectory.samples;
  if (!sourceSamples || sourceSamples.length === 0) return null;
  const first = sourceSamples[0];
  const { components: g, kind } = runtime.metric.at(first.coordinates);
  if (g.length !== 2 || kind !== 'riemannian') {
    throw new RangeError('Transport angles require a two-dimensional positive-definite metric.');
  }
  const pathSpeed = Math.sqrt(inner(g, first.velocity, first.velocity));
  if (pathSpeed === 0) return null;
  if (!Number.isFinite(pathSpeed)) throw new RangeError('Invalid path tangent norm.');
  const tangent = first.velocity.map(value => value / pathSpeed);
  // Rotating the metric dual gives a positively oriented, g-orthogonal vector.
  const [p0, p1] = g.map(row => row[0] * tangent[0] + row[1] * tangent[1]);
  const orthogonal = [-p1, p0];
  const length = Math.sqrt(inner(g, orthogonal, orthogonal));
  if (!(length > 0 && Number.isFinite(length))) throw new RangeError('Invalid orthogonal vector norm.');
  const initialVector = tangent.map((value, i) =>
    Math.cos(state.parallel.angle) * value + Math.sin(state.parallel.angle) * (orthogonal[i] / length));
  const curve = createLinearCoordinateCurve(sourceSamples, runtime);
  const raw = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve: (time) => curve.at(curve.start + time),
    initialVector,
    duration: curve.end - curve.start,
    stepSize: 0.01,
  });
  const samples = raw.samples.map((sample) => {
    const vector = runtime.tangentVelocity(sample.coordinates, sample.vector);
    const metric = runtime.metric.at(sample.coordinates).components;
    const frame = runtime.basis(sample.coordinates);
    const normal = [
      frame[0][1] * frame[1][2] - frame[0][2] * frame[1][1],
      frame[0][2] * frame[1][0] - frame[0][0] * frame[1][2],
      frame[0][0] * frame[1][1] - frame[0][1] * frame[1][0],
    ];
    const normalLength = Math.hypot(...normal);
    return {
      time: sample.time,
      coordinates: sample.coordinates,
      components: sample.vector,
      position: runtime.embedding(sample.coordinates),
      vector,
      normSquared: inner(metric, sample.vector, sample.vector),
      tangencyResidual: normalLength > 0
        ? Math.abs(vector.reduce((sum, value, i) => sum + value * normal[i], 0) / normalLength)
        : null,
    };
  });
  const start = samples[0];
  const end = samples.at(-1);
  const closureDistance = Math.hypot(...start.position.map((value, i) => value - end.position[i]));
  const closed = closureDistance < 1e-6;
  let holonomyAngle = null;
  if (closed) {
    const initialMetric = runtime.metric.at(start.coordinates).components;
    const initialNormSquaredForAngle = start.components.reduce((sum, value, i) =>
      sum + value * initialMetric[i].reduce((row, entry, j) => row + entry * start.components[j], 0), 0);
    const finalNormSquaredForAngle = start.components.reduce((sum, value, i) =>
      sum + value * initialMetric[i].reduce((row, entry, j) => row + entry * end.components[j], 0), 0);
    const dot = start.components.reduce((sum, value, i) =>
      sum + value * initialMetric[i].reduce((row, entry, j) => row + entry * end.components[j], 0), 0);
    const det = determinant(initialMetric);
    const oriented = start.components[0] * end.components[1] - start.components[1] * end.components[0];
    const denominator = Math.sqrt(Math.abs(initialNormSquaredForAngle * finalNormSquaredForAngle)) || 1;
    holonomyAngle = Math.atan2(oriented * Math.sqrt(Math.abs(det)) / denominator, dot / denominator);
  }
  const initialNormSquared = samples[0].normSquared;
  const maxAbsoluteNormDrift = Math.max(...samples.map((sample) => Math.abs(sample.normSquared - initialNormSquared)));
  const pathLength = sourceSamples.reduce((sum, sample, i) =>
    i === 0 ? 0 : sum + (sample.time - sourceSamples[i - 1].time)
      * (Math.hypot(...sample.ambientVelocity) + Math.hypot(...sourceSamples[i - 1].ambientVelocity)) / 2, 0);
  return {
    status: raw.status,
    transportStatus: raw.status,
    sourcePathStatus: state.parallel.path === 'geodesic' ? trajectory.status : 'completed',
    sourcePathMessage: state.parallel.path === 'geodesic' ? trajectory.message : '',
    transportCompleted: raw.status === 'completed',
    sourcePathCompleted: state.parallel.path !== 'geodesic' || trajectory.status === 'completed',
    completed: raw.status === 'completed' && (state.parallel.path !== 'geodesic' || trajectory.status === 'completed'),
    message: raw.message,
    chartIds: [runtime.definition.defaultChartId],
    transitions: [],
    samples,
    acceptedSamples: samples.length,
    initialVector: runtime.tangentVelocity(sourceSamples[0].coordinates, initialVector),
    initialPathTangent: sourceSamples[0].ambientVelocity,
    finalVector: samples.at(-1).vector,
    endpointPosition: samples.at(-1).position,
    pathLength,
    closureDistance,
    closed,
    holonomyAngle,
    holonomyDegrees: holonomyAngle === null ? null : holonomyAngle * 180 / Math.PI,
    signedArea: null,
    absoluteArea: null,
    solidAngle: null,
    areaOverRadiusSquared: null,
    holonomyDifferenceModuloTwoPi: null,
    initialNormSquared,
    finalNormSquared: samples.at(-1).normSquared,
    initialMetricNorm: Math.sign(initialNormSquared) * Math.sqrt(Math.abs(initialNormSquared)),
    finalMetricNorm: Math.sign(samples.at(-1).normSquared) * Math.sqrt(Math.abs(samples.at(-1).normSquared)),
    maxAbsoluteNormDrift,
    relativeNormDrift: Math.abs(initialNormSquared) > 0 ? maxAbsoluteNormDrift / Math.abs(initialNormSquared) : null,
    maxTangencyResidual: Math.max(...samples.map((sample) => sample.tangencyResidual ?? 0)),
    renderedPathSamples: sourceSamples,
    point: pointModel,
  };
}

function createGenericModel(state) {
  const runtime = createManifoldRuntime(state.manifoldId, state.geometry.parameters);
  const coordinates = state.point.coordinates;
  const components = state.vector.components;
  const pointModel = runtime.point(coordinates);
  const velocity = runtime.tangentVelocity(coordinates, components);
  const trajectory = solveGenericGeodesic({
    manifold: runtime,
    initialCoordinates: coordinates,
    initialVelocity: components,
    duration: state.geodesic.duration,
    stepSize: state.geodesic.stepSize,
    maxSteps: 4000,
  });
  const curvature = computeRiemannCurvature({
    christoffel: runtime.christoffel,
    metric: runtime.metric,
    coordinates,
  });
  pointModel.christoffel = runtime.christoffel.at(coordinates);
  pointModel.gaussianCurvature = curvature.gaussianCurvature;
  const drawnSamples = state.parallel.path === 'drawn'
    ? createDrawnCoordinateSamples(state, runtime)
    : null;
  const parallelTransport = genericParallelTransport(state, runtime, pointModel, trajectory, drawnSamples);
  const initialPhase = [...coordinates, ...components];
  return {
    manifold: runtime.definition,
    manifoldId: state.manifoldId,
    point: pointModel,
    velocity,
    speed: Math.hypot(...velocity),
    initialAcceleration: genericGeodesicPhaseDerivative(runtime.christoffel, initialPhase).slice(2),
    trajectory,
    curvature,
    parallelAngle: state.parallel.angle,
    parallelTransport,
  };
}

// Shared by scene and UI. Camera/layer/status changes do not rerun RK4.
export function createModelSelector() {
  let previous;
  let physicalPrevious;
  let physicalModel;
  let model;
  return (state) => {
    if (state.manifoldId !== 'sphere') {
      if (previous && previous.manifoldId === state.manifoldId
        && previous.geometry === state.geometry && previous.point === state.point
        && previous.vector === state.vector && previous.geodesic === state.geodesic
        && previous.parallel === state.parallel && previous.drawnPath === state.drawnPath) return model;
      previous = state;
      physicalPrevious = state;
      physicalModel = null;
      model = state.point ? createGenericModel(state) : null;
      return model;
    }
    if (previous && previous.geometry === state.geometry && previous.point === state.point
      && previous.vector === state.vector && previous.geodesic === state.geodesic
      && previous.parallel === state.parallel && previous.drawnPath === state.drawnPath) return model;
    const physicalChanged = !physicalPrevious
      || physicalPrevious.geometry !== state.geometry
      || physicalPrevious.point !== state.point
      || physicalPrevious.vector !== state.vector
      || physicalPrevious.geodesic !== state.geodesic;
    previous = state;
    if (!state.point) {
      physicalPrevious = state;
      physicalModel = null;
      model = null;
      return model;
    }
    if (physicalChanged) {
      const { radius } = state.geometry;
      const { theta, phi } = state.point;
      const { thetaDot, phiDot } = state.vector;
      const point = evaluateSpherePoint({ radius, theta, phi });
      const velocity = tangentVelocity(radius, theta, phi, thetaDot, phiDot);
      const trajectory = solveGeodesic({ radius, initial: [theta, phi, thetaDot, phiDot], ...state.geodesic, maxSteps: 4000 });
      physicalModel = {
        point,
        velocity,
        speed: Math.hypot(...velocity),
        initialAcceleration: geodesicDerivative([theta, phi, thetaDot, phiDot]).slice(2),
        trajectory,
      };
      physicalPrevious = state;
    }
    const { point, velocity, trajectory, speed } = physicalModel;
    const { radius } = state.geometry;
    let parallelTransport = null;
    const transportSamples = (() => {
      switch (state.parallel.path) {
        case 'latitude':
          return createLatitudeLoopSamples({ radius, theta: point.theta, phi: point.phi });
        case 'equator':
          return createEquatorLoopSamples({ radius, phi: point.phi });
        case 'octant':
          return createOctantTriangleSamples({ radius, reverse: false });
        case 'octant-reverse':
          return createOctantTriangleSamples({ radius, reverse: true });
        case 'drawn':
          return state.drawnPath.status === 'finished' && state.drawnPath.points.length >= 2
            ? createPiecewiseGeodesicSpherePath({
              radius,
              positions: state.drawnPath.points,
              subdivisions: 12,
              close: state.drawnPath.closed,
            })
            : null;
        default:
          return trajectory.samples;
      }
    })();
    const pathVelocity = transportSamples?.[0]?.velocity ?? [0, 0, 0];
    const pathSpeed = Math.hypot(...pathVelocity);
    if (transportSamples && pathSpeed > 1e-12 && transportSamples.length > 0) {
      const tangent = pathVelocity.map((value) => value / pathSpeed);
      const normal = transportSamples[0].position.map((value) => value / radius);
      const binormal = [
        normal[1] * tangent[2] - normal[2] * tangent[1],
        normal[2] * tangent[0] - normal[0] * tangent[2],
        normal[0] * tangent[1] - normal[1] * tangent[0],
      ];
      const initialEmbeddedVector = tangent.map((value, i) =>
        pathSpeed * (Math.cos(state.parallel.angle) * value + Math.sin(state.parallel.angle) * binormal[i]));
      parallelTransport = parallelTransportSpherePath({
        radius,
        samples: transportSamples,
        initialAmbientVector: initialEmbeddedVector,
        stepSize: 0.01,
        sourcePathStatus: state.parallel.path === 'geodesic' ? trajectory.status : 'completed',
        sourcePathMessage: state.parallel.path === 'geodesic' ? trajectory.message : '',
      });
    }
    model = {
      ...physicalModel,
      parallelAngle: state.parallel.angle,
      parallelTransport,
    };
    return model;
  };
}
