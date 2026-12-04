import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertSquareMatrix,
  classifyMetric,
  determinant,
  identityMatrix,
  inverseMatrix,
  matrixMultiply,
  symmetricEigenvalues,
} from '../src/math/matrix.js';
import { createMetricKernel } from '../src/math/metricKernel.js';
import { createChristoffelEngine } from '../src/math/christoffelEngine.js';

const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be near ${expected}`);

test('dimension-independent matrix utilities invert and classify Euclidean metrics', () => {
  for (let dimension = 1; dimension <= 5; dimension += 1) {
    const identity = identityMatrix(dimension);
    assert.equal(assertSquareMatrix(identity), dimension);
    assert.equal(determinant(identity), 1);
    assert.deepEqual(inverseMatrix(identity), identity);
    assert.deepEqual(matrixMultiply(identity, identity), identity);
    const classification = classifyMetric(identity);
    assert.equal(classification.kind, 'riemannian');
    assert.deepEqual(classification.signature, Array(dimension).fill(1));
  }
  const matrix = [[2, 1], [1, 3]];
  const inverse = inverseMatrix(matrix);
  matrixMultiply(matrix, inverse).flat().forEach((value, i) => near(value, Number(i % 3 === 0)));
  assert.equal(determinant([[1, 2], [2, 4]]), 0);
  assert.throws(() => inverseMatrix([[1, 2], [2, 4]]), /singular/);
  assert.throws(() => assertSquareMatrix([[1, 0], [0, 1], [0, 0]]), /square/);
});

test('four-dimensional Minkowski metric is accepted as Lorentzian and has zero Christoffel symbols', () => {
  const minkowski = [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const kernel = createMetricKernel(minkowski);
  const metric = kernel.at([0.2, -1.1, 3.4, 7.2]);
  assert.equal(metric.dimension, 4);
  assert.equal(metric.kind, 'lorentzian');
  assert.deepEqual(metric.signature, [1, 1, 1, -1]);
  assert.deepEqual(metric.eigenvalues.slice().sort().map(Math.sign), [-1, 1, 1, 1]);
  const engine = createChristoffelEngine(minkowski);
  engine.at([0.2, -1.1, 3.4, 7.2]).flat(2).forEach((value) => near(value, 0, 1e-12));
});

test('Christoffel engine supports non-diagonal and coordinate-dependent metrics in any dimension', () => {
  const twoDimensionalLorentzian = (coordinates) => {
    const [x, y] = coordinates;
    return [[-(1 + y * y), x * y], [x * y, 1 + x * x]];
  };
  const engine = createChristoffelEngine(twoDimensionalLorentzian, { relativeStep: 1e-6, absoluteStep: 1e-7 });
  const gamma = engine.at([0.3, -0.2]);
  assert.equal(gamma.length, 2);
  gamma.forEach((upper, k) => upper.forEach((row, i) => row.forEach((value, j) => {
    assert.ok(Number.isFinite(value));
    near(gamma[k][i][j], gamma[k][j][i], 2e-7);
  })));
  const diagonalMetric = (coordinates) => {
    const [x] = coordinates;
    return [[-1, 0], [0, 1 + x * x]];
  };
  const diagonalGamma = createChristoffelEngine(diagonalMetric, { relativeStep: 1e-7, absoluteStep: 1e-8 }).at([0.4, 0]);
  near(diagonalGamma[0][0][0], 0);
  near(diagonalGamma[1][0][0], 0);
  near(diagonalGamma[1][0][1], 0.4 / 1.16, 1e-6);
  near(diagonalGamma[0][1][1], 0.4, 1e-6);
  const scalar = createChristoffelEngine([[4]]).at([2]);
  assert.deepEqual(scalar, [[[0]]]);
});

test('metric boundary rejects symmetric degenerate and non-Riemannian/non-Lorentzian signatures', () => {
  assert.throws(() => createMetricKernel([[1, 0.2], [0, 1]]).at([0, 0]), /symmetric/);
  assert.throws(() => createMetricKernel([[1, 0], [0, 0]]).at([0, 0]), /degenerate/);
  assert.throws(() => createMetricKernel([[-1, 0], [0, -1]]).at([0, 0]), /Riemannian or Lorentzian/);
  assert.throws(() => createMetricKernel([[-1, 0, 0], [0, -1, 0], [0, 0, 1]]).at([0, 0, 0]), /Riemannian or Lorentzian/);
  assert.throws(() => createMetricKernel((coordinates) => identityMatrix(coordinates.length + 1)).at([0, 0]), /dimension/);
});

test('symmetric eigen-decomposition remains accurate for mixed-sign metrics', () => {
  const eigenvalues = symmetricEigenvalues([[-2, 0.5, 0], [0.5, 1, 0.25], [0, 0.25, 3]]);
  assert.equal(eigenvalues.length, 3);
  assert.ok(eigenvalues.some((value) => value < 0));
  assert.ok(eigenvalues.filter((value) => value > 0).length === 2);
});
