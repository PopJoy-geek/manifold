import { FORMULA_SECTIONS, coordinateSections, coordinateInspectorValues, renderFormula } from './formulaPanel.js';

export function bindInspector(root, store, getModel, getCoordinates) {
  const panel = root.querySelector('.inspector');
  const fields = new Map();
  const previousExpressions = new Map();
  for (const section of FORMULA_SECTIONS) {
    section.reference.forEach((expression, index) => {
      renderFormula(panel.querySelector(`[data-reference="${section.id}-${index}"]`), expression);
    });
    for (const key of section.fields) fields.set(key, panel.querySelector(`[data-formula="${key}"]`));
  }
  const status = panel.querySelector('[data-inspector-status]');
  let previousModel;
  let previousRadius;
  let previousChart;
  let initialized = false;
  let frame = 0;
  function update() {
    frame = 0;
    const state = store.getState();
    const model = getModel(state);
    const radius = state.geometry.radius;
    const chart = state.coordinates.chart;
    if (initialized && model === previousModel && radius === previousRadius && chart === previousChart) return;
    if (chart !== previousChart) {
      for (const section of coordinateSections(chart)) {
        const block = panel.querySelector(`[data-math-section="${section.id}"]`);
        section.reference.forEach((expression,index) => renderFormula(block.querySelector(`[data-reference="${section.id}-${index}"]`),expression));
        block.querySelector('.formula-note').textContent = section.note;
        block.querySelector('.math-symbol').textContent = section.symbol;
      }
    }
    previousChart = chart;
    initialized = true;
    previousModel = model;
    previousRadius = radius;
    const values = coordinateInspectorValues(model, radius, chart, getCoordinates(state));
    status.textContent = `${chart === 'spherical' ? 'SPHERICAL' : 'STEREOGRAPHIC'} · ${model ? 'INITIAL POINT · t = 0' : 'SELECT P FOR LOCAL VALUES'}`;
    panel.querySelectorAll('[data-point-values]').forEach((element) => { element.hidden = !model; });
    panel.querySelectorAll('[data-point-empty]').forEach((element) => { element.hidden = Boolean(model); });
    for (const [key, element] of fields) {
      const expression = values[key];
      if (previousExpressions.get(key) === expression) continue;
      if (expression === undefined) element.replaceChildren();
      else renderFormula(element, expression);
      previousExpressions.set(key, expression);
    }
  }
  update();
  // Coalesce input bursts; camera/layer changes do not rebuild KaTeX trees.
  const unsubscribe = store.subscribe(() => {
    if (!frame) frame = requestAnimationFrame(update);
  });
  return () => { unsubscribe(); cancelAnimationFrame(frame); };
}
