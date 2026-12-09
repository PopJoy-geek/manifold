import { atomic, fault, finite, four, largest, positive, requireValue, sum4, unwrap } from './results.js';
import { checkEvent } from './registry.js';
import { differentiate } from './differentiation.js';

const fields = ['riemann', 'lowered', 'ricci', 'scalar', 'einstein'];
export function curvatureAt(rt, event, options = {}) {
  return atomic('curvatureAt', warnings => {
    const { requested = fields, derivativePolicy = {}, precisionBudget } = options;
    requireValue(Array.isArray(requested) && requested.length && Array.from(requested).every(k => fields.includes(k)), 'curvature.requested', 'Unknown tensor request.');
    const q = rt.local(checkEvent(rt, event));
    const { g, inverse, inverseResidual } = unwrap(rt.at(q));
    const relativeStep = positive(derivativePolicy.outerStep ?? 1e-4, 'curvature.outerStep');
    const innerSteps = [];
    const connection = at => {
      const result = rt.connectionAt(at, derivativePolicy);
      const value = unwrap(result);
      innerSteps.push(value.steps);
      for (const item of result.warnings) if (!warnings.includes(item)) warnings.push(item);
      return value;
    };
    const { gamma } = connection(q);
    // Compare the supplied connection with an independent derivative of the metric.
    const metricCheck = differentiate(q, at => unwrap(rt.at(at)).g, { relativeStep: derivativePolicy.relativeStep ?? 1e-5 });
    const dg = metricCheck.values;
    if (metricCheck.methods.some(method => method !== 'central')) warnings.push('one-sided-compatibility-check');
    function measure(step) {
      const d = differentiate(q, at => connection(at).gamma, { relativeStep: step });
      if (d.methods.some(x => x !== 'central')) warnings.push('one-sided-connection-derivative');
      // Index order follows curvatureEngine: R^r_{s m n}, with +partial_m Gamma^r_{n s}.
      const riemann = four(r => four(s => four(m => four(n => finite(
        d.values[m][r][n][s] - d.values[n][r][m][s] +
        sum4(k => gamma[r][m][k] * gamma[k][n][s] - gamma[r][n][k] * gamma[k][m][s]), 'Riemann')))));
      const lowered = four(r => four(s => four(m => four(n => finite(sum4(k => g[r][k] * riemann[k][s][m][n]), 'lowered')))));
      return { riemann, lowered, steps: d.steps, methods: d.methods };
    }
    const coarse = measure(relativeStep), fine = measure(relativeStep / 2);
    // Richardson extrapolation requires two centred stencils in every direction.
    // Preserve one-sided results near chart boundaries.
    const extrapolated = derivativePolicy.extrapolate === true &&
      [...coarse.methods,...fine.methods].every(method=>method==='central') &&
      fine.steps.every((h, axis)=>coarse.steps[axis]===2*h);
    const corrected=(fine,coarse)=>Array.isArray(fine)?fine.map((v,i)=>corrected(v,coarse[i])):fine+(fine-coarse)/3;
    const riemann=extrapolated?corrected(fine.riemann,coarse.riemann):fine.riemann;
    const lowered=extrapolated?corrected(fine.lowered,coarse.lowered):fine.lowered;
    const ricci = four(s => four(n => finite(sum4(r => riemann[r][s][r][n]), 'Ricci')));
    const scalar = finite(sum4(s => sum4(n => inverse[s][n] * ricci[s][n])), 'Ricci scalar');
    const einstein = four(i => four(j => finite(ricci[i][j] - 0.5 * scalar * g[i][j], 'Einstein')));
    const residuals = { stepDifference: 0, riemannSymmetry: 0, bianchi: 0, metricCompatibility: 0, ricciSymmetry: 0, einsteinSymmetry: 0 };
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      residuals.ricciSymmetry = Math.max(residuals.ricciSymmetry, Math.abs(ricci[a][b] - ricci[b][a]));
      residuals.einsteinSymmetry = Math.max(residuals.einsteinSymmetry, Math.abs(einstein[a][b] - einstein[b][a]));
      for (let c = 0; c < 4; c++) {
        const compatible = dg[a][b][c] - sum4(k => gamma[k][a][b] * g[k][c] + gamma[k][a][c] * g[b][k]);
        residuals.metricCompatibility = Math.max(residuals.metricCompatibility, Math.abs(compatible));
        for (let d = 0; d < 4; d++) {
          const r = lowered[a][b][c][d];
          residuals.stepDifference = Math.max(residuals.stepDifference, Math.abs(r - coarse.lowered[a][b][c][d]));
          residuals.riemannSymmetry = Math.max(residuals.riemannSymmetry, Math.abs(r + lowered[b][a][c][d]),
            Math.abs(r + lowered[a][b][d][c]), Math.abs(r - lowered[c][d][a][b]));
          residuals.bianchi = Math.max(residuals.bianchi, Math.abs(r + lowered[a][c][d][b] + lowered[a][d][b][c]));
        }
      }
    }
    const diagnostics = {
      ...residuals, extrapolated, inverseResidual, innerSteps, compatibilitySteps: metricCheck.steps, outerSteps: [coarse.steps, fine.steps],
      outerMethods: [coarse.methods, fine.methods]
    };
    const scale = Math.max(1, largest(lowered.flat(3)));
    const maxResidual = finite(Math.max(...Object.values(residuals)), 'curvature residual');
    if (precisionBudget !== undefined && maxResidual > positive(precisionBudget, 'precisionBudget', true)) {
      fault('precision-budget', 'curvatureAt', 'Absolute residual exceeds requested budget.', diagnostics);
    }
    if (maxResidual > 1e-7 * scale) warnings.push('limited-curvature-precision');
    const tensors = { riemann, lowered, ricci, scalar, einstein };
    return { ...Object.fromEntries(requested.map(key => [key, tensors[key]])), diagnostics };
  });
}

export function contractRiemann(lowered, inverse) {
  const flat = lowered.flat(3);
  let raised = flat;
  for (const stride of [64,16,4,1]) {
    const previous = raised;
    raised = previous.map((_, i) => {
      const axis = Math.floor(i / stride) % 4;
      return inverse[axis].reduce((sum, g, j) => sum + g * previous[i + (j-axis)*stride], 0);
    });
  }
  return flat.reduce((sum, v, i) => sum + v*raised[i], 0);
}
