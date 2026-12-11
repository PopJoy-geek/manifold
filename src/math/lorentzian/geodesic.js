import { genericGeodesicPhaseDerivative } from '../geodesicEngine.js';
import { operation, unwrap, checkCancel, fault, finite, positive, requireValue } from './results.js';
import { causalData } from './causal.js';
import { checkEvent, components } from './registry.js';
import { changeChart } from './charts.js';
import { errorSettings, integrationRange, nextEnd, pairedStep } from './rk4StepDoubling.js';

import { stepFactor } from './precision.js';

export function solveSpacetimeGeodesic(runtime, options = {}) {
  return operation('geodesic', progress => {
    const { event, tangent, expectedClass, parameterKind = 'affine', lambdaRange,
      stepSize, maxSteps = 100000, tolerances = {}, signal, chartPolicy = {} } = options;
    checkCancel(signal);
    const direction = integrationRange(lambdaRange, stepSize, maxSteps);
    const initialPolicy = errorSettings(options.errorPolicy);
    let policy = initialPolicy, rt = runtime, lambda = lambdaRange[0];
    let state = [...checkEvent(rt, event), ...components(rt, event, tangent)];
    requireValue(['affine', 'proper-time', 'arc-length'].includes(parameterKind), 'parameterKind', 'Unknown parameter kind.');
    const constraint = positive(tolerances.norm ?? 1e-7, 'norm tolerance');
    const changes = Array.from(chartPolicy.transitions ?? []);
    for (const [i, change] of changes.entries()) {
      requireValue(Number.isFinite(change.lambda) && direction * (change.lambda - (changes[i - 1]?.lambda ?? lambda)) > 0 &&
        direction * (lambdaRange[1] - change.lambda) >= 0 && typeof change.chartId === 'string', 'chartPolicy', 'Invalid chart schedule.');
    }
    const boundaryTolerance = positive(chartPolicy.boundaryTolerance ?? 1e-8, 'boundaryTolerance');
    const diagnostics = {
      acceptedSteps: 0, rejectedSteps: 0, initialSignedNorm: null, maxAbsoluteDrift: 0,
      maxRelativeDrift: null, maxNormalizedResidual: 0, stepRange: null, errorMethod: 'rk4-step-doubling',
      ...initialPolicy, stepDoublingCount: 0, stepErrors: [], maxNormalizedError: null
    };
    function sample(y, time, kind) {
      const at = rt.event(y.slice(0, 4)), u = y.slice(4);
      const causal = causalData(rt, at, u, { expectedClass: kind, tolerances });
      return { lambda: time, event: at, u, normSquared: causal.normSquared, causal };
    }
    const first = sample(state, lambda, expectedClass);
    requireValue(['timelike', 'spacelike', 'null'].includes(first.causal.kind), 'initial tangent', 'Expected a resolved nonzero causal class.');
    if (parameterKind !== 'affine') {
      const required = parameterKind === 'proper-time' ? -1 : 1;
      requireValue(Math.abs(first.normSquared - required) <= constraint, 'parameterKind', 'Initial tangent is not unit normalized.');
    }
    const samples = [first], coveredRange = [lambda, lambda];
    diagnostics.initialSignedNorm = first.normSquared;
    if (first.causal.kind === 'null') diagnostics.maxNormalizedResidual = Math.abs(first.causal.scaledResidual);
    if (first.causal.kind !== 'null') diagnostics.maxRelativeDrift = 0;
    checkCancel(signal);
    const value = progress.value = { samples, lastAccepted: first, coveredRange, diagnostics };
    const mark = () => { progress.position = { lambda, chartId: rt.chartId, lastAcceptedIndex: samples.length - 1 }; };
    mark();
    let lastError, nextSize = stepSize;
    diagnostics.adaptive = options.adaptive === true;
    const rhs = (_, y) => {
      const result = rt.connectionAt(y.slice(0, 4), options.derivativePolicy);
      const { gamma } = unwrap(result);
      for (const warning of result.warnings) if (!progress.warnings.includes(warning)) progress.warnings.push(warning);
      return genericGeodesicPhaseDerivative(gamma, y);
    };
    try {
      while (lambda !== lambdaRange[1]) {
        checkCancel(signal);
        if (diagnostics.acceptedSteps >= maxSteps) fault('step-limit', 'geodesic', 'Step budget exhausted.', { maxSteps }, 'budget-exceeded');
        let end = nextEnd(lambda, changes[0]?.lambda ?? lambdaRange[1], nextSize);
        let trial, next, high;
        // Boundary bracketing is separate from the fixed-grid error estimator.
        for (; ;) {
          try {
            trial = pairedStep(lambda, end, state, rhs, policy, signal);
            diagnostics.stepDoublingCount++;
            trial.error.chartId = rt.chartId;
            if (diagnostics.adaptive && trial.error.normalizedError > 1) {
              diagnostics.rejectedSteps++;
              if (diagnostics.rejectedSteps > maxSteps) fault('step-limit','geodesic','Adaptive retry budget exhausted.',{},'budget-exceeded');
              nextSize = Math.abs(end - lambda) * stepFactor(trial.error.normalizedError);
              end = nextEnd(lambda, end, nextSize);
              continue;
            }
            // Richardson correction cancels the leading RK4 truncation term on smooth steps.
            if (diagnostics.adaptive) trial.fine = trial.fine.map((x,i)=>finite(x+trial.error.localErrorEstimate[i],'corrected RK4 phase'));
            if (rt.chart.stepDomain) {
              const span = rt.chart.stepDomain({
                start: state.slice(0, 4), end: trial.fine.slice(0, 4),
                startVelocity: state.slice(4), endVelocity: trial.fine.slice(4), lambdaRange: [lambda, end]
              }, rt.parameters);
              if (!span?.valid) fault('domain-boundary', rt.chartId, 'Chart could not certify step across boundary.',
                { lambda: end, boundaryId: span?.boundaryId }, 'domain-boundary');
            }
            next = sample(trial.fine, end, first.causal.kind);
            break;
          } catch (e) {
            diagnostics.rejectedSteps++;
            if (e.reason !== 'domain-boundary') {
              if (trial && e.info) e.info.details = { ...e.info.details, stepError: trial.error };
              throw e;
            }
            high = end;
            if (Math.abs(end - lambda) <= boundaryTolerance || lambda + (end - lambda) / 2 === lambda) {
              e.info.details.boundaryBracket = [lambda, high]; throw e;
            }
            trial = null;
            end = lambda + (end - lambda) / 2;
          }
        }
        const { error } = trial;
        const drift = finite(Math.abs(next.normSquared - first.normSquared), 'norm drift');
        const relative = first.causal.kind === 'null' ? null : drift / Math.abs(first.normSquared);
        const residual = Math.abs(next.causal.scaledResidual);
        if ((relative ?? residual) > constraint) {
          diagnostics.rejectedSteps++;
          fault('constraint-violation', 'geodesic', 'Signed norm drift exceeds budget.', { drift, relative, residual, stepError: error }, 'constraint-violation');
        }
        checkCancel(signal);
        const h = Math.abs(end - lambda);
        if (diagnostics.adaptive) nextSize = Math.min(stepSize, h * stepFactor(error.normalizedError));
        lambda = end; state = trial.fine;
        samples.push(next); value.lastAccepted = next; coveredRange[1] = end;
        diagnostics.acceptedSteps++;
        diagnostics.stepRange = diagnostics.stepRange ? [Math.min(h, diagnostics.stepRange[0]), Math.max(h, diagnostics.stepRange[1])] : [h, h];
        diagnostics.maxNormalizedError = Math.max(error.normalizedError, diagnostics.maxNormalizedError ?? 0);
        diagnostics.maxAbsoluteDrift = Math.max(drift, diagnostics.maxAbsoluteDrift);
        if (relative !== null) diagnostics.maxRelativeDrift = Math.max(relative, diagnostics.maxRelativeDrift);
        else diagnostics.maxNormalizedResidual = Math.max(residual, diagnostics.maxNormalizedResidual);
        if (error.normalizedError > 1) progress.warnings.push({ code: 'local-error-budget', lambda, normalizedError: error.normalizedError });
        lastError = error;
        if (diagnostics.acceptedSteps % policy.recordEvery === 0) diagnostics.stepErrors.push(error);
        mark();
        if (changes[0]?.lambda === lambda) {
          const change = changes.shift();
          const moved = unwrap(changeChart(rt, next.event, [{ baseEvent: next.event, components: next.u }], change.chartId));
          rt = rt.inChart(change.chartId);
          policy = errorSettings(change.errorPolicy ?? initialPolicy);
          state = [...moved.event.q, ...moved.vectorList[0].components];
          const seam = sample(state, lambda, first.causal.kind);
          samples.push(seam); value.lastAccepted = seam; mark();
        }
      }
    } finally {
      if (lastError && diagnostics.stepErrors.at(-1) !== lastError) diagnostics.stepErrors.push(lastError);
    }
  });
}
