import { operation, checkCancel, finite, fault, positive, requireValue } from './results.js';
import { causalData } from './causal.js';
import { intervals, pathPoint, checkJunction } from './path.js';

export function properTime(runtime, path, options = {}) {
  return operation('properTime', progress => {
    const { expectedClass, signal, tolerances = {}, quadrature = {} } = options;
    checkCancel(signal);
    const pieces = intervals(path, options.lambdaRange);
    const panels = quadrature.subdivisions ?? 4, maxPanels = quadrature.maxPanels ?? 100000;
    requireValue(Number.isSafeInteger(panels) && panels > 0 && Number.isSafeInteger(maxPanels) && maxPanels >= 0, 'quadrature', 'Invalid panel budget.');
    const tolerance = positive(tolerances.quadrature ?? 1e-9, 'quadrature tolerance');
    const start = pieces[0].a;
    const value = { valueInternal: 0, seconds: 0, estimatedError: 0, segments: [], coveredRange: [start, start], evaluations: 0, maxNullResidual: 0 };
    let count = 0, previousEnd;
    for (const { segment, a, b } of pieces) {
      const rt = runtime.inChart(segment.chartId);
      if (previousEnd) checkJunction(rt, previousEnd, pathPoint(rt, segment, a).event);
      let lastEndpoint, panelNullResidual = 0;
      function rate(time) {
        checkCancel(signal);
        const { event, u } = pathPoint(rt, segment, time);
        progress.position = { ...progress.position, lambda: time, chartId: rt.chartId, stage: 'quadrature' };
        const requestedClass = expectedClass ?? segment.expectedClass;
        const causal = causalData(rt, event, u, { expectedClass: requestedClass === 'null' ? 'null' : undefined, tolerances });
        value.evaluations++;
        if (time === b) lastEndpoint = rt.event(event.q);
        if (causal.kind === 'null') {
          panelNullResidual = Math.max(panelNullResidual, Math.abs(causal.scaledResidual));
          return 0;
        }
        if (causal.kind !== 'timelike') fault(causal.kind === 'spacelike' ? 'not-timelike' : 'uncertain', 'properTime',
          'Proper time requires a timelike or validated null segment.', { time, kind: causal.kind }, 'constraint-violation');
        if (requestedClass && requestedClass !== causal.kind) fault('constraint-violation', 'properTime',
          'Causal type differs from requested clock.', { requestedClass, actual: causal.kind }, 'constraint-violation');
        return Math.sqrt(-causal.normSquared);
      }
      for (let i = 0; i < panels; i++) {
        if (count >= maxPanels) fault('panel-limit', 'properTime', 'Quadrature budget exhausted.', { maxPanels }, 'budget-exceeded');
        panelNullResidual = 0;
        const left = a + (b - a) * i / panels, right = i + 1 === panels ? b : a + (b - a) * (i + 1) / panels;
        const mid = left + (right - left) / 2, width = Math.abs(right - left);
        const l = rate(left), c = rate(mid), r = rate(right);
        const coarse = width / 6 * (l + 4 * c + r);
        const fine = width / 12 * (l + 4 * rate(left + (mid - left) / 2) + 2 * c + 4 * rate(mid + (right - mid) / 2) + r);
        const err = finite(Math.abs(fine - coarse) / 15, 'properTime error');
        const total = finite(value.valueInternal + fine, 'properTime sum'), seconds = rt.seconds(total);
        checkCancel(signal);
        if (err > tolerance * Math.max(width, fine)) progress.warnings.push({ code: 'quadrature-precision', lambda: right, estimatedError: err });
        value.valueInternal = total; value.seconds = seconds; value.estimatedError += err;
        value.coveredRange[1] = right;
        value.maxNullResidual = Math.max(value.maxNullResidual, panelNullResidual);
        value.segments.push({ chartId: rt.chartId, lambdaRange: [left, right], valueInternal: fine, estimatedError: err });
        progress.value = value;
        progress.position = { lambda: right, chartId: rt.chartId, lastAcceptedIndex: count++ };
        if (!width) break;
      }
      previousEnd = lastEndpoint;
    }
  });
}
