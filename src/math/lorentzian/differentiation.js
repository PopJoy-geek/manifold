import { fault, finite, four, positive } from './results.js';

function difference(a, b, span) {
  if (Array.isArray(a)) return a.map((entry, i) => difference(entry, b[i], span));
  return finite((a - b) / span, 'derivative');
}

export function differentiate(q, evaluate, { relativeStep = 1e-5 } = {}) {
  positive(relativeStep, 'derivative.relativeStep');
  const steps = [], methods = [];
  const values = four(axis => {
    let step = relativeStep * Math.max(1, Math.abs(q[axis]));
    const sample = offset => {
      const at = [...q];
      at[axis] += offset;
      if (at[axis] === q[axis]) return null;
      try { return { x: at[axis], value: evaluate(at) }; }
      catch (e) { if (e.reason === 'domain-boundary') return null; throw e; }
    };
    for (let attempt = 0; attempt < 7; attempt++, step /= 2) {
      const left = sample(-step), right = sample(step);
      if (left && right) {
        steps.push(step); methods.push('central');
        return difference(right.value, left.value, right.x - left.x);
      }
      if (attempt === 6 && (left || right)) {
        const side = right ?? left;
        steps.push(step); methods.push(right ? 'forward' : 'backward');
        return difference(side.value, evaluate(q), side.x - q[axis]);
      }
    }
    fault('derivative-unavailable', 'derivative', 'No representable stencil in chart.', { axis, q }, 'numerical-failure');
  });
  return { values, steps, methods };
}
