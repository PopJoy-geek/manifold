import { assertFinite, assertFiniteArray } from './validation.js';

function quadraticRoots(A, B, C) {
  const scale = Math.max(Math.abs(A), Math.abs(B), Math.abs(C));
  if (scale === 0) return [];
  const a = A / scale;
  const b = B / scale;
  const c = C / scale;
  const linearTolerance = 1e-12 * Math.max(Math.abs(a), Math.abs(c), 1);
  if (Math.abs(a) <= linearTolerance) {
    if (Math.abs(b) <= linearTolerance) return [];
    return [-c / b];
  }
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return [];
  if (discriminant <= 1e-12 * Math.max(b * b, Math.abs(4 * a * c), 1)) {
    return [-b / (2 * a)];
  }
  const root = Math.sqrt(discriminant);
  const q = -(b + Math.sign(b) * root) / 2;
  if (Math.abs(q) <= 1e-14) return [];
  const first = q / a;
  const second = c / q;
  return [Math.min(first, second), Math.max(first, second)];
}

/**
 * Intersect the implicit Saddle graph
 *
 *   F(x,y,z) = 2a z - x^2 + y^2 = 0
 *
 * with the ray O + t D. Returns every finite nonnegative parameter in
 * increasing order. Degenerate and non-finite inputs return no roots.
 */
export function saddleRayParameters(origin, direction, a) {
  assertFiniteArray(origin, 3, 'ray origin');
  assertFiniteArray(direction, 3, 'ray direction');
  assertFinite(a, 'saddle parameter a');
  if (a <= 0) throw new RangeError('saddle parameter a must be positive.');
  const [ox, oy, oz] = origin;
  const [dx, dy, dz] = direction;
  const A = dy * dy - dx * dx;
  const B = 2 * a * dz - 2 * ox * dx + 2 * oy * dy;
  const C = 2 * a * oz - ox * ox + oy * oy;
  return quadraticRoots(A, B, C).filter((t) => t > 0 && Number.isFinite(t));
}

export function nearestSaddleRayIntersection(origin, direction, a) {
  const times = saddleRayParameters(origin, direction, a);
  const time = times.length ? times[0] : null;
  if (time === null) return null;
  const position = origin.map((value, index) => value + time * direction[index]);
  return { time, position };
}

/**
 * Regular saddle vertex grid with analytic embedding positions and surface
 * normals. The coordinate window is purely a tessellation window.
 */
export function createSaddleGridGeometry({
  a,
  u0 = -4,
  u1 = 4,
  v0 = -4,
  v1 = 4,
  nu = 64,
  nv = 64,
} = {}) {
  assertFinite(a, 'saddle parameter a');
  if (a <= 0) throw new RangeError('saddle parameter a must be positive.');
  for (const [name, value] of [['u0', u0], ['u1', u1], ['v0', v0], ['v1', v1], ['nu', nu], ['nv', nv]]) {
    assertFinite(value, name);
  }
  if (!Number.isInteger(nu) || !Number.isInteger(nv) || nu < 2 || nv < 2) {
    throw new RangeError('saddle grid resolution must be an integer of at least 2.');
  }
  if (!(u1 > u0) || !(v1 > v0)) throw new RangeError('saddle grid bounds must increase.');
  const positions = [];
  const normals = [];
  const indices = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const u = u0 + (u1 - u0) * i / nu;
      const v = v0 + (v1 - v0) * j / nv;
      positions.push(u, v, (u * u - v * v) / (2 * a));
      const unnormalized = [-u / a, v / a, 1];
      const length = Math.hypot(...unnormalized);
      normals.push(unnormalized[0] / length, unnormalized[1] / length, unnormalized[2] / length);
    }
  }
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const aIndex = j * (nu + 1) + i;
      const bIndex = aIndex + 1;
      const cIndex = aIndex + nu + 1;
      const dIndex = cIndex + 1;
      indices.push(aIndex, bIndex, cIndex, bIndex, dIndex, cIndex);
    }
  }
  return { positions, normals, indices, u0, u1, v0, v1, nu, nv };
}
