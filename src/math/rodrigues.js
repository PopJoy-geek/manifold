import { assertFinite, assertFiniteArray } from './validation.js';

/**
 * Independent ambient-space validation for the sphere only. Production
 * parallel transport never calls this function.
 */
export function rodriguesRotate(vector, axis, angle) {
  assertFiniteArray(vector, 3, 'vector');
  assertFiniteArray(axis, 3, 'axis');
  assertFinite(angle, 'angle');
  const axisLength = Math.hypot(...axis);
  if (axisLength === 0) throw new RangeError('Rodrigues rotation axis must be nonzero.');
  const [kx, ky, kz] = axis.map((value) => value / axisLength);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const dot = vector[0] * kx + vector[1] * ky + vector[2] * kz;
  const cross = [ky * vector[2] - kz * vector[1], kz * vector[0] - kx * vector[2], kx * vector[1] - ky * vector[0]];
  return vector.map((value, i) =>
    value * cosine + cross[i] * sine + axis[i] / axisLength * dot * (1 - cosine));
}
