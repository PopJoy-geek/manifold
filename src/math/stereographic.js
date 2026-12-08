import { assertRadius, assertFinite } from './validation.js';

// Scale before squaring so large finite chart coordinates do not overflow D.
function factors(radius, u, v) {
  assertRadius(radius); assertFinite(u, 'u'); assertFinite(v, 'v');
  const scale = Math.max(radius, Math.abs(u), Math.abs(v));
  const a = radius / scale, b = u / scale, c = v / scale;
  const d = a * a + b * b + c * c;
  return { scale, a, b, c, d, lambda: 2 * a * a / d };
}

export function stereographicPosition(radius, u, v) {
  const { a,b,c,d }=factors(radius,u,v);
  return [radius*2*a*b/d, radius*2*a*c/d, radius*(b*b+c*c-a*a)/d];
}
export function stereographicBasis(radius,u,v) {
  const { a,b,c,d,lambda:l }=factors(radius,u,v);
  return [[l*(1-2*b*b/d),-2*l*b*c/d,2*l*a*b/d],[-2*l*b*c/d,l*(1-2*c*c/d),2*l*a*c/d]];
}
export function stereographicMetric(radius,u,v) {
  const { lambda }=factors(radius,u,v), factor=lambda*lambda;
  if (!factor || !Number.isFinite(1/factor)) throw new RangeError('Stereographic metric is outside floating-point range near the north pole.');
  return [[factor,0],[0,factor]];
}
export function stereographicInverseMetric(radius,u,v) {
  const factor=stereographicMetric(radius,u,v)[0][0];
  return [[1/factor,0],[0,1/factor]];
}
export function stereographicChristoffel(radius,u,v) {
  const { scale,b,c,d }=factors(radius,u,v);
  const du=-2*(b/d)/scale, dv=-2*(c/d)/scale;
  // g=lambda² I; Gamma^k_ij=delta^k_j d_i log(lambda)
  // +delta^k_i d_j log(lambda)-delta_ij d_k log(lambda).
  // In particular Gamma^v_vv=-2v/D (the specification's positive sign is a typo).
  return [[[du,dv],[dv,-du]],[[-dv,du],[du,dv]]];
}
export function stereographicCurvature(radius,u,v) {
  const { scale,a,d }=factors(radius,u,v);
  const factor=stereographicMetric(radius,u,v)[0][0];
  // K=-Delta(log lambda)/lambda². Sum the analytic second derivatives
  // before evaluation, avoiding cancellation of two large near-pole terms.
  const laplacian=-4*(a/d)**2/scale/scale;
  return assertFinite(-laplacian/factor,'stereographic curvature');
}
