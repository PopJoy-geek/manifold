import { SPEED_OF_LIGHT } from '../../math/lorentzian/index.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { exteriorCurvature } from '../../math/lorentzian/spacetimes/schwarzschild.js';
import { format } from '../spacetime/diagram.js';
import { atTime } from '../spacetime/timeNavigation.js';
import { frameReadout } from '../spacetime/views/frameReadout.js';

const vec = a => '(' + a.map(x => format(x)).join(', ') + ')';
const rows = matrix => matrix.map(vec).join('\n');
export function inspector(root, s, scene, t, cache) {
  const put = (id, value) => { root.querySelector('[data-' + id + ']').textContent = value; };
  const sample = s.selectedEvent.sample, { event, u, causal } = sample, q = event.q;
  const rt = s.runtime, m = rt.parameters.m, line = s.worldlinesById[s.selectedWorldlineId];
  const clock = value => value == null ? '—' : format(s.si ? rt.seconds(value) : value) + (s.si ? ' s' : '');
  const radius = r => format(s.si ? rt.chart.axes[1].fromInternal(r, rt.lengthUnitMeters) : r) + (s.si ? ' m' : '');
  const key = [rt.modelRevision, q[1], q[2]].join('/');
  if (key !== cache.key) {
    cache.metric = unwrap(rt.at(q));
    cache.gamma = unwrap(rt.connectionAt(q)).gamma;
    cache.curvature = exteriorCurvature(rt, event);
    cache.key = key;
  }
  const { gamma, metric, curvature } = cache, C = curvature.value;
  put('math', ['f = 1 − 2m/r', 'ds² = −f dt² + dr²/f + r²(dθ² + sin²θ dφ²)',
    'g =\n' + rows(metric.g), 'g⁻¹ =\n' + rows(metric.inverse),
    'Γᵗₜᵣ = ' + format(gamma[0][0][1]) + '   Γʳₜₜ = ' + format(gamma[1][0][0]),
    'Γʳᵣᵣ = ' + format(gamma[1][1][1]) + '   Γʳφφ = ' + format(gamma[1][3][3]),
    C ? 'Ric =\n' + rows(C.ricci) + '\nR = ' + format(C.scalar) + '\nK = ' + (C.K == null ? '—' : format(C.K)) +
      '\n48m²/r⁶ = ' + format(C.reference) : curvature.error.message,
    ...(curvature.warnings?.length ? [t('此处有限差分精度受限。K 未通过解析对照时显示为 —。','Finite differences lose precision here. A dash means K failed its analytic check.'), ...curvature.warnings] : [])].join('\n'));
  const label = line.role === 'observer' ? 'dq/dt' : line.role === 'particle' ? 'U = dq/dτ' : 'k = dq/dλ';
  put('time', 't = ' + clock(q[0]));
  put('event', ['q (t, r, θ, φ) = ' + vec(q), 't = ' + clock(q[0]) + '   r = ' + radius(q[1]),
    'τ = ' + clock(sample.properTime), label + ' = ' + vec(u), 'dr/dt = ' + format(u[1] / u[0]),
    'g(u,u) = ' + format(sample.normSquared) + ' · ' + (causal.kind === 'null' ? t('类光','null') : t('类时','timelike')) + ' · ' + t('未来指向','future-directed'),
    sample.interpolation ? t('区间内插值','Interpolated event') : t('已计算样本','Computed sample'),
    t('全局可达性未确定','Global reachability undetermined')].join('\n'));
  put('frame', t('当地静止观察者','Local static observer') + '\n' + (scene.observer ? frameReadout(scene.observer, t) : scene.observerError));
  put('units', 'M ≈ ' + format(m * rt.lengthUnitMeters * SPEED_OF_LIGHT ** 2 / 6.67430e-11) + ' kg\nrₛ = 2m = ' + radius(2 * m));
  const lines = Object.values(s.worldlinesById);
  const data = [t('已运行实验','Computed experiment') + ' · m = ' + format(m)];
  if (line.role === 'observer') {
    data.push('dτ/dt = √f');
    for (const l of lines) {
      const now = atTime(l, q[0])?.sample;
      data.push(l.name + '   r = ' + radius(l.segments[0].samples[0].event.q[1]) + '   τ = ' + clock(now?.properTime) +
        '\n  √f = ' + format(l.rate) + '  |Δτ − √f Δt| = ' + clock(l.error));
    }
  } else if (line.role === 'light') data.push('dr/dt = ±f', 'max |δ(dr/dt)| = ' + format(line.slopeError), 'max |t − t(r)| = ' + clock(line.timeError));
  else data.push('E = f Uᵗ = ' + format(line.first.E), 'L = r² Uφ = ' + format(line.first.L),
    'max |ΔE| = ' + format(line.energyDrift) + '   max |ΔL| = ' + format(line.momentumDrift));
  data.push(t('终止状态','Termination') + ' · ' + line.termination.reason,
    line.termination.details.boundaryId ?? line.error?.message ?? '',
    ...new Set(line.warnings.map(w => w.code ?? w)));
  if (line.coveredRange) data.push('λ ∈ ' + vec(line.coveredRange));
  if (scene.geometry) data.push(t('切片诱导度规','Induced slice metric') + '\n' + rows(scene.geometry.induced));
  put('results', data.filter(Boolean).join('\n'));
}
