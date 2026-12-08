// Internal exceptions carry the same structured information as the public results.
export function fault(code, where, message, details = {}, reason = 'invalid-input') {
  throw Object.assign(new Error(message), { info: { code, where, message, details }, reason });
}

export function requireValue(condition, where, message, details = {}) {
  if (!condition) fault('invalid-input', where, message, details);
}

export function finite(value, where) {
  if (!Number.isFinite(value)) fault('non-finite', where, 'Expected a finite number.', { value }, 'numerical-failure');
  return value;
}

export function checkArray(value, size, where, depth = 1) {
  requireValue(Array.isArray(value) && value.length === size, where, 'Unexpected array shape.', { size, depth });
  for (let i = 0; i < size; i++) {
    requireValue(Object.hasOwn(value, i), where, 'Sparse arrays are invalid.', { index: i });
    if (depth === 1) finite(value[i], where);
    else checkArray(value[i], size, where, depth - 1);
  }
  return value;
}

export function info(error, where) {
  return error?.info ?? { code: 'evaluation-failed', where, message: String(error?.message ?? error), details: {} };
}

export function atomic(where, evaluate) {
  const warnings = [];
  try { return { ok: true, value: evaluate(warnings), warnings }; }
  catch (error) { return { ok: false, error: info(error, where) }; }
}

export function unwrap(result, reason = 'numerical-failure') {
  if (result.ok) return result.value;
  if (result.error.code === 'domain-boundary') reason = 'domain-boundary';
  if (result.error.code === 'constraint-violation') reason = 'constraint-violation';
  throw Object.assign(new Error(result.error.message), { info: result.error, reason });
}

export function checkCancel(signal) {
  if (signal?.aborted) fault('cancelled', 'operation', 'Operation cancelled.', {}, 'cancelled');
}

export function operation(where, run) {
  const progress = { value: null, warnings: [], position: {} };
  try {
    run(progress);
    return {
      status: 'completed', value: progress.value, warnings: progress.warnings, error: null,
      termination: { ...progress.position, reason: 'completed', details: {} }
    };
  } catch (exception) {
    const error = info(exception, where);
    const reason = progress.value && exception?.reason === 'invalid-input'
      ? 'numerical-failure' : exception?.reason ?? 'numerical-failure';
    const status = reason === 'cancelled' ? 'cancelled' : progress.value ? 'partial' : 'failed';
    return {
      status, value: progress.value, warnings: progress.warnings,
      error: status === 'cancelled' || (status === 'partial' && reason === 'domain-boundary') ? null : error,
      termination: {
        ...progress.position,
        ...(error.details.lambda !== undefined ? { lambda: error.details.lambda } : {}),
        ...(error.details.stage ? { stage: error.details.stage } : {}),
        reason, details: { ...error.details, where: error.where }
      }
    };
  }
}

export const four = (callback) => Array.from({ length: 4 }, (_, i) => callback(i));
export const sum4 = (callback) => callback(0) + callback(1) + callback(2) + callback(3);
export const largest = (values) => Math.max(...values.map(Math.abs));

export function positive(value, where, allowZero = false) {
  requireValue(Number.isFinite(value) && (allowZero ? value >= 0 : value > 0), where, 'Invalid numerical scale.', { value });
  return value;
}
