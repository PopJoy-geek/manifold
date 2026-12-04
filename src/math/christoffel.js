import { assertChart } from './validation.js';

// Gamma[k][i][j], with theta=0 and phi=1. For g=R² diag(1,sin²θ),
// Gamma^k_ij = (1/2) g^kl (d_i g_lj + d_j g_li - d_l g_ij).
// Constant R cancels; only the three entries below are nonzero.
export function christoffelSymbols(theta) {
  assertChart(theta);
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  return [
    [[0, 0], [0, -sin * cos]],
    [[0, cos / sin], [cos / sin, 0]],
  ];
}

// Generic 2D Levi-Civita formula; derivatives[direction][row][column].
// Used to verify charts from metric derivatives, not as a tensor transform.
export function christoffelFromMetric(inverse, derivatives) {
  return [0,1].map(k => [0,1].map(i => [0,1].map(j =>
    [0,1].reduce((sum,l) => sum + 0.5*inverse[k][l]*(derivatives[i][l][j]+derivatives[j][l][i]-derivatives[l][i][j]),0))));
}
