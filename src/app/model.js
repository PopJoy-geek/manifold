import { evaluateSpherePoint } from '../math/model.js';
import { tangentVelocity } from '../math/sphere.js';
import { solveGeodesic, geodesicDerivative } from '../math/geodesic.js';

// Shared by scene and UI. Camera/layer/status changes do not rerun RK4.
export function createModelSelector() {
  let previous;
  let model;
  return (state) => {
    if (previous && previous.geometry === state.geometry && previous.point === state.point && previous.vector === state.vector && previous.geodesic === state.geodesic) return model;
    previous = state;
    if (!state.point) { model = null; return model; }
    const { radius } = state.geometry;
    const { theta, phi } = state.point;
    const { thetaDot, phiDot } = state.vector;
    const point = evaluateSpherePoint({ radius, theta, phi });
    const velocity = tangentVelocity(radius, theta, phi, thetaDot, phiDot);
    model = {
      point, velocity, speed: Math.hypot(...velocity),
      initialAcceleration: geodesicDerivative([theta, phi, thetaDot, phiDot]).slice(2),
      trajectory: solveGeodesic({ radius, initial: [theta, phi, thetaDot, phiDot], ...state.geodesic, maxSteps: 4000 }),
    };
    return model;
  };
}
