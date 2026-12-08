import { atomic, fault, four, largest, positive, requireValue, unwrap } from './results.js';
import { classifyTangent } from './causal.js';
import { components } from './registry.js';
import { gram } from './metric.js';

function observer(rt, event, U) {
  const causal = unwrap(classifyTangent(rt, event, U));
  requireValue(causal.kind === 'timelike' && causal.orientation === 'future', 'observer', 'Expected a future timelike observer.');
  return causal.normSquared;
}

export function normalizeObserver(rt, event, U) {
  return atomic('normalizeObserver', () => {
    const scale = 1 / Math.sqrt(-observer(rt, event, U));
    return { U: { baseEvent: rt.event(event.q), components: U.components.map(x => x * scale) }, scale };
  });
}

function verify(rt, event, frame, tolerances = {}) {
  const tolerance = positive(tolerances.frame ?? 1e-10, 'frame tolerance');
  const norm = observer(rt, event, frame.U);
  const { g } = unwrap(rt.at(event.q));
  const axes = [frame.e1, frame.e2, frame.e3].map(axis => components(rt, event, axis));
  const diagnostics = {
    timelikeNormalizationResidual: Math.abs(norm + 1),
    orthogonalityResidual: largest(axes.map(axis => gram(g, frame.U.components, axis))),
    spatialOrthonormalityResidual: largest(axes.flatMap((axis, i) => axes.map((other, j) => gram(g, axis, other) - Number(i === j)))),
    orientationStatus: 'future', numericalWarnings: [], tolerances: { ...tolerances, frame: tolerance }
  };
  if (Math.max(diagnostics.timelikeNormalizationResidual, diagnostics.orthogonalityResidual,
    diagnostics.spatialOrthonormalityResidual) > tolerance) fault('invalid-frame', 'observerFrame', 'Gram matrix exceeds tolerance.', diagnostics);
  return diagnostics;
}

export function validateObserverFrame(rt, event, frame, tolerances) {
  return atomic('validateObserverFrame', () => verify(rt, event, frame, tolerances));
}

export function constructObserverFrame(rt, event, options = {}) {
  return atomic('constructObserverFrame', () => {
    const { U, seeds, tolerances = {} } = options;
    const norm = observer(rt, event, U);
    requireValue(Math.abs(norm + 1) <= positive(tolerances.frame ?? 1e-10, 'frame tolerance'),
      'observer', 'Observer must already have unit norm.', { norm });
    requireValue(Array.isArray(seeds) && seeds.length === 3, 'seeds', 'Expected three spatial seeds.');
    const { g } = unwrap(rt.at(event.q)), u = U.components;
    const axes = [];
    const threshold = positive(tolerances.seed ?? 1e-12, 'seed tolerance');
    for (const [index, seed] of seeds.entries()) {
      const v = components(rt, event, seed);
      const scale = largest(v);
      requireValue(scale > 0, 'seeds', 'Zero spatial seed.', { index });
      const s = v.map(x => x / scale);
      const time = gram(g, s, u);
      const H = gram(g, s, s) + 2 * time ** 2;
      let w = four(i => s[i] + time * u[i]);
      for (const e of axes) {
        const projection = gram(g, w, e);
        w = four(i => w[i] - projection * e[i]);
      }
      const lengthSquared = gram(g, w, w);
      if (!(H > 0 && lengthSquared > threshold * H)) fault('degenerate-seed', 'seeds', 'Dependent or unresolved seed.', { index, lengthSquared, H, threshold });
      axes.push(w.map(x => x / Math.sqrt(lengthSquared)));
    }
    const baseEvent = rt.event(event.q);
    const [e1, e2, e3] = axes.map(axis => ({ baseEvent, components: axis }));
    const frame = { U: { baseEvent, components: [...u] }, e1, e2, e3 };
    return { frame, diagnostics: verify(rt, event, frame, tolerances) };
  });
}
