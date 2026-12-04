// A coordinate-chart exclusion zone, not a physical hole in the sphere.
export const POLE_MARGIN = 1e-6;

export function assertFinite(value, name) {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be a finite number.`);
  return value;
}

export function assertRadius(radius) {
  assertFinite(radius, 'radius');
  const squared = radius * radius;
  if (radius <= 0 || !Number.isFinite(squared) || squared === 0 || !Number.isFinite(1 / squared)) {
    throw new RangeError('radius must be positive with a representable squared radius and inverse.');
  }
  return radius;
}

export function assertTheta(theta) {
  assertFinite(theta, 'theta');
  if (theta < 0 || theta > Math.PI) throw new RangeError('theta must be in [0, pi].');
}

export class ChartBoundaryError extends RangeError {
  constructor() {
    super('Spherical coordinates are too close to a pole; use another chart to continue.');
    this.name = 'ChartBoundaryError';
  }
}

export function assertChart(theta) {
  assertFinite(theta, 'theta');
  if (theta <= POLE_MARGIN || theta >= Math.PI - POLE_MARGIN) throw new ChartBoundaryError();
}

export function assertFiniteArray(values, length, name) {
  if (!Array.isArray(values) || values.length !== length) throw new TypeError(`${name} must be an array of length ${length}.`);
  values.forEach((value, i) => assertFinite(value, `${name}[${i}]`));
}
