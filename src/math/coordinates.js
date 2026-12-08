import { assertRadius, assertTheta, assertFinite, assertChart } from './validation.js';
import { wrapPhi } from './sphere.js';

// North-pole projection onto z=0. u,v have length units, not angular units.
export function sphericalToStereographic(radius, theta, phi) {
  assertRadius(radius); assertTheta(theta); assertFinite(phi, 'phi');
  if (theta === 0) throw new RangeError('The north pole has no finite stereographic coordinates.');
  const rho = theta === Math.PI ? 0 : assertFinite(radius / Math.tan(theta / 2), 'stereographic radius');
  return [rho * Math.cos(phi), rho * Math.sin(phi)];
}

export function stereographicToSpherical(radius, u, v) {
  assertRadius(radius); assertFinite(u, 'u'); assertFinite(v, 'v');
  const scale = Math.max(radius, Math.abs(u), Math.abs(v));
  const theta = 2 * Math.atan2(radius / scale, Math.hypot(u / scale, v / scale));
  return { theta, phi: u === 0 && v === 0 ? 0 : wrapPhi(Math.atan2(v, u)), azimuthDefined: u !== 0 || v !== 0 };
}

// J^a_i = d(u,v)/d(theta,phi). Vector components use J, not J inverse.
export function forwardJacobian(radius, theta, phi) {
  assertChart(theta);
  const [u, v] = sphericalToStereographic(radius, theta, phi);
  const derivative = -radius / (2 * Math.sin(theta / 2) ** 2);
  return [[derivative * Math.cos(phi), -v], [derivative * Math.sin(phi), u]];
}

// B^i_a = d(theta,phi)/d(u,v). g' = B^T g B on the chart overlap.
export function inverseJacobian(radius, u, v) {
  const { theta, phi } = stereographicToSpherical(radius, u, v);
  assertChart(theta); // South pole is regular in u,v but not in theta,phi.
  const rho = Math.hypot(u, v);
  const derivative = -Math.sin(theta) / rho;
  return [[derivative * Math.cos(phi), derivative * Math.sin(phi)], [-Math.sin(phi) / rho, Math.cos(phi) / rho]];
}
