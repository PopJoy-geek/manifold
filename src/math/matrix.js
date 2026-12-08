import { assertFinite } from './validation.js';

function dimensions(matrix, name) {
  if (!Array.isArray(matrix) || matrix.length === 0) throw new TypeError(`${name} must be a non-empty square matrix.`);
  const size = matrix.length;
  matrix.forEach((row, i) => {
    if (!Array.isArray(row) || row.length !== size) throw new TypeError(`${name} must be square.`);
    row.forEach((value, j) => assertFinite(value, `${name}[${i}][${j}]`));
  });
  return size;
}

export function assertSquareMatrix(matrix, expectedSize = null, name = 'matrix') {
  const size = dimensions(matrix, name);
  if (expectedSize !== null && size !== expectedSize) {
    throw new TypeError(`${name} must have dimensions ${expectedSize}x${expectedSize}.`);
  }
  return size;
}

export function identityMatrix(size) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError('Matrix size must be a positive integer.');
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => Number(i === j)));
}

export function transposeMatrix(matrix) {
  const size = assertSquareMatrix(matrix);
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => matrix[j][i]));
}

export function matrixMultiply(left, right) {
  const size = assertSquareMatrix(left, null, 'left matrix');
  assertSquareMatrix(right, size, 'right matrix');
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => {
      let value = 0;
      for (let k = 0; k < size; k += 1) value += left[i][k] * right[k][j];
      return assertFinite(value, `matrix product[${i}][${j}]`);
    }));
}

export function matrixVectorMultiply(matrix, vector) {
  const size = assertSquareMatrix(matrix);
  if (!Array.isArray(vector) || vector.length !== size) throw new TypeError(`Vector must have length ${size}.`);
  vector.forEach((value, i) => assertFinite(value, `vector[${i}]`));
  return matrix.map((row, i) => assertFinite(
    row.reduce((sum, value, j) => sum + value * vector[j], 0),
    `matrix-vector product[${i}]`,
  ));
}

export function determinant(matrix, tolerance = 1e-14) {
  const size = assertSquareMatrix(matrix);
  const scale = Math.max(...matrix.flat().map(Math.abs));
  if (scale === 0) return 0;
  const work = matrix.map((row) => row.map((value) => value / scale));
  const threshold = tolerance;
  let result = 1;
  let sign = 1;
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(work[row][column]) > Math.abs(work[pivot][column])) pivot = row;
    }
    if (Math.abs(work[pivot][column]) <= threshold) return 0;
    if (pivot !== column) {
      [work[pivot], work[column]] = [work[column], work[pivot]];
      sign *= -1;
    }
    const diagonal = work[column][column];
    result *= diagonal;
    for (let row = column + 1; row < size; row += 1) {
      const factor = work[row][column] / diagonal;
      for (let j = column + 1; j < size; j += 1) work[row][j] -= factor * work[column][j];
    }
  }
  return assertFinite(sign * result * scale ** size, 'determinant');
}

export function inverseMatrix(matrix, tolerance = 1e-12) {
  const size = assertSquareMatrix(matrix);
  const scale = Math.max(...matrix.flat().map(Math.abs));
  if (scale === 0) throw new RangeError('Matrix is singular or numerically non-invertible.');
  const work = matrix.map((row, i) => [
    ...row.map((value) => value / scale),
    ...Array.from({ length: size }, (_, j) => Number(i === j)),
  ]);
  const threshold = tolerance;
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(work[row][column]) > Math.abs(work[pivot][column])) pivot = row;
    }
    if (Math.abs(work[pivot][column]) <= threshold) {
      throw new RangeError('Matrix is singular or numerically non-invertible.');
    }
    if (pivot !== column) [work[pivot], work[column]] = [work[column], work[pivot]];
    const diagonal = work[column][column];
    for (let j = 0; j < 2 * size; j += 1) work[column][j] /= diagonal;
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = work[row][column];
      for (let j = 0; j < 2 * size; j += 1) work[row][j] -= factor * work[column][j];
    }
  }
  const result = work.map((row) => row.slice(size).map((value) => value / scale));
  result.forEach((row, i) => row.forEach((value, j) => assertFinite(value, `inverse[${i}][${j}]`)));
  return result;
}

// Cyclic Jacobi eigen-decomposition for real symmetric matrices. Eigenvalues
// are sufficient for inertia/signature and avoid assuming a coordinate order.
export function symmetricEigenvalues(matrix, { tolerance = 1e-12, maxSweeps = 100 } = {}) {
  const size = assertSquareMatrix(matrix);
  const scale = Math.max(...matrix.flat().map(Math.abs));
  if (scale === 0) return Array(size).fill(0);
  const work = matrix.map((row) => row.map((value) => value / scale));
  const threshold = tolerance;
  for (let sweep = 0; sweep < maxSweeps; sweep += 1) {
    let largest = 0;
    for (let i = 0; i < size; i += 1) {
      for (let j = i + 1; j < size; j += 1) largest = Math.max(largest, Math.abs(work[i][j]));
    }
    if (largest <= threshold) {
      return work.map((row, i) => assertFinite(row[i] * scale, `eigenvalue[${i}]`));
    }
    for (let p = 0; p < size - 1; p += 1) {
      for (let q = p + 1; q < size; q += 1) {
        if (Math.abs(work[p][q]) <= threshold) continue;
        const angle = 0.5 * Math.atan2(2 * work[p][q], work[q][q] - work[p][p]);
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const app = work[p][p];
        const aqq = work[q][q];
        const apq = work[p][q];
        work[p][p] = cosine * cosine * app - 2 * sine * cosine * apq + sine * sine * aqq;
        work[q][q] = sine * sine * app + 2 * sine * cosine * apq + cosine * cosine * aqq;
        work[p][q] = 0;
        work[q][p] = 0;
        for (let k = 0; k < size; k += 1) {
          if (k === p || k === q) continue;
          const akp = work[k][p];
          const akq = work[k][q];
          work[k][p] = cosine * akp - sine * akq;
          work[p][k] = work[k][p];
          work[k][q] = sine * akp + cosine * akq;
          work[q][k] = work[k][q];
        }
      }
    }
  }
  throw new RangeError('Symmetric eigenvalue iteration did not converge.');
}

export function classifyMetric(matrix, { tolerance = 1e-10 } = {}) {
  const size = assertSquareMatrix(matrix, null, 'metric');
  const matrixScale = Math.max(...matrix.flat().map(Math.abs));
  if (matrixScale === 0) throw new RangeError('Metric tensor is degenerate.');
  for (let i = 0; i < size; i += 1) {
    for (let j = i + 1; j < size; j += 1) {
      if (Math.abs(matrix[i][j] - matrix[j][i]) > tolerance * matrixScale * 10) {
        throw new TypeError('Metric tensor must be symmetric.');
      }
    }
  }
  const eigenvalues = symmetricEigenvalues(matrix, { tolerance }).slice().sort((a, b) => b - a);
  const eigenvalueScale = Math.max(...eigenvalues.map(Math.abs));
  if (eigenvalueScale === 0) throw new RangeError('Metric tensor is degenerate.');
  const threshold = tolerance * eigenvalueScale;
  if (eigenvalues.some((value) => Math.abs(value) <= threshold)) {
    throw new RangeError('Metric tensor is degenerate.');
  }
  const positive = eigenvalues.filter((value) => value > 0).length;
  const negative = eigenvalues.filter((value) => value < 0).length;
  let kind;
  if (positive === size) kind = 'riemannian';
  else if (negative === 1 && positive === size - 1) kind = 'lorentzian';
  else throw new RangeError('Metric signature must be Riemannian or Lorentzian (one negative direction).');
  const signature = [
    ...Array.from({ length: positive }, () => 1),
    ...Array.from({ length: negative }, () => -1),
  ];
  return { dimension: size, eigenvalues, signature, kind, determinant: determinant(matrix) };
}
