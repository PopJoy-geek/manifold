import { determinant } from './matrix.js';
import { assertFinite, assertFiniteArray } from './validation.js';

function canonicalCurvatureCoordinates(coordinates, periodicCoordinates, periodicPeriods) {
  return coordinates.map((value, direction) => {
    if (!periodicCoordinates?.[direction]) return value;
    const period = periodicPeriods?.[direction] ?? 2 * Math.PI;
    if (!Number.isFinite(period) || period <= 0) {
      throw new RangeError('Periodic curvature coordinates require a finite positive period.');
    }
    return ((value % period) + period) % period;
  });
}

function differentiationStep(coordinates, direction, relativeStep, periodicCoordinates, periodicPeriods) {
  if (!periodicCoordinates?.[direction]) {
    return relativeStep * Math.max(1, Math.abs(coordinates[direction]));
  }
  const period = periodicPeriods?.[direction] ?? 2 * Math.PI;
  const localScale = Math.max(1, Math.abs(coordinates[direction]));
  const h = relativeStep * localScale;
  if (!Number.isFinite(h) || h <= 0 || h >= period / 2) {
    throw new RangeError('Periodic curvature differentiation step is outside the local chart scale.');
  }
  return h;
}

function christoffelDerivative(engine, coordinates, direction, {
  relativeStep = 1e-6,
  periodicCoordinates = null,
  periodicPeriods = null,
} = {}) {
  const h = differentiationStep(
    coordinates,
    direction,
    relativeStep,
    periodicCoordinates,
    periodicPeriods,
  );
  const plus = [...coordinates];
  const minus = [...coordinates];
  plus[direction] += h;
  minus[direction] -= h;
  const span = plus[direction] - minus[direction];
  if (!Number.isFinite(span) || plus[direction] === coordinates[direction] || minus[direction] === coordinates[direction]) {
    throw new RangeError('Curvature differentiation step is not representable at these coordinates.');
  }
  const a = engine.at(plus);
  const b = engine.at(minus);
  return a.map((upper, rho) =>
    upper.map((row, sigma) =>
      row.map((value, nu) => (value - b[rho][sigma][nu]) / span)));
}

/**
 * R^rho_{sigma mu nu} = d_mu Gamma^rho_{nu sigma}
 *   - d_nu Gamma^rho_{mu sigma}
 *   + Gamma^rho_{mu lambda} Gamma^lambda_{nu sigma}
 *   - Gamma^rho_{nu lambda} Gamma^lambda_{mu sigma}.
 */
function evaluateCurvature(christoffel, g, coordinates, options) {
  const dimension = coordinates.length;
  const derivatives = coordinates.map((_, direction) =>
    christoffelDerivative(christoffel, coordinates, direction, options));
  const gamma = christoffel.at(coordinates);
  const riemann = Array.from({ length: dimension }, () =>
    Array.from({ length: dimension }, () =>
      Array.from({ length: dimension }, () =>
        Array.from({ length: dimension }, () => 0))));
  for (let rho = 0; rho < dimension; rho += 1) {
    for (let sigma = 0; sigma < dimension; sigma += 1) {
      for (let mu = 0; mu < dimension; mu += 1) {
        for (let nu = 0; nu < dimension; nu += 1) {
          let value = derivatives[mu][rho][sigma][nu] - derivatives[nu][rho][sigma][mu];
          for (let lambda = 0; lambda < dimension; lambda += 1) {
            value += gamma[rho][mu][lambda] * gamma[lambda][nu][sigma]
              - gamma[rho][nu][lambda] * gamma[lambda][mu][sigma];
          }
          riemann[rho][sigma][mu][nu] = assertFinite(value, 'Riemann component');
        }
      }
    }
  }
  const lowered = Array.from({ length: dimension }, (_, rho) =>
    Array.from({ length: dimension }, (_, sigma) =>
      Array.from({ length: dimension }, (_, mu) =>
        Array.from({ length: dimension }, (_, nu) =>
          assertFinite(g[rho].reduce((sum, value, lambda) =>
            sum + value * riemann[lambda][sigma][mu][nu], 0), 'lowered Riemann component')))));
  const gaussianCurvature = dimension === 2
    ? assertFinite(lowered[0][1][0][1] / determinant(g), 'Gaussian curvature')
    : null;
  return { riemann, lowered, gaussianCurvature, dGamma: derivatives };
}

export function computeRiemannCurvature({
  christoffel,
  metric,
  coordinates,
  relativeStep = 1e-6,
  periodicCoordinates = null,
  periodicPeriods = null,
}) {
  assertFiniteArray(coordinates, coordinates.length, 'curvature coordinates');
  if (!Number.isFinite(relativeStep) || relativeStep <= 0) {
    throw new RangeError('Curvature relativeStep must be positive and finite.');
  }
  const localCoordinates = canonicalCurvatureCoordinates(
    coordinates,
    periodicCoordinates,
    periodicPeriods,
  );
  const g = metric.at(localCoordinates).components;
  const options = { relativeStep, periodicCoordinates, periodicPeriods };
  const result = evaluateCurvature(christoffel, g, localCoordinates, options);
  const half = evaluateCurvature(christoffel, g, localCoordinates, { ...options, relativeStep: relativeStep / 2 });
  // Compare the *lowered* tensors. K alone cannot detect errors in other components.
  const tensor = result.lowered;
  let scale = 0;
  let stepDifference = 0;
  let symmetryResidual = 0;
  for (const [i, block] of tensor.entries()) {
    for (const [j, matrix] of block.entries()) {
      for (const [k, row] of matrix.entries()) {
        for (const [l, value] of row.entries()) {
          const refined = half.lowered[i][j][k][l];
          scale = Math.max(scale, Math.abs(value), Math.abs(refined));
          stepDifference = Math.max(stepDifference, Math.abs(value - refined));
          symmetryResidual = Math.max(symmetryResidual,
            Math.abs(value + tensor[j][i][k][l]), Math.abs(value + tensor[i][j][l][k]),
            Math.abs(value - tensor[k][l][i][j]));
        }
      }
    }
  }
  // A relative consistency check, not an a priori error bound.
  const tolerance = 1e-5 * scale;
  const warnings = [];
  if (stepDifference > tolerance) warnings.push('Limited curvature precision: tensor changes when the step is halved.');
  if (symmetryResidual > tolerance) warnings.push('Limited curvature precision: Riemann tensor symmetries disagree.');
  return { ...result, warnings, symmetryResidual, stepDifference };
}
