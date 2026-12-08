import { assertFinite, assertFiniteArray } from './validation.js';

// Coordinate inner product u^i g_ij v^j; components need not be unit vectors.
export function innerProduct(metric, u, v) {
  assertFiniteArray(u, 2, 'u');
  assertFiniteArray(v, 2, 'v');
  if (!Array.isArray(metric) || metric.length !== 2) throw new TypeError('metric must be a 2x2 matrix.');
  metric.forEach((row) => assertFiniteArray(row, 2, 'metric row'));
  return assertFinite(u.reduce((sum, component, i) => sum + component * metric[i].reduce((total, value, j) => total + value * v[j], 0), 0), 'inner product');
}

export function contractConnection(gamma, velocity) {
  assertFiniteArray(velocity, 2, 'velocity');
  if (!Array.isArray(gamma) || gamma.length !== 2) throw new TypeError('gamma must have shape [2][2][2].');
  return gamma.map((matrix) => innerProduct(matrix, velocity, velocity));
}

function assertMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length !== 2) throw new TypeError('Expected a 2x2 matrix.');
  matrix.forEach(row => assertFiniteArray(row, 2, 'matrix row'));
}

export function transformVector(jacobian, vector) {
  assertMatrix(jacobian); assertFiniteArray(vector, 2, 'vector');
  return jacobian.map(row => assertFinite(row[0] * vector[0] + row[1] * vector[1], 'transformed vector'));
}

export function transformMetric(metric, inverseJacobian) {
  assertMatrix(metric); assertMatrix(inverseJacobian);
  const columns = [0, 1].map(i => inverseJacobian.map(row => row[i]));
  return columns.map(a => columns.map(b => innerProduct(metric, a, b)));
}
