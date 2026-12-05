import { minkowskiRuntime } from '../../math/lorentzian/spacetimes/minkowski.js';
import { atomic, unwrap, requireValue } from '../../math/lorentzian/results.js';
import { deriveExperiment, representations } from './selectors.js';

export function createSpacetimeStore() {
  const canonicalRuntime = unwrap(minkowskiRuntime(0));
  const defaults = { initial: [0, 0, 0, 0], speed: 0.6, duration: 5 };
  function build(config, beta, selected, previous) {
    const sameClock = previous && config === previous.config;
    const experiment = sameClock ? previous.experiment : deriveExperiment(canonicalRuntime, config);
    const rt = previous?.beta === beta ? previous.runtime : unwrap(minkowskiRuntime(beta));
    const samples = experiment.moving.samples;
    const canonicalEvent = (selected === 'departure' ? samples[0] : samples.at(-1)).event;
    const frames = representations(rt, experiment, canonicalEvent);
    return {
      spacetimeId: rt.id, modelRevision: rt.modelRevision, runtime: rt, units: rt.unitSystemId, config,
      experiment, observer: experiment.moving.observer, beta, selected, canonicalEvent, frames,
      chartId: previous?.chartId ?? 'cartesian'
    };
  }
  return createLabStore(build(defaults, 0.6, 'arrival'), (state, action) => {
    switch (action.type) {
      case 'experiment':
        return build({ initial: [...action.initial], speed: action.speed, duration: action.duration }, action.beta, state.selected, state);
      case 'boost': return build(state.config, action.beta, state.selected, state);
      case 'select':
        requireValue(['departure', 'arrival'].includes(action.selected), 'event', 'Unknown event.');
        return build(state.config, state.beta, action.selected, state);
      case 'frame':
        requireValue(['cartesian', 'boosted'].includes(action.chartId), 'frame', 'Unknown inertial frame.');
        return { ...state, chartId: action.chartId };
      default: throw new Error('Unknown clock command.');
    }
  });
}

export function createLabStore(initial, reduce) {
  let state = initial;
  const listeners = new Set();
  function update(action) {
    const result = atomic('spacetime experiment', () => reduce(state, action));
    if (result.ok) {
      state = result.value;
      for (const listener of listeners) listener(state, action);
    }
    return result;
  }
  return { getState: () => state, update, subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); } };
}
