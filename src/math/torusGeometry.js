import { assertFinite } from './validation.js';

const TAU = 2 * Math.PI;

function assertRingParameters(R, r) {
  assertFinite(R, 'major radius R');
  assertFinite(r, 'minor radius r');
  if (!(R > r) || r <= 0) throw new RangeError('Torus geometry requires R > r > 0.');
}

/**
 * Closed torus vertex grid with analytic embedding positions and outward
 * surface normals. Boundary vertices duplicate the periodic edge so every
 * triangle has consistent orientation and no seam gap appears.
 */
export function createTorusGridGeometry({
  R,
  r,
  nu = 96,
  nv = 48,
} = {}) {
  assertRingParameters(R, r);
  if (!Number.isInteger(nu) || !Number.isInteger(nv) || nu < 3 || nv < 3) {
    throw new RangeError('Torus grid resolution must be an integer of at least 3.');
  }
  const positions = [];
  const normals = [];
  const indices = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const u = TAU * i / nu;
      const v = TAU * j / nv;
      const a = R + r * Math.cos(v);
      positions.push(a * Math.cos(u), a * Math.sin(u), r * Math.sin(v));
      normals.push(Math.cos(u) * Math.cos(v), Math.sin(u) * Math.cos(v), Math.sin(v));
    }
  }
  const indexAt = (i, j) => j * (nu + 1) + i;
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = indexAt(i, j);
      const b = indexAt(i + 1, j);
      const c = indexAt(i, j + 1);
      const d = indexAt(i + 1, j + 1);
      indices.push(a, b, c, b, d, c);
    }
  }
  return { positions, normals, indices, R, r, nu, nv };
}
