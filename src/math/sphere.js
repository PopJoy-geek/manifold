import { assertChart, assertFinite, assertFiniteArray, assertRadius, assertTheta } from './validation.js';

// z-up; theta is colatitude and phi is azimuth. Unlike the coordinate chart,
// this embedding is well-defined at the poles (needed for surface rendering).
export function spherePosition(radius, theta, phi) {
  assertRadius(radius);
  assertTheta(theta);
  assertFinite(phi, 'phi');
  const sinTheta = Math.sin(theta);
  return [radius * sinTheta * Math.cos(phi), radius * sinTheta * Math.sin(phi), radius * Math.cos(theta)];
}

// Coordinate basis (dX/dtheta, dX/dphi), NOT an orthonormal frame.
export function tangentBasis(radius, theta, phi) {
  assertRadius(radius);
  assertChart(theta);
  assertFinite(phi, 'phi');
  return [
    [radius * Math.cos(theta) * Math.cos(phi), radius * Math.cos(theta) * Math.sin(phi), -radius * Math.sin(theta)],
    [-radius * Math.sin(theta) * Math.sin(phi), radius * Math.sin(theta) * Math.cos(phi), 0],
  ];
}

export function tangentVelocity(radius, theta, phi, thetaDot, phiDot) {
  assertFinite(thetaDot, 'thetaDot');
  assertFinite(phiDot, 'phiDot');
  const basis = tangentBasis(radius, theta, phi);
  return basis[0].map((component, i) => assertFinite(component * thetaDot + basis[1][i] * phiDot, 'velocity component'));
}

// Normalize for display only. RK4 keeps phi unwrapped to avoid a discontinuity
// at 2*pi. Negative azimuths and multiple turns describe the same embedding.
export function wrapPhi(phi) {
  assertFinite(phi, 'phi');
  const period = 2 * Math.PI;
  return ((phi % period) + period) % period;
}

// Inverse embedding away from coordinate poles; atan2 is stable near them.
export function sphericalCoordinates(position) {
  assertFiniteArray(position, 3, 'position');
  const [x, y, z] = position;
  const radius = assertRadius(Math.hypot(x, y, z));
  const theta = Math.atan2(Math.hypot(x, y), z);
  assertChart(theta);
  return { radius, theta, phi: wrapPhi(Math.atan2(y, x)) };
}

// v^i = g^{ij}<d_j X, V>. Any radial component of V is discarded.
export function tangentComponents(radius, theta, phi, velocity) {
  assertFiniteArray(velocity, 3, 'velocity');
  return tangentBasis(radius, theta, phi).map((axis) => {
    const lengthSquared = axis.reduce((sum, value) => sum + value * value, 0);
    const projection = axis.reduce((sum, value, i) => sum + value * velocity[i], 0);
    return assertFinite(projection / lengthSquared, 'tangent component');
  });
}
