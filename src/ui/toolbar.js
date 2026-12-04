import { VECTOR_LIMIT, MAX_DURATION } from '../app/store.js';

export function bindToolbar(root, store, getModel, getCoordinates) {
  const abort = new AbortController();
  const options = { signal: abort.signal };
  const on = (selector, event, listener) => root.querySelectorAll(selector).forEach((element) => element.addEventListener(event, () => listener(element), options));
  on('[data-coordinate-system]', 'change', input => store.dispatch({ type: 'coordinates/chart', chart: input.value }));
  on('[data-visualization]', 'change', input => store.dispatch({ type: 'coordinates/view', view: input.value }));
  on('#radius', 'change', (input) => {
    store.dispatch({ type: 'geometry/radius', radius: input.valueAsNumber });
    input.value = Number(store.getState().geometry.radius.toPrecision(5));
  });
  on('[data-display]', 'change', (input) => store.dispatch({ type: 'display/set', key: input.dataset.display, value: input.checked }));
  on('[data-reset]', 'click', () => store.dispatch({ type: 'view/reset' }));
  on('[data-lab-reset]', 'click', () => store.dispatch({ type: 'lab/reset' }));
  on('[data-clear]', 'click', () => store.dispatch({ type: 'point/clear' }));
  on('[data-zero-vector]', 'click', () => store.dispatch({ type: 'vector/set', thetaDot: 0, phiDot: 0 }));
  on('[data-preset]', 'click', (button) => store.dispatch({ type: 'camera/preset', preset: button.dataset.preset }));
  on('[data-mode]', 'click', (button) => store.dispatch({ type: 'interaction/mode', mode: button.dataset.mode }));
  const form = root.querySelector('[data-point-form]');
  const theta = form.elements.theta;
  const phi = form.elements.phi;
  const stereoForm = root.querySelector('[data-stereo-point-form]');
  stereoForm.addEventListener('submit', event => {
    event.preventDefault();
    store.dispatch({ type: 'point/stereographic', u: stereoForm.elements.u.valueAsNumber, v: stereoForm.elements.v.valueAsNumber });
  }, options);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    store.dispatch({ type: 'point/set', theta: theta.valueAsNumber * Math.PI / 180, phi: phi.valueAsNumber * Math.PI / 180 });
  }, options);
  on('[data-component]', 'change', (input) => {
    const state = store.getState();
    if (state.coordinates.chart === 'stereographic') {
      const components = [...getCoordinates(state).vector];
      components[input.dataset.component === 'thetaDot' ? 0 : 1] = input.valueAsNumber;
      store.dispatch({ type: 'vector/stereographic', uDot: components[0], vDot: components[1] });
    } else store.dispatch({ type: 'vector/set', ...state.vector, [input.dataset.component]: input.valueAsNumber });
    // Rejected edits must not keep displaying an unaccepted mathematical value.
    input.value = state.coordinates.chart === 'stereographic' ? Number(getCoordinates(store.getState()).vector[input.dataset.component === 'thetaDot' ? 0 : 1].toPrecision(5)) : store.getState().vector[input.dataset.component].toFixed(4);
  });
  on('[data-duration]', 'change', (input) => {
    store.dispatch({ type: 'geodesic/set', duration: input.valueAsNumber });
    input.value = store.getState().geodesic.duration;
  });
  on('[data-parallel-angle]', 'change', (input) => {
    store.dispatch({ type: 'parallel/set', angle: input.valueAsNumber * Math.PI / 180 });
    input.value = Number((store.getState().parallel.angle * 180 / Math.PI).toPrecision(5));
  });
  on('[data-parallel-path]', 'change', (input) => store.dispatch({ type: 'parallel/path', path: input.value }));
  const setText = (selector, text) => {
    const element = root.querySelector(selector);
    if (element.textContent !== text) element.textContent = text;
  };
  const update = (state, command = {}) => {
    const model = getModel(state);
    const comparison = getCoordinates(state);
    const stereo = state.coordinates.chart === 'stereographic';
    root.querySelector('[data-coordinate-system]').value = state.coordinates.chart;
    root.querySelector('[data-visualization]').value = state.coordinates.view;
    root.querySelector('[data-view-surfaces]').dataset.view = state.coordinates.view;
    root.querySelector('#viewport').hidden = state.coordinates.view === 'chart';
    root.querySelector('[data-chart-panel]').hidden = state.coordinates.view === 'sphere';
    root.querySelector('.view-presets').hidden = state.coordinates.view === 'chart';
    setText('[data-view-label]', { sphere: '3D VIEW', chart: '2D CHART', split: 'SPLIT VIEW' }[state.coordinates.view]);
    form.hidden = stereo; stereoForm.hidden = !stereo;
    setText('[data-chart-limitation]', stereo ? 'North pole has no finite u,v. South pole is regular in this chart; the existing spherical solver still excludes both poles.' : 'Spherical coordinates have pole singularities and a periodic longitude seam; the sphere is smooth. The 2D panel always shows the stereographic plane.');
    setText('[data-vector-label="0"]', stereo ? 'vᵘ · units/t' : 'vθ · rad/t');
    setText('[data-vector-label="1"]', stereo ? 'vᵛ · units/t' : 'vφ · rad/t');
    setText('[data-vector-help]', stereo ? 'Components in the u,v basis. Converted spherical velocities must remain within ±2 rad/t. Arrow = 0.6 × velocity.' : 'Coordinate components, not unit-basis components. Arrow length = 0.6 × speed.');
    if (comparison && ['point/set','point/stereographic','geometry/radius','coordinates/chart'].includes(command.type)) {
      stereoForm.elements.u.value = Number(comparison.uv[0].toPrecision(7));
      stereoForm.elements.v.value = Number(comparison.uv[1].toPrecision(7));
    }
    root.querySelectorAll('[data-display]').forEach((input) => { input.checked = state.display[input.dataset.display]; });
    root.querySelectorAll('[data-mode]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.mode === state.interaction.mode));
      button.disabled = button.dataset.mode === 'vector'
        ? !state.point
        : button.dataset.mode === 'transport' && (!model || model.speed < 1e-12);
    });
    root.querySelectorAll('[data-component]').forEach((input) => {
      input.disabled = !state.point;
      if (stereo) { input.removeAttribute('min'); input.removeAttribute('max'); }
      else { input.min = -VECTOR_LIMIT; input.max = VECTOR_LIMIT; }
      if (document.activeElement !== input || ['lab/reset','coordinates/chart'].includes(command.type)) input.value = stereo && comparison ? Number(comparison.vector[input.dataset.component === 'thetaDot' ? 0 : 1].toPrecision(5)) : state.vector[input.dataset.component].toFixed(4);
    });
    const duration = root.querySelector('[data-duration]');
    duration.max = MAX_DURATION;
    if (document.activeElement !== duration) duration.value = state.geodesic.duration;
    root.querySelectorAll('[data-clear]').forEach(button => { button.disabled = !state.point; });
    root.querySelector('[data-zero-vector]').disabled = !state.point;
    if (state.point && ['point/set', 'point/stereographic', 'lab/reset'].includes(command.type)) {
      theta.value = (state.point.theta * 180 / Math.PI).toFixed(4);
      phi.value = (state.point.phi * 180 / Math.PI).toFixed(4);
    }
    if (command.type === 'lab/reset') {
      theta.value = 60; phi.value = 305;
      stereoForm.elements.u.value = 1; stereoForm.elements.v.value = 0;
    }
    setText('[data-camera-status]', state.camera.status);
    setText('[data-hand-status]', state.interaction.handTracking);
    setText('[data-gesture]', state.interaction.gesture);
    setText('[data-selected]', state.interaction.selectedObject);
    setText('[data-interaction-message]', state.interaction.message);
    setText('[data-point-status]', state.point ? 'SELECTED' : 'NOT SELECTED');
    setText('[data-speed]', model ? `Speed: ${model.speed.toFixed(4)} units/t` : 'Select P to define a vector.');
    let status = 'Select P to trace a geodesic.';
    let detail = '';
    if (model) {
      const path = model.trajectory;
      status = path.status === 'completed' ? (model.speed === 0 ? 'Stationary · zero velocity' : state.geodesic.duration === 0 ? 'Initial point only · duration 0' : `Completed · ${path.diagnostics.steps} steps`) : `Stopped · ${path.status}`;
      detail = path.status === 'completed' ? `t = ${path.diagnostics.integratedDuration.toFixed(3)}. Relative speed² drift: ${path.diagnostics.maxRelativeSpeedSquaredDrift.toExponential(1)}.` : `t = ${path.diagnostics.integratedDuration.toFixed(3)} / ${state.geodesic.duration}. ${path.message}`;
    }
    setText('[data-solver-status]', status);
    setText('[data-solver-detail]', detail);
    root.querySelector('[data-solver-status]').dataset.warning = String(Boolean(model && model.trajectory.status !== 'completed'));
    const parallelAngle = root.querySelector('[data-parallel-angle]');
    parallelAngle.disabled = !model || model.speed < 1e-12;
    if (document.activeElement !== parallelAngle) parallelAngle.value = Number((state.parallel.angle * 180 / Math.PI).toPrecision(5));
    root.querySelector('[data-parallel-path]').value = state.parallel.path;
    let transportStatus = 'Select P and a nonzero tangent to transport.';
    let transportDetail = '';
    if (model?.parallelTransport) {
      const transport = model.parallelTransport;
      transportStatus = transport.status === 'completed'
        ? (transport.closed ? `Closed path · holonomy ${transport.holonomyDegrees.toFixed(3)}°` : 'Path completed · open endpoint')
        : `Stopped · ${transport.status}`;
      const charts = [...new Set(transport.chartIds)].map((id) => id === 'north' ? 'N₁' : 'N₂').join(' → ');
      transportDetail = `${state.parallel.path === 'latitude' ? 'Latitude loop' : 'Geodesic path'} · charts: ${charts} · ${transport.samples.length} accepted samples · length ${transport.pathLength.toFixed(4)}.`;
      if (transport.closed) {
        transportDetail += ` Closure error ${transport.closureDistance.toExponential(1)}.`;
      } else {
        transportDetail += ` Endpoint mismatch ${transport.closureDistance.toFixed(4)}; holonomy is defined only for closed paths.`;
      }
    }
    setText('[data-transport-status]', transportStatus);
    setText('[data-transport-detail]', transportDetail);
    root.querySelector('[data-transport-status]').dataset.warning = String(Boolean(
      model?.parallelTransport && model.parallelTransport.status !== 'completed',
    ));
    const radiusInput = root.querySelector('#radius');
    if (document.activeElement !== radiusInput || command.source === 'hand' || command.type === 'lab/reset') radiusInput.value = Number(state.geometry.radius.toPrecision(5));
    setText('[data-radius-legend]', `R = ${Number(state.geometry.radius.toPrecision(5))}`);
    root.querySelector('[data-grid-legend]').hidden = !state.display.grid;
    root.querySelector('[data-point-legend]').hidden = !model;
    root.querySelector('[data-vector-legend]').hidden = !model || !state.display.tangentVector;
    root.querySelector('[data-parallel-legend]').hidden = !model?.parallelTransport || !state.display.parallel;
    root.querySelector('[data-path-legend]').hidden = !model || !state.display.geodesic || model.speed === 0 || model.trajectory.samples.length < 2;
  };
  update(store.getState());
  const unsubscribe = store.subscribe(update);
  return () => { abort.abort(); unsubscribe(); };
}
