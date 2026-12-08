import { checkArray, checkCancel, fault, finite, four, positive, requireValue } from './results.js';

export function integrationRange(range, stepSize, maxSteps = 100000) {
  checkArray(range, 2, 'lambdaRange');
  positive(stepSize, 'stepSize');
  requireValue(Number.isSafeInteger(maxSteps) && maxSteps >= 0, 'maxSteps', 'Expected a nonnegative integer.');
  return Math.sign(range[1] - range[0]);
}

export function nextEnd(start, end, stepSize) {
  const distance = end - start;
  const next = Math.abs(distance) <= stepSize * (1 + 16 * Number.EPSILON) ? end : start + Math.sign(distance) * stepSize;
  if (next === start) fault('step-underflow', 'RK4', 'Step makes no progress.', { start, stepSize }, 'numerical-failure');
  // Roundoff in accumulated steps can leave a terminal tail smaller than a paired RK step.
  const rounding = 2 * Number.EPSILON * Math.max(Math.abs(next), Math.abs(end));
  return Math.abs(end - next) <= Math.min(rounding, stepSize * 1e-8) ? end : next;
}

export function rk4(start, end, state, rhs, signal) {
  const h = end - start, middle = start + h / 2;
  if (middle === start || middle === end) fault('step-underflow', 'RK4', 'Unrepresentable midpoint.', { start, end }, 'numerical-failure');
  const add = (slope, factor) => state.map((v, i) => finite(v + factor * slope[i], 'RK4 phase'));
  function stage(time, y, label) {
    checkCancel(signal);
    try { return checkArray(rhs(time, y), y.length, 'RK4 derivative'); }
    catch (e) {
      if (e.info) e.info.details = { ...e.info.details, stage: label, lambda: time };
      throw e;
    }
  }
  const a = stage(start, state, 'k1');
  const b = stage(middle, add(a, h / 2), 'k2');
  const c = stage(middle, add(b, h / 2), 'k3');
  const d = stage(end, add(c, h), 'k4');
  return add(a.map((v, i) => (v + 2 * b[i] + 2 * c[i] + d[i]) / 6), h);
}

export function errorSettings(policy = {}) {
  const absoluteTolerance = {};
  for (const key of ['q', 'u']) {
    const values = policy.absoluteTolerance === undefined ? four(() => 1e-10) : policy.absoluteTolerance[key];
    absoluteTolerance[key] = [...checkArray(values, 4, 'absoluteTolerance.' + key)];
    values.forEach(x => positive(x, 'absoluteTolerance.' + key));
  }
  const relativeTolerance = positive(policy.relativeTolerance ?? 1e-8, 'relativeTolerance', true);
  const recordEvery = policy.recordEvery ?? 1;
  requireValue(Number.isSafeInteger(recordEvery) && recordEvery > 0, 'recordEvery', 'Expected a positive integer.');
  return { absoluteTolerance, relativeTolerance, recordEvery };
}

export function pairedStep(start, end, y, rhs, policy, signal) {
  const mid = start + (end - start) / 2;
  const coarse = rk4(start, end, y, rhs, signal);
  const half = rk4(start, mid, y, rhs, signal);
  const fine = rk4(mid, end, half, rhs, signal);
  const absolute = [...policy.absoluteTolerance.q, ...policy.absoluteTolerance.u];
  const localErrorEstimate = fine.map((v, i) => finite((v - coarse[i]) / 15, 'step-doubling error'));
  const scales = absolute.map((a, i) => finite(a + policy.relativeTolerance * Math.max(Math.abs(y[i]), Math.abs(fine[i])), 'step-doubling scale'));
  const normalizedError = finite(Math.hypot(...localErrorEstimate.map((v, i) => v / scales[i])) / Math.sqrt(8), 'normalizedError');
  return {
    fine, error: {
      lambdaStart: start, lambdaEnd: end, localErrorEstimate, scales, normalizedError,
      absoluteTolerance: policy.absoluteTolerance, relativeTolerance: policy.relativeTolerance
    }
  };
}
