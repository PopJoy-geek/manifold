import { assertFiniteArray, assertRadius } from './validation.js';

const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function normalized(position) {
  assertFiniteArray(position, 3, 'position');
  const length = Math.hypot(...position);
  if (length === 0) throw new RangeError('Spherical polygon vertices must be nonzero.');
  return position.map((value) => value / length);
}

/**
 * Signed solid angle of the geodesic triangle (a,b,c). The atan2 form is
 * stable for small triangles and keeps the orientation sign.
 */
export function sphericalTriangleSolidAngle(a, b, c) {
  const ua = normalized(a);
  const ub = normalized(b);
  const uc = normalized(c);
  const denominator = 1 + dot(ua, ub) + dot(ub, uc) + dot(uc, ua);
  const determinant = dot(ua, cross(ub, uc));
  return 2 * Math.atan2(determinant, denominator);
}

/**
 * Signed area of an ordered, closed spherical polygon. A fan triangulation
 * from the first vertex uses geodesic chords and therefore returns area on
 * the sphere, not Euclidean area in a chart.
 */
export function signedSphericalPolygonArea({ positions, radius = 1, closureTolerance = null }) {
  assertRadius(radius);
  if (!Array.isArray(positions) || positions.length < 3) {
    throw new TypeError('A spherical polygon needs at least three positions.');
  }
  const points = positions.map((position) => [...position]);
  points.forEach((position) => assertFiniteArray(position, 3, 'polygon position'));
  const tolerance = closureTolerance ?? 1e-8 * Math.max(1, radius);
  if (Math.hypot(...points[0].map((value, i) => value - points.at(-1)[i])) > tolerance) {
    throw new RangeError('Spherical polygon must be closed.');
  }
  const units = points.slice(0, -1).map(normalized);
  const areaNormal = units.reduce((sum, point, index) => {
    const next = units[(index + 1) % units.length];
    const edgeCross = cross(point, next);
    return sum.map((value, i) => value + edgeCross[i]);
  }, [0, 0, 0]);
  const normalLength = Math.hypot(...areaNormal);
  if (normalLength <= 1e-14) {
    throw new RangeError('Spherical polygon area is ambiguous because its oriented area normal vanishes.');
  }
  const centroid = units.reduce((sum, point) =>
    sum.map((value, i) => value + point[i]), [0, 0, 0]);
  const centroidLength = Math.hypot(...centroid);
  const reference = centroidLength > 1e-12
    ? centroid.map((value) => value / centroidLength)
    : areaNormal.map((value) => value / normalLength);
  const solidAngle = units.reduce((sum, point, index) => {
    const next = units[(index + 1) % units.length];
    return sum + sphericalTriangleSolidAngle(reference, point, next);
  }, 0);
  return {
    solidAngle,
    signedArea: solidAngle * radius * radius,
    absoluteArea: Math.abs(solidAngle) * radius * radius,
    areaOverRadiusSquared: solidAngle,
  };
}

export function wrapSignedAngle(angle) {
  if (!Number.isFinite(angle)) throw new RangeError('angle must be finite.');
  const period = 2 * Math.PI;
  return ((angle + Math.PI) % period + period) % period - Math.PI;
}

export function angleDifferenceModuloTwoPi(actual, expected) {
  return wrapSignedAngle(actual - expected);
}
