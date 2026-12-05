import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import {
  FORMULA_OPTIONS,
  FORMULA_SECTIONS,
  formatNumber,
  genericManifoldInspectorValues,
  inspectorValues,
  manifoldFormulaSections,
} from '../src/ui/formulaPanel.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';

function experiment(theta = Math.PI / 3, phi = 0.4) {
  const store = createStore();
  const select = createModelSelector();
  store.dispatch({ type: 'point/set', theta, phi });
  return { store, select };
}

test('every reference and live expression renders strict KaTeX with accessible MathML', () => {
  const expressions = FORMULA_SECTIONS.flatMap((section) => section.reference);
  expressions.push(...Object.values(inspectorValues(null, 1)));
  for (const theta of [1.1e-6, Math.PI / 3, Math.PI / 2, Math.PI - 1.1e-6]) {
    const { store, select } = experiment(theta);
    expressions.push(...Object.values(inspectorValues(select(store.getState()), 1)));
  }
  for (const expression of expressions) {
    const html = katex.renderToString(expression, FORMULA_OPTIONS);
    assert.match(html, /<math /);
    assert.match(html, /class="katex-html"/);
    assert.doesNotMatch(html, /katex-error|NaN|Infinity/);
  }
});

test('no selected point exposes only real global curvature, and clearing removes local values', () => {
  assert.deepEqual(Object.keys(inspectorValues(null, 2)), ['curvature']);
  assert.match(inspectorValues(null, 2).curvature, /0\.25/);
  const { store, select } = experiment();
  assert.ok(inspectorValues(select(store.getState()), 1).metric);
  store.dispatch({ type: 'point/clear' });
  assert.deepEqual(Object.keys(inspectorValues(select(store.getState()), 1)), ['curvature']);
});

test('displayed metric, inverse and connection agree with known values at colatitude pi/3', () => {
  const { store, select } = experiment();
  const model = select(store.getState());
  const values = inspectorValues(model, 1);
  assert.match(values.metric, /1&0\\\\0&0\.75/);
  assert.match(values.inverse, /1&0\\\\0&1\.3333/);
  assert.match(values.gammaTheta, /-0\.43301/);
  assert.match(values.gammaPhi, /0\.57735/);
  assert.ok(Math.abs(model.initialAcceleration[0] - Math.sqrt(3) / 4 * 0.65 ** 2) < 1e-14);
  assert.ok(Math.abs(model.initialAcceleration[1] + 2 / Math.sqrt(3) * 0.35 * 0.65) < 1e-14);
});

test('point and vector edits update only their dependent values; duration does not change initial acceleration', () => {
  const { store, select } = experiment();
  const first = inspectorValues(select(store.getState()), 1);
  store.dispatch({ type: 'vector/set', thetaDot: 0, phiDot: 0 });
  const stationary = inspectorValues(select(store.getState()), 1);
  assert.equal(stationary.metric, first.metric);
  assert.equal(stationary.gammaTheta, first.gammaTheta);
  assert.notEqual(stationary.velocity, first.velocity);
  assert.deepEqual(select(store.getState()).initialAcceleration.map((v) => v === 0), [true, true]);
  store.dispatch({ type: 'geodesic/set', duration: 0 });
  assert.deepEqual(inspectorValues(select(store.getState()), 1), stationary);
  store.dispatch({ type: 'point/set', theta: 0.5, phi: 0.4 });
  assert.notEqual(inspectorValues(select(store.getState()), 1).metric, stationary.metric);
});

test('formatting preserves tiny nonzero values and large near-pole terms without negative zero', () => {
  assert.equal(formatNumber(-0), '0');
  assert.equal(formatNumber(1 / 3), '0.33333');
  assert.equal(formatNumber(1e-12), String.raw`1\times 10^{-12}`);
  assert.equal(formatNumber(-1e12), String.raw`-1\times 10^{12}`);
  for (const value of [NaN, Infinity, -Infinity]) assert.throws(() => formatNumber(value), RangeError);
});

test('plane, cylinder, Saddle and Torus inspector formulas and live values render from shared manifold data', () => {
  for (const manifoldId of ['plane', 'cylinder', 'saddle', 'torus']) {
    const store = createStore();
    store.dispatch({ type: 'manifold/select', id: manifoldId });
    store.dispatch({ type: 'point/coordinates', coordinates: manifoldId === 'plane' ? [0.3, -0.2] : manifoldId === 'cylinder' ? [1.2, 0.4] : manifoldId === 'saddle' ? [1.2, -0.8] : [0.4, 1.1] });
    const model = createModelSelector()(store.getState());
    const expressions = [
      ...manifoldFormulaSections(manifoldId).flatMap((section) => section.reference),
      ...Object.values(genericManifoldInspectorValues(model)),
    ].filter(Boolean);
    for (const expression of expressions) {
      const html = katex.renderToString(expression, FORMULA_OPTIONS);
      assert.match(html, /<math /);
      assert.doesNotMatch(html, /NaN|Infinity|katex-error/);
    }
  }
});
