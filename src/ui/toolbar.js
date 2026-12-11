import {geometryText} from './geometryLanguage.js';
import { VECTOR_LIMIT, MAX_DURATION } from '../app/store.js';
import { getManifoldDefinition } from '../math/manifolds/index.js';

export function transportStatusCopy(transport, path) {
  if (!transport) return { status: 'Select P and a nonzero tangent to transport.', detail: '', warning: false };
  const charts = [...new Set(transport.chartIds)].map((id) =>
    id === 'north' ? 'N₁' : id === 'south' ? 'N₂' : id).join(' → ');
  const sourcePartial = transport.sourcePathStatus && transport.sourcePathStatus !== 'completed';
  const holonomyAvailable = transport.holonomyCompleted !== false
    && Number.isFinite(transport.holonomyAngle)
    && Number.isFinite(transport.holonomyDegrees);
  let status;
  if (transport.transportStatus !== 'completed') {
    status = `Transport stopped · ${transport.transportStatus}`;
    if (sourcePartial) status += ` · source ${transport.sourcePathStatus}`;
  } else if (sourcePartial) {
    status = `Transport solved over partial source · ${transport.sourcePathStatus}`;
  } else if (transport.closed && !holonomyAvailable) {
    status = `Closed path · holonomy unavailable · ${transport.holonomyStatus ?? 'incomplete'}`;
  } else {
    status = transport.closed && holonomyAvailable
      ? `Closed path · holonomy ${transport.holonomyDegrees.toFixed(3)}°`
      : 'Path completed · open endpoint';
  }
  const formatDiagnostic = (value, digits = 3) =>
    value === null || value === undefined ? 'n/a' : Number(value).toFixed(digits);
  const pathLabel = {
    geodesic: 'Geodesic path',
    latitude: 'Latitude Circle',
    equator: 'Equator Loop',
    octant: 'Spherical Octant Triangle',
    'octant-reverse': 'Reversed Octant Triangle',
    drawn: 'Drawn path',
  }[path] ?? path;
  let detail = `${pathLabel} · charts: ${charts}.`;
  detail += ` norm ${formatDiagnostic(transport.initialMetricNorm, 6)} → ${formatDiagnostic(transport.finalMetricNorm, 6)};`;
  detail += ` norm² ${formatDiagnostic(transport.initialNormSquared, 6)} → ${formatDiagnostic(transport.finalNormSquared, 6)};`;
  detail += ` max |Δnorm²| ${transport.maxAbsoluteNormDrift?.toExponential(2) ?? 'n/a'};`;
  detail += ` relative drift ${transport.relativeNormDrift?.toExponential(2) ?? 'n/a'};`;
  detail += ` tangency residual ${transport.maxTangencyResidual?.toExponential(2) ?? 'n/a'};`;
  detail += ` ${transport.acceptedSamples ?? transport.samples.length} accepted samples; length ${transport.pathLength.toFixed(4)}.`;
  detail += ` Source: ${transport.sourcePathStatus ?? 'completed'}.`;
  if (sourcePartial && transport.sourcePathMessage) detail += ` ${transport.sourcePathMessage}`;
  if (transport.closed) {
    if (transport.signedArea !== null && transport.signedArea !== undefined) {
      detail += ` Signed area ${formatDiagnostic(transport.signedArea, 6)};`;
      detail += ` Ω ${formatDiagnostic(transport.solidAngle, 6)};`;
      detail += ` area/R² ${formatDiagnostic(transport.areaOverRadiusSquared, 6)};`;
    }
    detail += ` holonomy ${formatDiagnostic(transport.holonomyAngle, 6)} rad;`;
    if (transport.holonomyDifferenceModuloTwoPi !== null) {
      detail += ` Δ mod 2π ${formatDiagnostic(transport.holonomyDifferenceModuloTwoPi, 3)}.`;
    }
    detail += ` Closure error ${transport.closureDistance.toExponential(1)}.`;
  } else {
    detail += ` Endpoint mismatch ${transport.closureDistance.toFixed(4)}; holonomy is defined only for closed paths.`;
  }
  return {
    status,
    detail,
    warning: !transport.completed || (transport.closed && !holonomyAvailable),
  };
}

export function selectParallelPath(store, path) {
  const state = store.getState();
  if (['octant', 'octant-reverse'].includes(path)) {
    store.dispatch({ type: 'point/set', theta: Math.PI / 2, phi: 0 });
  } else if (path === 'equator') {
    store.dispatch({ type: 'point/set', theta: Math.PI / 2, phi: state.point?.phi ?? 0 });
  }
  store.dispatch({ type: 'parallel/path', path });
}

export function bindToolbar(root, store, getModel, getCoordinates, language) {
  const abort = new AbortController();
  const options = { signal: abort.signal };
  const on = (selector, event, listener) => root.querySelectorAll(selector).forEach((element) => element.addEventListener(event, () => listener(element), options));
  on('[data-coordinate-system]', 'change', input => store.dispatch({ type: 'coordinates/chart', chart: input.value }));
  on('[data-visualization]', 'change', input => store.dispatch({ type: 'coordinates/view', view: input.value }));
  on('[data-manifold-select]', 'change', input => store.dispatch({ type: 'manifold/select', id: input.value }));
  on('#radius', 'change', (input) => {
    if (store.getState().manifoldId === 'sphere') {
      store.dispatch({ type: 'geometry/radius', radius: input.valueAsNumber });
    } else {
      store.dispatch({ type: 'geometry/parameter', key: 'radius', value: input.valueAsNumber });
    }
    input.value = Number((store.getState().geometry.radius ?? store.getState().geometry.parameters.radius).toPrecision(5));
  });
  on('#shapeParameter', 'change', (input) => {
    store.dispatch({ type: 'geometry/parameter', key: 'a', value: input.valueAsNumber });
    input.value = Number(store.getState().geometry.parameters.a.toPrecision(5));
  });
  on('#torusR', 'change', (input) => {
    store.dispatch({ type: 'geometry/parameter', key: 'R', value: input.valueAsNumber });
    input.value = Number(store.getState().geometry.parameters.R.toPrecision(5));
  });
  on('#torusr', 'change', (input) => {
    store.dispatch({ type: 'geometry/parameter', key: 'r', value: input.valueAsNumber });
    input.value = Number(store.getState().geometry.parameters.r.toPrecision(5));
  });
  on('[data-manifold-height]', 'change', (input) => {
    store.dispatch({ type: 'geometry/parameter', key: 'height', value: input.valueAsNumber });
    input.value = Number(store.getState().geometry.parameters.height.toPrecision(5));
  });
  on('[data-surface-field]','change',input=>store.dispatch({type:'surface/field',value:input.value}));
  on('[data-display]', 'change', (input) => store.dispatch({ type: 'display/set', key: input.dataset.display, value: input.checked }));
  on('[data-reset]', 'click', () => store.dispatch({ type: 'view/reset' }));
  on('[data-lab-reset]', 'click', () => store.dispatch({ type: 'lab/reset' }));
  on('[data-clear]', 'click', () => store.dispatch({ type: 'point/clear' }));
  on('[data-zero-vector]', 'click', () => store.dispatch({ type: 'vector/zero' }));
  on('[data-preset]', 'click', (button) => store.dispatch({ type: 'camera/preset', preset: button.dataset.preset }));
  on('[data-mode]', 'click', (button) => store.dispatch({ type: 'interaction/mode', mode: button.dataset.mode }));
  const form = root.querySelector('[data-point-form]');
  const theta = form.elements.theta;
  const phi = form.elements.phi;
  const stereoForm = root.querySelector('[data-stereo-point-form]');
  const genericPointForm = root.querySelector('[data-generic-point-form]');
  stereoForm.addEventListener('submit', event => {
    event.preventDefault();
    store.dispatch({ type: 'point/stereographic', u: stereoForm.elements.u.valueAsNumber, v: stereoForm.elements.v.valueAsNumber });
  }, options);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    store.dispatch({ type: 'point/set', theta: theta.valueAsNumber * Math.PI / 180, phi: phi.valueAsNumber * Math.PI / 180 });
  }, options);
  genericPointForm.addEventListener('submit', (event) => {
    event.preventDefault();
    store.dispatch({
      type: 'point/coordinates',
      coordinates: [
        genericPointForm.elements.coordinate0.valueAsNumber,
        genericPointForm.elements.coordinate1.valueAsNumber,
      ],
    });
  }, options);
  on('[data-component]', 'change', (input) => {
    const state = store.getState();
    if (state.manifoldId !== 'sphere') {
      const components = [...state.vector.components];
      components[input.dataset.component === 'thetaDot' ? 0 : 1] = input.valueAsNumber;
      store.dispatch({ type: 'vector/components', components });
    } else if (state.coordinates.chart === 'stereographic') {
      const components = [...getCoordinates(state).vector];
      components[input.dataset.component === 'thetaDot' ? 0 : 1] = input.valueAsNumber;
      store.dispatch({ type: 'vector/stereographic', uDot: components[0], vDot: components[1] });
    } else store.dispatch({ type: 'vector/set', ...state.vector, [input.dataset.component]: input.valueAsNumber });
    // Rejected edits must not keep displaying an unaccepted mathematical value.
    input.value = state.manifoldId !== 'sphere'
      ? store.getState().vector.components[input.dataset.component === 'thetaDot' ? 0 : 1].toFixed(4)
      : state.coordinates.chart === 'stereographic'
        ? Number(getCoordinates(store.getState()).vector[input.dataset.component === 'thetaDot' ? 0 : 1].toPrecision(5))
        : store.getState().vector[input.dataset.component].toFixed(4);
  });
  on('[data-duration]', 'change', (input) => {
    store.dispatch({ type: 'geodesic/set', duration: input.valueAsNumber });
    input.value = store.getState().geodesic.duration;
  });
  on('[data-parallel-angle]', 'change', (input) => {
    store.dispatch({ type: 'parallel/set', angle: input.valueAsNumber * Math.PI / 180 });
    input.value = Number((store.getState().parallel.angle * 180 / Math.PI).toPrecision(5));
  });
  // Capture the requested path before resetting P. The synchronous point
  // update rerenders the select and would otherwise overwrite input.value.
  on('[data-parallel-path]', 'change', (input) => selectParallelPath(store, input.value));
  on('[data-path-finish]', 'click', () => store.dispatch({ type: 'path/finish' }));
  on('[data-path-close]', 'click', () => store.dispatch({ type: 'path/close' }));
  on('[data-path-clear]', 'click', () => store.dispatch({ type: 'path/clear' }));
  const setText = (selector, text) => {
    const element = root.querySelector(selector);
    text=geometryText(text,language);
    if (element.textContent !== text) element.textContent = text;
  };
  const update = (state, command = {}) => {
    const model = getModel(state);
    const definition = getManifoldDefinition(state.manifoldId);
    const sphere = state.manifoldId === 'sphere';
    const comparison = sphere ? getCoordinates(state) : null;
    const stereo = sphere && state.coordinates.chart === 'stereographic';
    root.querySelector('[data-manifold-select]').value = state.manifoldId;
    setText('[data-manifold-symbol]', {
      sphere: 'S²',
      plane: 'E²',
      cylinder: 'S¹ × ℝ',
      saddle: 'z = (u² − v²) / 2a',
      torus: 'T²',
    }[state.manifoldId]);
    const title=language?.get()==='zh'?definition.name.zh:definition.name.en;
    setText('[data-manifold-name]', title);
    setText('[data-manifold-description]', {
      sphere: 'Round sphere · S²',
      plane: 'Euclidean plane · E²',
      cylinder: 'Flat cylinder · S¹ × ℝ',
      saddle: 'Hyperbolic paraboloid · K < 0',
      torus: 'Ring torus · T²',
    }[state.manifoldId]);
    setText('[data-workspace-title]', language?.get()==='zh'?title+'实验区':title+' workspace');
    setText('[data-scene-eyebrow]', `GEOMETRY / ${definition.name.en.toUpperCase()}`);
    const heroTitle=root.querySelector('[data-scene-title]');
    const hero=language?.get()==='zh'?title:{
      sphere: 'The sphere<span>.</span>',
      plane: 'The plane<span>.</span>',
      cylinder: 'The cylinder<span>.</span>',
      saddle: 'The saddle<span>.</span>',
      torus: 'The torus<span>.</span>',
    }[state.manifoldId];
    if(heroTitle.innerHTML!==hero)heroTitle.innerHTML=hero;
    setText('[data-scene-description]', sphere
      ? 'Select a point. Follow its direction.'
      : 'Select a point from the surface or coordinate form.');
    root.querySelectorAll('[data-sphere-controls]').forEach((element) => {
      element.hidden = !sphere;
    });
    genericPointForm.hidden = sphere;
    root.querySelector('[data-coordinate-system-control]').hidden = !sphere;
    root.querySelector('[data-visualization-control]').hidden = !sphere;
    root.querySelector('[data-chart-panel]').hidden = !sphere || state.coordinates.view === 'sphere';
    root.querySelector('.transformation-panel').hidden = !sphere;
    const radiusControls = root.querySelectorAll('[data-radius-control]');
    radiusControls.forEach((element) => { element.hidden = !['sphere', 'cylinder'].includes(state.manifoldId); });
    const shapeControls = root.querySelectorAll('[data-shape-control]');
    shapeControls.forEach((element) => { element.hidden = state.manifoldId !== 'saddle'; });
    const torusControls = root.querySelectorAll('[data-torus-control]');
    torusControls.forEach((element) => { element.hidden = state.manifoldId !== 'torus'; });
    const heightControls = root.querySelectorAll('[data-height-control]');
    heightControls.forEach((element) => { element.hidden = state.manifoldId !== 'cylinder'; });
    const radiusSpec = definition.parameterDefinitions.find((item) => item.id === 'radius');
    if (radiusSpec) {
      const radiusInput = root.querySelector('#radius');
      radiusInput.min = radiusSpec.min;
      radiusInput.max = radiusSpec.max;
      setText('[data-radius-range]', `${radiusSpec.min}–${radiusSpec.max}`);
    }
    const shapeSpec = definition.parameterDefinitions.find((item) => item.id === 'a');
    if (shapeSpec) {
      const shapeInput = root.querySelector('#shapeParameter');
      shapeInput.min = shapeSpec.min;
      shapeInput.max = shapeSpec.max;
      setText('[data-shape-range]', `${shapeSpec.min}–${shapeSpec.max}`);
    }
    const torusSpecs = {
      R: definition.parameterDefinitions.find((item) => item.id === 'R'),
      r: definition.parameterDefinitions.find((item) => item.id === 'r'),
    };
    if (torusSpecs.R && torusSpecs.r) {
      const torusR = root.querySelector('#torusR');
      const torusr = root.querySelector('#torusr');
      torusR.min = torusSpecs.R.min;
      torusR.max = torusSpecs.R.max;
      torusr.min = torusSpecs.r.min;
      torusr.max = torusSpecs.r.max;
      setText('[data-torus-range]', `R > r > 0`);
    }
    if (state.manifoldId === 'cylinder') {
      const heightInput = root.querySelector('[data-manifold-height]');
      if (document.activeElement !== heightInput) heightInput.value = state.geometry.parameters.height;
    }
    root.querySelector('[data-coordinate-system]').value = state.coordinates.chart;
    root.querySelector('[data-visualization]').value = state.coordinates.view;
    root.querySelector('[data-view-surfaces]').dataset.view = state.coordinates.view;
    root.querySelector('#viewport').hidden = sphere && state.coordinates.view === 'chart';
    root.querySelector('.view-presets').hidden = sphere && state.coordinates.view === 'chart';
    setText('[data-view-label]', sphere
      ? { sphere: '3D VIEW', chart: '2D CHART', split: 'SPLIT VIEW' }[state.coordinates.view]
      : 'SURFACE VIEW');
    form.hidden = !sphere || stereo; stereoForm.hidden = !sphere || !stereo;
    setText('[data-chart-limitation]', stereo ? 'North pole has no finite u,v. South pole is regular in this chart; the existing spherical solver still excludes both poles.' : 'Spherical coordinates have pole singularities and a periodic longitude seam; the sphere is smooth. The 2D panel always shows the stereographic plane.');
    setText('[data-vector-label="0"]', stereo
      ? 'vᵘ · units/t'
      : state.manifoldId === 'plane' ? 'vx · units/t'
        : state.manifoldId === 'cylinder' ? 'vθ · rad/t' : 'vu · units/t');
    setText('[data-vector-label="1"]', stereo
      ? 'vᵛ · units/t'
      : state.manifoldId === 'plane' ? 'vy · units/t'
        : state.manifoldId === 'cylinder' ? 'vz · units/t' : 'vv · units/t');
    setText('[data-vector-help]', stereo ? 'Components in the u,v basis. Converted spherical velocities must remain within ±2 rad/t. Arrow = 0.6 × velocity.' : 'Coordinate components, not unit-basis components. Arrow length = 0.6 × speed.');
    if (comparison && ['toolbar/mount','point/set','point/stereographic','geometry/radius','coordinates/chart'].includes(command.type)) {
      stereoForm.elements.u.value = Number(comparison.uv[0].toPrecision(7));
      stereoForm.elements.v.value = Number(comparison.uv[1].toPrecision(7));
    }
    root.querySelector('[data-surface-field]').value=state.surfaceField;root.querySelector('[data-surface-scale]').hidden=state.surfaceField==='off';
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
      if (document.activeElement !== input || ['lab/reset','coordinates/chart','manifold/select'].includes(command.type)) {
        input.value = sphere
          ? stereo && comparison
            ? Number(comparison.vector[input.dataset.component === 'thetaDot' ? 0 : 1].toPrecision(5))
            : state.vector[input.dataset.component].toFixed(4)
          : state.vector.components[input.dataset.component === 'thetaDot' ? 0 : 1].toFixed(4);
      }
    });
    const duration = root.querySelector('[data-duration]');
    duration.max = MAX_DURATION;
    if (document.activeElement !== duration) duration.value = state.geodesic.duration;
    root.querySelectorAll('[data-clear]').forEach(button => { button.disabled = !state.point; });
    root.querySelector('[data-zero-vector]').disabled = !state.point;
    if (sphere && state.point && ['toolbar/mount','point/set', 'point/stereographic', 'lab/reset'].includes(command.type)) {
      theta.value = (state.point.theta * 180 / Math.PI).toFixed(4);
      phi.value = (state.point.phi * 180 / Math.PI).toFixed(4);
    }
    if (!sphere && state.point && ['toolbar/mount','point/coordinates', 'lab/reset'].includes(command.type)) {
      genericPointForm.elements.coordinate0.value = state.point.coordinates[0];
      genericPointForm.elements.coordinate1.value = state.point.coordinates[1];
    }
    const genericLabels = state.manifoldId === 'plane' ? ['x', 'y']
      : state.manifoldId === 'cylinder' ? ['θ · rad', 'z'] : ['u', 'v'];
    root.querySelectorAll('[data-generic-coordinate-label]').forEach((element, index) => {
      element.textContent = genericLabels[index];
    });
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
      detail = path.status === 'completed' ? `t = ${path.diagnostics.integratedDuration.toFixed(3)}. Relative speed² drift: ${path.diagnostics.maxRelativeSpeedSquaredDrift?.toExponential(1) ?? 'n/a'}.` : `t = ${path.diagnostics.integratedDuration.toFixed(3)} / ${state.geodesic.duration}. ${path.message}`;
    }
    setText('[data-solver-status]', status);
    setText('[data-solver-detail]', detail);
    root.querySelector('[data-solver-status]').dataset.warning = String(Boolean(model && model.trajectory.status !== 'completed'));
    const parallelAngle = root.querySelector('[data-parallel-angle]');
    parallelAngle.disabled = !model || model.speed < 1e-12;
    if (document.activeElement !== parallelAngle) parallelAngle.value = Number((state.parallel.angle * 180 / Math.PI).toPrecision(5));
    root.querySelector('[data-parallel-path]').value = state.parallel.path;
    const transportCopy = model?.parallelTransport
      ? transportStatusCopy(model.parallelTransport, state.parallel.path)
      : state.parallel.path === 'drawn'
        ? { status: 'Finish or close the drawn path to transport.', detail: `${state.drawnPath.points.length} captured ${sphere ? 'sphere' : 'surface'} positions.`, warning: false }
        : transportStatusCopy(null, state.parallel.path);
    setText('[data-transport-status]', transportCopy.status);
    setText('[data-transport-detail]', transportCopy.detail);
    root.querySelector('[data-transport-status]').dataset.warning = String(transportCopy.warning);
    const pathPoints = state.drawnPath.points.length;
    root.querySelector('[data-path-finish]').disabled = pathPoints < 2 || state.drawnPath.status === 'finished';
    root.querySelector('[data-path-close]').disabled = pathPoints < 3 || state.drawnPath.status === 'finished';
    root.querySelector('[data-path-clear]').disabled = pathPoints === 0;
    setText('[data-drawn-path-status]', pathPoints
      ? `${state.drawnPath.status} · ${pathPoints} ${sphere ? 'sphere' : 'surface'} positions${state.drawnPath.closed ? ' · closed' : ''}`
      : `No drawn path. Choose Draw Path and drag on the ${sphere ? 'sphere' : 'surface'}.`);
    const radiusInput = root.querySelector('#radius');
    const radiusValue = state.geometry.radius ?? state.geometry.parameters.radius ?? 1;
    if (document.activeElement !== radiusInput || command.source === 'hand' || command.type === 'lab/reset') radiusInput.value = Number(radiusValue.toPrecision(5));
    const shapeInput = root.querySelector('#shapeParameter');
    const shapeValue = state.geometry.parameters.a ?? 1;
    if (document.activeElement !== shapeInput || command.source === 'hand' || command.type === 'lab/reset') {
      shapeInput.value = Number(shapeValue.toPrecision(5));
    }
    const torusRInput = root.querySelector('#torusR');
    const torusrInput = root.querySelector('#torusr');
    if (document.activeElement !== torusRInput || command.type === 'lab/reset') {
      torusRInput.value = Number((state.geometry.parameters.R ?? 2).toPrecision(5));
    }
    if (document.activeElement !== torusrInput || command.type === 'lab/reset') {
      torusrInput.value = Number((state.geometry.parameters.r ?? 0.75).toPrecision(5));
    }
    setText('[data-radius-legend]', state.manifoldId === 'cylinder'
      ? `R = ${Number(radiusValue.toPrecision(5))}`
      : state.manifoldId === 'plane' ? 'E²'
        : state.manifoldId === 'saddle' ? `a = ${Number(shapeValue.toPrecision(5))}`
          : state.manifoldId === 'torus' ? `R = ${Number((state.geometry.parameters.R ?? 2).toPrecision(5))}, r = ${Number((state.geometry.parameters.r ?? 0.75).toPrecision(5))}`
            : `R = ${Number(radiusValue.toPrecision(5))}`);
    root.querySelector('[data-grid-legend]').hidden = !state.display.grid;
    root.querySelector('[data-point-legend]').hidden = !model;
    root.querySelector('[data-vector-legend]').hidden = !model || !state.display.tangentVector;
    root.querySelector('[data-parallel-legend]').hidden = !model?.parallelTransport || !state.display.parallel;
    root.querySelector('[data-path-legend]').hidden = !model || !state.display.geodesic || model.speed === 0 || model.trajectory.samples.length < 2;
    root.querySelectorAll('[data-parallel-path] option').forEach((option) => {
      option.hidden = !sphere && !['geodesic', 'drawn'].includes(option.value);
    });
  };
  update(store.getState(),{type:'toolbar/mount'});
  root.ownerDocument?.defaultView?.addEventListener('manifold-language',()=>update(store.getState()),options);
  const unsubscribe = store.subscribe(update);
  return () => { abort.abort(); unsubscribe(); };
}
