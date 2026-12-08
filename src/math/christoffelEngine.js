import { createMetricKernel } from './metricKernel.js';
import { assertFinite } from './validation.js';

function metricKernelFrom(input) {
  if (!Array.isArray(input) && input && typeof input.at === 'function') return input;
  return createMetricKernel(input);
}

function stepFor(value, relativeStep, absoluteStep) {
  return Math.max(absoluteStep, relativeStep * Math.max(1, Math.abs(value)));
}

/**
 * Christoffel symbols from derivatives of a dimension-independent metric.
 * The optional derivative callback is useful when an exact derivative is
 * available; otherwise a scaled central difference is used.
 */
export function createChristoffelEngine(metric, {
  relativeStep = 1e-5,
  absoluteStep = 1e-7,
  derivativeAt = null,
} = {}) {
  const kernel = metricKernelFrom(metric);
  function derivatives(coordinates) {
    const size = coordinates.length;
    if (derivativeAt) {
      const supplied = derivativeAt([...coordinates]);
      if (!Array.isArray(supplied) || supplied.length !== size) {
        throw new TypeError(`Metric derivative must have shape [${size}][${size}][${size}].`);
      }
      return supplied;
    }
    return coordinates.map((value, direction) => {
      const h = stepFor(value, relativeStep, absoluteStep);
      const plus = [...coordinates];
      const minus = [...coordinates];
      plus[direction] += h;
      minus[direction] -= h;
      const gp = kernel.at(plus).components;
      const gm = kernel.at(minus).components;
      return gp.map((row, i) => row.map((entry, j) => {
        const derivative = (entry - gm[i][j]) / (2 * h);
        return assertFinite(derivative, `metric derivative[${direction}][${i}][${j}]`);
      }));
    });
  }

  function at(coordinates) {
    const metricAt = kernel.at(coordinates);
    const inverse = metricAt.inverse;
    const dg = derivatives(coordinates);
    const size = coordinates.length;
    return Array.from({ length: size }, (_, upper) =>
      Array.from({ length: size }, (_, i) =>
        Array.from({ length: size }, (_, j) => {
          let value = 0;
          for (let l = 0; l < size; l += 1) {
            value += 0.5 * inverse[upper][l] * (
              dg[i][l][j] + dg[j][l][i] - dg[l][i][j]
            );
          }
          return assertFinite(value, `Christoffel[${upper}][${i}][${j}]`);
        })));
  }

  return { get dimension() { return kernel.dimension; }, metric: kernel, derivatives, at };
}
