// Inputs to these presets are expressed in model scales (e.g. r/m and τ/t_M).
export function precisionOptions(mode = 'interactive') {
  if (!['interactive','high','verification'].includes(mode)) throw RangeError('Unknown precision mode');
  if (mode === 'interactive') return {};
  const verify = mode === 'verification';
  const atol = Array(4).fill(verify ? 1e-13 : 1e-11);
  return {adaptive: true, tolerances: {norm: verify ? 2e-10 : 3e-8},
    errorPolicy: {relativeTolerance: verify ? 1e-11 : 1e-9, absoluteTolerance: {q: atol, u: [...atol]}}};
}
export function stepFactor(error) {
  return Math.max(.2, Math.min(3, .9 * Math.max(error, 1e-15) ** (-1/5)));
}
