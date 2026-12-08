import { identityMatrix, inverseMatrix, matrixMultiply, matrixVectorMultiply, transposeMatrix } from '../matrix.js';
import { atomic, checkArray, fault, four, positive, requireValue, unwrap } from './results.js';
import { differentiate } from './differentiation.js';
import { gram, infinityNorm } from './metric.js';
import { checkEvent, components } from './registry.js';

function lift(q, origin, axes) {
  return q.map((x, i) => axes[i].period ? x - Math.round((x - origin[i]) / axes[i].period) * axes[i].period : x);
}

function transformMetric(g, inverse) {
  return matrixMultiply(transposeMatrix(inverse), matrixMultiply(g, inverse));
}

export function changeChart(rt, event, vectorList, targetChartId, options = {}) {
  return atomic('changeChart', warnings => {
    const q = checkEvent(rt, event), p = rt.parameters;
    const transitions = rt.definition.transitions;
    let t = transitions.find(item => item.from === rt.chartId && item.to === targetChartId);
    if (!t) {
      const source = transitions.find(item => item.to === rt.chartId && item.from === targetChartId && item.inverseMap);
      if (source) t = {
        from: rt.chartId, to: targetChartId, reverseTransitionId: source.id,
        map: source.inverseMap, overlap: at => source.overlap(source.inverseMap(at, p), p)
      };
    }
    requireValue(t && Array.isArray(vectorList), 'changeChart', 'No matching transition or vector list.');
    const dst = rt.inChart(targetChartId);
    const rev = rt.definition.transitions.find(item => item.id === t.reverseTransitionId);
    const reverse = t.inverseMap ?? rev.map;
    const relative = positive(options.relativeTolerance ?? 1e-7, 'transition relativeTolerance', true);
    const axesTolerance = checkArray(options.absoluteTolerance ?? four(() => 1e-8), 4, 'transition absoluteTolerance');
    axesTolerance.forEach(x => positive(x, 'transition absoluteTolerance'));
    const diagnostics = { derivativeSteps: [], worstComponents: {}, tolerances: { relative, absolute: [...axesTolerance] } };
    function compare(key, actual, expected) {
      const a = actual.flat(Infinity), b = expected.flat(Infinity);
      let worst = 0, index = 0;
      for (let i = 0; i < a.length; i++) {
        const discrepancy = Math.abs(a[i] - b[i]) / (axesTolerance[Math.floor(i / (a.length / 4))] + relative * Math.max(Math.abs(a[i]), Math.abs(b[i])));
        if (discrepancy > worst) { worst = discrepancy; index = i; }
      }
      if (worst >= (diagnostics[key] ?? 0)) { diagnostics[key] = worst; diagnostics.worstComponents[key] = index; }
      if (worst > 1) fault('transition-mismatch', 'changeChart', key, { ...diagnostics });
    }
    function forward(at) {
      rt.local(at);
      if (!t.overlap(at, p)) fault('domain-boundary', 'transition', 'Outside forward overlap.', { q: at }, 'domain-boundary');
      const y = checkArray(t.map([...at], p), 4, 'map'); dst.local(y);
      return y;
    }
    function backward(at) {
      dst.local(at);
      if (rev && !rev.overlap(at, p)) fault('domain-boundary', 'transition', 'Outside reverse overlap.', { q: at }, 'domain-boundary');
      const x = checkArray(reverse([...at], p), 4, 'inverseMap'); rt.local(x);
      if (!t.overlap(x, p)) fault('domain-boundary', 'transition', 'Inverse outside forward overlap.', { q: x }, 'domain-boundary');
      return x;
    }
    const y = forward(q), target = dst.event(y);
    const suppliedJ = t.jacobianAt ? checkArray(t.jacobianAt([...q], p), 4, 'jacobian', 2) : null;
    function derivative(map, at, center, axes, analytic) {
      let previous, previousCentral, refined;
      for (const relativeStep of [1e-5, 5e-6]) {
        const d = differentiate(at, x => lift(map(x), center, axes), { relativeStep });
        const measured = transposeMatrix(d.values);
        diagnostics.derivativeSteps.push(d.steps);
        if (d.methods.some(m => m !== 'central')) warnings.push('one-sided-transition-derivative');
        if (analytic) compare('jacobianDerivativeResidual', measured, analytic);
        const central = d.methods.every(method => method === 'central');
        if (previous) {
          compare('jacobianDerivativeResidual', measured, previous);
          // Both centered stencils have quadratic truncation error.
          if (central && previousCentral) refined = four(i => four(j => measured[i][j] + (measured[i][j] - previous[i][j]) / 3));
        }
        previousCentral = central;
        previous = measured;
      }
      return analytic ?? refined ?? previous;
    }
    const J = derivative(forward, q, y, dst.chart.axes, suppliedJ);
    const inverse = inverseMatrix(J);
    diagnostics.conditionEstimate = infinityNorm(J) * infinityNorm(inverse);
    const K = derivative(backward, y, q, rt.chart.axes, rev ? checkArray(rev.jacobianAt(y, p), 4, 'reverse jacobian', 2) : null);
    compare('inverseJacobianResidual', matrixMultiply(K, J), identityMatrix(4));
    compare('inverseJacobianResidual', matrixMultiply(J, K), identityMatrix(4));
    const restored = backward(y);
    compare('eventRoundTripResidual', lift(restored, q, rt.chart.axes), q);
    compare('eventRoundTripResidual', lift(forward(restored), y, dst.chart.axes), y);
    const a = unwrap(rt.at(q)), b = unwrap(dst.at(y));
    diagnostics.sourceInertia = a.inertia; diagnostics.targetInertia = b.inertia;
    compare('metricPushforwardResidual', transformMetric(a.g, inverse), b.g);
    compare('metricRoundTripResidual', transformMetric(b.g, inverseMatrix(K)), a.g);
    const field = (runtime, at, g) => {
      const v = checkArray(runtime.chart.futureTimelikeAt(runtime.local(at), p), 4, 'future field');
      const norm = gram(g, v, v);
      requireValue(norm < 0, 'orientation', 'Future field must be timelike.');
      return v.map(x => x / Math.sqrt(-norm));
    };
    const mappedT = matrixVectorMultiply(J, field(rt, q, a.g));
    requireValue(Math.abs(gram(b.g, mappedT, mappedT) + 1) <= relative + axesTolerance[0] &&
      gram(b.g, mappedT, field(dst, y, b.g)) < 0, 'orientation', 'Inconsistent time orientation.');
    diagnostics.orientationStatus = 'future';
    diagnostics.tangentRoundTripResidual = 0;
    const vectors = Array.from(vectorList, tangent => {
      const v = components(rt, event, tangent), mapped = matrixVectorMultiply(J, v);
      compare('tangentRoundTripResidual', matrixVectorMultiply(K, mapped), v);
      return { baseEvent: target, components: mapped };
    });
    return { event: target, vectorList: vectors, jacobian: J.map(row => [...row]), diagnostics };
  });
}
