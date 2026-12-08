import {geometryText} from './geometryLanguage.js';
import {
  FORMULA_SECTIONS,
  coordinateSections,
  coordinateInspectorValues,
  genericManifoldInspectorValues,
  manifoldFormulaSections,
  renderFormula,
} from './formulaPanel.js';

export function bindInspector(root, store, getModel, getCoordinates, language) {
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
  let previousManifold,previousLanguage;
  let initialized = false;
  let frame = 0;
  function update() {
    frame = 0;
    const state = store.getState();
    const model = getModel(state);
    const radius = state.geometry.radius;
    const chart = state.coordinates.chart;
    const locale=language?.get();
    if (initialized && previousLanguage===locale && model === previousModel && radius === previousRadius && chart === previousChart && state.manifoldId === previousManifold) return;
    if (previousLanguage!==locale || chart !== previousChart || state.manifoldId !== previousManifold) {
      const sections = state.manifoldId === 'sphere'
        ? coordinateSections(chart)
        : manifoldFormulaSections(state.manifoldId);
      for (const section of sections) {
        const block = panel.querySelector(`[data-math-section="${section.id}"]`);
        const references = block.querySelector('.formula-reference');
        references.querySelectorAll('[data-reference]').forEach((row) => {
          const index = Number(row.dataset.reference.split('-').at(-1));
          if (index >= section.reference.length) row.remove();
        });
        section.reference.forEach((expression,index) => {
          let row = block.querySelector(`[data-reference="${section.id}-${index}"]`);
          if (!row) {
            row = document.createElement('div');
            row.className = 'formula-row';
            row.dataset.reference = `${section.id}-${index}`;
            row.tabIndex = 0;
            references.append(row);
          }
          renderFormula(row, expression);
        });
        block.querySelector('.formula-note').textContent = geometryText(section.note,language);
        block.querySelector('.math-symbol').textContent = section.symbol;
        block.querySelector('h3').textContent = geometryText(section.title,language);
      }
    }
    previousLanguage=locale;previousManifold = state.manifoldId;
    previousChart = chart;
    initialized = true;
    previousModel = model;
    previousRadius = radius;
    const genericValues = state.manifoldId === 'sphere' ? null : genericManifoldInspectorValues(model);
    const values = state.manifoldId === 'sphere'
      ? coordinateInspectorValues(model, radius, chart, getCoordinates(state))
      : { curvature: genericValues.curvature ?? '\\text{Select P to evaluate curvature}' , ...genericValues };
    status.textContent = state.manifoldId === 'sphere'
      ? `${chart === 'spherical' ? 'SPHERICAL' : 'STEREOGRAPHIC'} · ${model ? 'INITIAL POINT · t = 0' : 'SELECT P FOR LOCAL VALUES'}`
      : `${state.manifoldId.toUpperCase()} · ${model ? 'INITIAL POINT · t = 0' : 'SELECT P FOR LOCAL VALUES'}`;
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
  const win=root.ownerDocument?.defaultView;win?.addEventListener('manifold-language',update);
  return () => { win?.removeEventListener('manifold-language',update);unsubscribe(); cancelAnimationFrame(frame); };
}
