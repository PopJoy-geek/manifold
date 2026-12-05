import { createChristoffelEngine } from '../christoffelEngine.js';
import { atomic, checkArray, fault, finite, four, positive, requireValue, unwrap } from './results.js';
import { validateLorentzMetric } from './metric.js';
import { differentiate } from './differentiation.js';
import { changeChart } from './charts.js';
import { coordinateUnits } from './units.js';

let revision = 0;
function snapshot(value) {
  if (!value || typeof value !== 'object') return value;
  return Object.freeze(Array.isArray(value) ? value.map(snapshot) :
    Object.fromEntries(Object.entries(value).map(([k, v]) => [k, snapshot(v)])));
}

function unique(items, where) {
  requireValue(Array.isArray(items), where, 'Expected a list.');
  const ids = new Set();
  for (const item of items) {
    requireValue(typeof item?.id === 'string' && item.id && !ids.has(item.id), where, 'Missing or duplicate ID.');
    ids.add(item.id);
  }
  return ids;
}

export function defineSpacetime(definition) {
  return atomic('defineSpacetime', () => {
    const d = snapshot(definition);
    unique([d], 'spacetime.id');
    requireValue(d.name?.zh && d.name?.en && d.dimension === 4 &&
      JSON.stringify(d.signature) === '[-1,1,1,1]', 'spacetime', 'Expected bilingual four-dimensional Lorentzian definition.');
    unique(d.parameters, 'parameters');
    const charts = unique(d.charts, 'charts');
    requireValue(charts.has(d.defaultChartId), 'charts', 'Unknown default chart.');
    for (const c of d.charts) {
      requireValue(unique(c.axes, 'axes').size === 4, 'axes', 'Expected four axes.');
      requireValue(c.name?.zh && c.name?.en, 'chart.name', 'Missing bilingual chart name.');
      for (const axis of c.axes) {
        requireValue(typeof axis.label === 'string' && typeof axis.role === 'string' && typeof axis.unit === 'string' &&
          typeof axis.toInternal === 'function' && typeof axis.fromInternal === 'function', 'axis', 'Missing axis metadata or unit conversion.');
        if (axis.period !== undefined) positive(axis.period, 'axis.period');
        if (axis.origin !== undefined) finite(axis.origin, 'axis.origin');
      }
      for (const key of ['domain', 'metricAt', 'futureTimelikeAt']) requireValue(typeof c[key] === 'function', 'chart', 'Missing ' + key);
    }
    unique(d.transitions, 'transitions');
    for (const t of d.transitions) {
      const reverse = d.transitions.find(candidate => candidate.id === t.reverseTransitionId);
      if (t.reverseTransitionId !== undefined) {
        requireValue(reverse?.from === t.to && reverse.to === t.from, 'transition', 'Invalid reverse transition reference.');
      }
      requireValue(charts.has(t.from) && charts.has(t.to) && t.from !== t.to &&
        ['overlap', 'map', 'jacobianAt'].every(key => typeof t[key] === 'function') &&
        (typeof t.inverseMap === 'function' || (reverse?.from === t.to && reverse.to === t.from)),
        'transition', 'Invalid transition endpoints, callbacks or inverse.');
      requireValue(d.transitions.filter(s => s.from === t.from && s.to === t.to).length === 1,
        'transition', 'Ambiguous transition between these charts.');
    }
    requireValue(typeof d.initialConditions === 'function', 'initialConditions', 'Missing initial data provider.');
    unique(d.experiments, 'experiments');
    for (const experiment of d.experiments) {
      requireValue(experiment.allowedCharts.every(id => charts.has(id)), 'experiments', 'Unknown chart.');
    }
    return d;
  });
}

export function registerSpacetime(registry, definition) {
  return atomic('registerSpacetime', () => {
    const d = unwrap(defineSpacetime(definition));
    requireValue(registry instanceof Map && !registry.has(d.id), 'registry', 'Duplicate ID or invalid registry.');
    const trial = new Map([[d.id, d]]);
    const rt = unwrap(createSpacetimeRuntime(trial, d.id));
    for (const c of d.charts) {
      const local = rt.inChart(c.id);
      const data = d.initialConditions(local.parameters, c.id);
      const ids = unique(data, 'initialConditions');
      for (const exp of d.experiments.filter(e => e.allowedCharts.includes(c.id))) {
        requireValue(ids.has(exp.initialDataId), 'experiments', 'Missing initial data for this experiment.');
      }
      for (const t of d.transitions.filter(t => t.from === c.id)) {
        const probes = t.validationPoints ?? data.map(entry => entry.event.q);
        requireValue(probes.length > 0, 'transition', 'Supply overlap validation points.');
        for (const q of probes) {
          const event = local.event(q);
          const vectors = four(i => ({ baseEvent: event, components: four(j => Number(i === j)) }));
          unwrap(changeChart(local, event, vectors, t.to));
        }
      }
    }
    registry.set(d.id, d);
    return d.id;
  });
}

export function createSpacetimeRuntime(registry, id, options = {}) {
  return atomic('createSpacetimeRuntime', () => {
    const d = registry.get(id);
    requireValue(d, 'runtime', 'Unknown spacetime.');
    const parameters = Object.create(null);
    for (const spec of d.parameters) {
      const value = finite(options.parameters?.[spec.id] ?? spec.default, spec.id);
      const [min, max] = spec.permittedRange ?? [-Infinity, Infinity];
      requireValue(value >= min && value <= max, spec.id, 'Parameter outside range.');
      parameters[spec.id] = value;
    }
    requireValue(Object.keys(options.parameters ?? {}).every(k => Object.hasOwn(parameters, k)), 'parameters', 'Unknown parameter.');
    Object.freeze(parameters);
    if (d.validateParameters) {
      const valid = d.validateParameters(parameters);
      requireValue(valid !== false && valid?.valid !== false && valid?.ok !== false, 'parameters', 'Invalid parameters.');
    }
    const lengthUnitMeters = positive(options.lengthUnitMeters ?? 1, 'lengthUnitMeters');
    const modelRevision = ++revision;
    const runtimes = new Map();
    function inChart(chartId) {
      if (runtimes.has(chartId)) return runtimes.get(chartId);
      const chart = d.charts.find(c => c.id === chartId);
      requireValue(chart, 'runtime.chart', 'Unknown chart.');
      const unitSystemId = 'geometric:' + lengthUnitMeters;
      const event = q => ({ spacetimeId: id, modelRevision, chartId, unitSystemId, q: [...checkArray(q, 4, 'event')] });
      function local(q) {
        const p = checkArray(q, 4, 'coordinates').map((v, i) => {
          const { origin = 0, period } = chart.axes[i];
          if (!period || (v >= origin && v < origin + period)) return v;
          return origin + (((v - origin) % period) + period) % period;
        });
        const domain = chart.domain(p, parameters);
        if (!domain?.valid) fault('domain-boundary', chartId, 'Outside chart domain.', { q: [...q], ...domain }, 'domain-boundary');
        return p;
      }
      function metric(q) {
        const p = local(q);
        return unwrap(validateLorentzMetric(chart.metricAt(p, parameters), { analyticInverse: chart.inverseMetricAt?.(p, parameters) }));
      }
      function connection(q, policy, warnings) {
        const p = local(q);
        const metricData = metric(p);
        const derivatives = chart.metricDerivativeAt ?
          { values: checkArray(chart.metricDerivativeAt(p, parameters), 4, 'metricDerivativeAt', 3), steps: [], methods: ['analytic'] } :
          differentiate(p, at => metric(at).g, policy);
        let derivativeDifference = null;
        if (!chart.metricDerivativeAt) {
          const half = differentiate(p, at => metric(at).g, { relativeStep: (policy?.relativeStep ?? 1e-5) / 2 });
          const coarse = derivatives.values.flat(2);
          derivativeDifference = Math.max(...half.values.flat(2).map((x, i) => Math.abs(x - coarse[i])));
          if (derivativeDifference > 1e-7 * Math.max(1, ...coarse.map(Math.abs))) warnings.push('limited-metric-derivative-precision');
          if (half.methods.some(method => method !== 'central')) warnings.push('one-sided-metric-derivative');
        }
        if (derivatives.methods.some(x => x === 'forward' || x === 'backward') && !warnings.includes('one-sided-metric-derivative')) {
          warnings.push('one-sided-metric-derivative');
        }
        for (const slice of derivatives.values) {
          const scale = Math.max(1, ...slice.flat().map(Math.abs));
          for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) {
            if (Math.abs(slice[i][j] - slice[j][i]) > 1e-12 * scale) fault('asymmetric-derivative', 'metricDerivativeAt', 'Metric derivative must be symmetric.');
          }
        }
        const engine = createChristoffelEngine({ at: () => metricData }, { derivativeAt: () => derivatives.values });
        return { gamma: engine.at(p), dg: derivatives.values, method: derivatives.methods.join(','), steps: derivatives.steps, derivativeDifference };
      }
      const runtime = Object.freeze({
        id, chartId, modelRevision, unitSystemId, lengthUnitMeters, parameters,
        definition: d, chart, inChart, event, local,
        seconds: tau => finite(coordinateUnits.seconds.fromInternal(tau, lengthUnitMeters), 'proper time in seconds'),
        coordinatesFromDisplay: values => atomic('coordinatesFromDisplay', () =>
          checkArray(values, 4, 'display coordinates').map((v, i) => finite(chart.axes[i].toInternal(v, lengthUnitMeters), chart.axes[i].id))),
        coordinatesToDisplay: values => atomic('coordinatesToDisplay', () =>
          checkArray(values, 4, 'internal coordinates').map((v, i) => finite(chart.axes[i].fromInternal(v, lengthUnitMeters), chart.axes[i].id))),
        at: q => atomic('runtime.at', () => metric(q)),
        connectionAt: (q, policy) => atomic('connectionAt', warnings => connection(q, policy, warnings))
      });
      runtimes.set(chartId, runtime);
      return runtime;
    }
    return inChart(options.chartId ?? d.defaultChartId);
  });
}

export function checkEvent(rt, event) {
  requireValue(event?.spacetimeId === rt.id && event.modelRevision === rt.modelRevision &&
    event.unitSystemId === rt.unitSystemId && event.chartId === rt.chartId, 'event', 'Event belongs to a different runtime/chart.');
  return checkArray(event.q, 4, 'event.q');
}

export function components(rt, event, tangent) {
  checkEvent(rt, event);
  const q = checkEvent(rt, tangent?.baseEvent);
  requireValue(q.every((x, i) => x === event.q[i]), 'tangent', 'Tangent belongs to a different base event.');
  return checkArray(tangent.components, 4, 'components');
}
