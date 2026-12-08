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
import {
  createPiecewiseLinearManifoldPath,
  metricPathLength,
  metricSpeedSquared,
} from '../math/genericPath.js';
import { evaluateGenericHolonomy } from '../math/genericHolonomy.js';

function inner(metric, left, right) {
  return left.reduce((sum, value, i) =>
    sum + value * metric[i].reduce((row, entry, j) => row + entry * right[j], 0), 0);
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
    const length = Math.sqrt(inner(metric, delta, delta));
    if (!(length > 0 && Number.isFinite(length))) throw new RangeError('Drawn path segment has invalid metric length.');
    const velocity = delta.map(value => value / length);
    for (let step = segment === 1 ? 0 : 1; step <= subdivisions; step += 1) {
      const fraction = step / subdivisions;
      const point = start.map((value, i) => value + fraction * delta[i]);
      samples.push({
        time: time + fraction * length,
        coordinates: point,
        velocity,
        position: runtime.embedding(point),
        ambientVelocity: runtime.tangentVelocity(point, velocity),
        speedSquared: metricSpeedSquared(runtime, point, velocity),
      });
    }
    time += length;
  }
  return samples;
}

function genericParallelTransport(state, runtime, pointModel, trajectory, drawnSamples) {
  const sourceSamples = state.parallel.path === 'drawn' ? drawnSamples : trajectory.samples;
  if (!sourceSamples || sourceSamples.length === 0) return null;
  const curve = createPiecewiseLinearManifoldPath({ samples: sourceSamples, runtime });
  const curveStart = curve.at(curve.start);
  const { components: g, kind } = runtime.metric.at(curveStart.coordinates);
  if (g.length !== 2 || kind !== 'riemannian') {
    throw new RangeError('Transport angles require a two-dimensional positive-definite metric.');
  }
  const pathSpeedSquared = metricSpeedSquared(runtime, curveStart.coordinates, curveStart.velocity);
  if (!Number.isFinite(pathSpeedSquared) || pathSpeedSquared < 0) {
    throw new RangeError('Invalid path tangent norm.');
  }
  const pathSpeed = Math.sqrt(pathSpeedSquared);
  if (pathSpeed === 0) return null;
  const tangent = curveStart.velocity.map(value => value / pathSpeed);
  // Rotating the metric dual gives a positively oriented, g-orthogonal vector.
  const [p0, p1] = g.map(row => row[0] * tangent[0] + row[1] * tangent[1]);
  const orthogonal = [-p1, p0];
  const length = Math.sqrt(inner(g, orthogonal, orthogonal));
  if (!(length > 0 && Number.isFinite(length))) throw new RangeError('Invalid orthogonal vector norm.');
  const initialVector = tangent.map((value, i) =>
    Math.cos(state.parallel.angle) * value + Math.sin(state.parallel.angle) * (orthogonal[i] / length));
  const raw = solveParallelTransport({
    christoffel: runtime.christoffel,
    curve,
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
  const captureCompleted = state.parallel.path !== 'drawn'
    || state.drawnPath.status === 'finished';
  const sourcePathStatus = state.parallel.path === 'geodesic'
    ? trajectory.status
    : captureCompleted ? 'completed' : 'partial-capture';
  const sourcePathMessage = state.parallel.path === 'geodesic'
    ? trajectory.message
    : captureCompleted ? '' : 'Path capture is not complete.';
  const holonomy = evaluateGenericHolonomy({
    path: curve,
    transportResult: raw,
    runtime,
    captureCompleted,
    sourcePathStatus,
    sourcePathMessage,
  });
  const initialNormSquared = samples[0].normSquared;
  const maxAbsoluteNormDrift = Math.max(...samples.map((sample) => Math.abs(sample.normSquared - initialNormSquared)));
  const pathLength = metricPathLength(curve, runtime);
  return {
    status: raw.status,
    transportStatus: raw.status,
    sourcePathStatus: holonomy.sourcePathStatus,
    sourcePathMessage: holonomy.sourcePathMessage,
    sourcePathCompleted: holonomy.sourcePathCompleted,
    sourcePathFullySampled: holonomy.sourcePathFullySampled,
    captureCompleted: holonomy.captureCompleted,
    pathClosed: holonomy.pathClosed,
    transportCompleted: holonomy.transportCompleted,
    transportCoversPath: holonomy.transportCoversPath,
    transportEndpointMatchesPath: holonomy.transportEndpointMatchesPath,
    finalSampleValid: holonomy.finalSampleValid,
    holonomyCompleted: holonomy.holonomyCompleted,
    holonomyStatus: holonomy.holonomyStatus,
    completed: holonomy.transportCompleted && holonomy.sourcePathCompleted,
    message: raw.message,
    chartIds: [runtime.definition.defaultChartId],
    transitions: [],
    samples,
    acceptedSamples: samples.length,
    initialVector: runtime.tangentVelocity(curveStart.coordinates, initialVector),
    initialPathTangent: runtime.tangentVelocity(curveStart.coordinates, curveStart.velocity),
    finalVector: samples.at(-1).vector,
    endpointPosition: samples.at(-1).position,
    pathLength,
    closureDistance: holonomy.closureDistance,
    closureTolerance: holonomy.closureTolerance,
    coordinateClosureResidual: holonomy.coordinateClosureResidual,
    closureResiduals: holonomy.closureResiduals,
    windingNumbers: holonomy.windingNumbers,
    closed: holonomy.pathClosed,
    holonomyAngle: holonomy.holonomyAngle,
    holonomyDegrees: holonomy.holonomyAngle === null ? null : holonomy.holonomyAngle * 180 / Math.PI,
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
    periodicCoordinates: runtime.definition.periodicCoordinates,
    periodicPeriods: runtime.definition.periodicPeriods,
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
