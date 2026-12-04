import { determinant } from './matrix.js';
import { assertFiniteArray } from './validation.js';

function christoffelDerivative(engine, coordinates, direction, relativeStep = 1e-6) {
  const h = relativeStep * Math.max(1, Math.abs(coordinates[direction]));
  const plus = [...coordinates];
  const minus = [...coordinates];
  plus[direction] += h;
  minus[direction] -= h;
  const a = engine.at(plus);
  const b = engine.at(minus);
  return a.map((upper, rho) =>
    upper.map((row, sigma) =>
      row.map((value, nu) => (value - b[rho][sigma][nu]) / (2 * h))));
}

/**
 * R^rho_{sigma mu nu} = d_mu Gamma^rho_{nu sigma}
 *   - d_nu Gamma^rho_{mu sigma}
 *   + Gamma^rho_{mu lambda} Gamma^lambda_{nu sigma}
 *   - Gamma^rho_{nu lambda} Gamma^lambda_{mu sigma}.
 */
export function computeRiemannCurvature({
  christoffel,
  metric,
  coordinates,
  relativeStep = 1e-6,
}) {
  const dimension = coordinates.length;
  assertFiniteArray(coordinates, dimension, 'curvature coordinates');
  const derivatives = coordinates.map((_, direction) =>
    christoffelDerivative(christoffel, coordinates, direction, relativeStep));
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
          riemann[rho][sigma][mu][nu] = value;
        }
      }
    }
  }
  const g = metric.at(coordinates).components;
  const lowered = Array.from({ length: dimension }, (_, rho) =>
    Array.from({ length: dimension }, (_, sigma) =>
      Array.from({ length: dimension }, (_, mu) =>
        Array.from({ length: dimension }, (_, nu) =>
          g[rho].reduce((sum, value, lambda) =>
            sum + value * riemann[lambda][sigma][mu][nu], 0)))));
  const gaussianCurvature = dimension === 2
    ? lowered[0][1][0][1] / determinant(g)
    : null;
  return { riemann, lowered, gaussianCurvature };
}
