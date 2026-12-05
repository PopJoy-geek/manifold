import { parallelTransportDerivative } from '../parallelTransport.js';
import { operation, checkCancel, fault, positive, requireValue, unwrap } from './results.js';
import { components } from './registry.js';
import { causalData } from './causal.js';
import { intervals, pathPoint, checkJunction } from './path.js';
import { integrationRange, nextEnd, rk4 } from './rk4StepDoubling.js';

export function transportVector(runtime, options = {}) {
  return operation('transportVector', progress => {
    requireValue(options && typeof options === 'object', 'transport', 'Expected transport options.');
    const { path, initial, lambdaRange, stepSize, maxSteps = 100000, tolerances = {}, signal } = options;
    checkCancel(signal);
    const pieces = intervals(path, lambdaRange);
    integrationRange([pieces[0].a, pieces.at(-1).b], stepSize, maxSteps);
    const budget = positive(tolerances.norm ?? 1e-7, 'transport drift budget');
    let rt = runtime.inChart(pieces[0].segment.chartId);
    const origin = pathPoint(rt, pieces[0].segment, pieces[0].a).event;
    let v = [...components(rt, origin, initial)];
    const first = causalData(rt, origin, v);
    const diagnostics = {
      initialSignedNorm: first.normSquared, acceptedSteps: 0, maxAbsoluteDrift: 0,
      maxRelativeDrift: ['timelike', 'spacelike'].includes(first.kind) ? 0 : null, maxNormalizedResidual: 0
    };
    const samples = [], coveredRange = [pieces[0].a, pieces[0].a];
    const value = { samples, coveredRange, lastAccepted: null, diagnostics };
    function record(lambda, event, vector, causal) {
      checkCancel(signal);
      const item = { lambda, event: rt.event(event.q), V: [...vector], normSquared: causal.normSquared };
      samples.push(item); value.lastAccepted = item; coveredRange[1] = lambda; progress.value = value;
      progress.position = { lambda, chartId: rt.chartId, lastAcceptedIndex: samples.length - 1 };
    }
    record(pieces[0].a, origin, v, first);
    for (const { segment, a, b } of pieces) {
      const prev = value.lastAccepted.event;
      rt = runtime.inChart(segment.chartId);
      const start = pathPoint(rt, segment, a).event;
      const [moved] = checkJunction(rt, prev, start, [{ baseEvent: prev, components: v }]);
      if (prev.chartId !== rt.chartId) {
        v = moved.components;
        record(a, start, v, causalData(rt, start, v));
      }
      const rhs = (time, vector) => {
        const { event, u } = pathPoint(rt, segment, time);
        const connection = rt.connectionAt(event.q);
        for (const warning of connection.warnings ?? []) if (!progress.warnings.includes(warning)) progress.warnings.push(warning);
        return parallelTransportDerivative(unwrap(connection).gamma, u, vector);
      };
      let lambda = a;
      while (lambda !== b) {
        checkCancel(signal);
        if (diagnostics.acceptedSteps >= maxSteps) fault('step-limit', 'transport', 'Step budget exhausted.', {}, 'budget-exceeded');
        const end = nextEnd(lambda, b, stepSize);
        const next = rk4(lambda, end, v, rhs, signal);
        const event = pathPoint(rt, segment, end).event, causal = causalData(rt, event, next);
        const drift = Math.abs(causal.normSquared - first.normSquared);
        const relative = diagnostics.maxRelativeDrift === null ? null : drift / Math.abs(first.normSquared);
        const residual = Math.abs(causal.scaledResidual);
        if ((relative ?? residual) > budget) fault('constraint-violation', 'transport', 'Transport norm exceeds budget.', { drift, relative, residual }, 'constraint-violation');
        record(end, event, next, causal);
        diagnostics.maxAbsoluteDrift = Math.max(diagnostics.maxAbsoluteDrift, drift);
        if (relative !== null) diagnostics.maxRelativeDrift = Math.max(diagnostics.maxRelativeDrift, relative);
        else diagnostics.maxNormalizedResidual = Math.max(diagnostics.maxNormalizedResidual, residual);
        diagnostics.acceptedSteps++; lambda = end; v = next;
      }
    }
  });
}
