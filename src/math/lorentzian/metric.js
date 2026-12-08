import { inverseMatrix, matrixMultiply, symmetricEigenvalues, classifyMetric, determinant, identityMatrix } from '../matrix.js';
import { atomic, checkArray, fault, finite, four, largest, positive, requireValue, sum4 } from './results.js';

export const gram = (g, v, w) => finite(sum4(i => v[i] * sum4(j => g[i][j] * w[j])), 'metric contraction');
export const infinityNorm = a => Math.max(...a.map(row => row.reduce((total, x) => total + Math.abs(x), 0)));
export const matrixDifference = (a, b) => four(i => four(j => a[i][j] - b[i][j]));

export function validateLorentzMetric(input, options = {}) {
  return atomic('metric', () => {
    const { dimension = 4, tolerance = 1e-12, analyticInverse } = options;
    requireValue(dimension === 4, 'metric', 'Expected four dimensions.');
    positive(tolerance, 'metric.tolerance');
    const g = checkArray(input, 4, 'metric', 2).map(row => [...row]);
    const scale = largest(g.flat());
    if (!scale) fault('degenerate', 'metric', 'Zero metric.');
    const scaled = g.map(row => row.map(x => x / scale));
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) {
      if (Math.abs(scaled[i][j] - scaled[j][i]) > tolerance) fault('asymmetric', 'metric', 'Metric must be symmetric.', { i, j });
    }
    let classification;
    try {
      classification = classifyMetric(scaled, { tolerance });
    } catch (error) {
      // The shared classifier rejects both unresolved eigenvalues and unsupported
      // inertias. Distinguish them before publishing a Lorentzian error code.
      const eigenvalues = symmetricEigenvalues(scaled, { tolerance: Math.min(1e-14, tolerance) });
      if (eigenvalues.includes(0)) fault('degenerate', 'metric', 'Singular metric.');
      if (eigenvalues.some(x => Math.abs(x) <= tolerance * largest(eigenvalues))) {
        fault('ill-conditioned', 'metric', 'Inertia is unresolved at this tolerance.', { eigenvalues, scale });
      }
      const negative = eigenvalues.filter(x => x < 0).length;
      if (negative !== 1) fault('wrong-inertia', 'metric', 'Expected one negative eigenvalue.', { negative });
      throw error;
    }
    if (classification.kind !== 'lorentzian') fault('wrong-inertia', 'metric', 'Expected one negative eigenvalue.');
    const inertia = { negative: 1, positive: 3, zero: 0 };
    const scaledDet = determinant(scaled, 0);
    const logAbsDet = Math.log(Math.abs(scaledDet)) + 4 * Math.log(scale);
    // Rescale in log space only if the intermediate fourth power is unrepresentable.
    const direct = scaledDet * scale ** 4;
    const det = Number.isFinite(direct) && direct !== 0 ? direct : -Math.exp(logAbsDet);
    if (!Number.isFinite(det) || det === 0) fault('out-of-range', 'metric.determinant', 'Determinant exceeds numeric range.', { logAbsDet, sign: -1 });
    const inverse = analyticInverse === undefined ? inverseMatrix(g, tolerance)
      : checkArray(analyticInverse, 4, 'inverse', 2).map(row => [...row]);
    const inverseResidual = infinityNorm(matrixDifference(matrixMultiply(g, inverse), identityMatrix(4)));
    const conditionEstimate = finite(infinityNorm(g) * infinityNorm(inverse), 'metric.condition');
    if (inverseResidual > Math.min(1e-5, Math.max(tolerance, 32 * Number.EPSILON * conditionEstimate))) {
      fault('invalid-inverse', 'metric.inverse', 'Inverse identity residual exceeds tolerance.', { inverseResidual });
    }
    return { g, inverse, determinant: det, inertia, signature: [-1, 1, 1, 1], conditionEstimate, inverseResidual };
  });
}
