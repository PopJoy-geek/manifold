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

// Shared by scene and UI. Camera/layer/status changes do not rerun RK4.
export function createModelSelector() {
  let previous;
  let physicalPrevious;
  let physicalModel;
  let model;
  return (state) => {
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
