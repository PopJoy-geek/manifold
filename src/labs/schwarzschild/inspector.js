import { SPEED_OF_LIGHT } from '../../math/lorentzian/index.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { schwarzschildCurvature } from '../../math/lorentzian/spacetimes/schwarzschild.js';
import { historyTime } from './history.js';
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
  const ef=rt.chartId==='ingoing-ef', axis=ef?'v':'t';
  const offset=q[1]-2*m;
  const region=offset===0?t('视界','Horizon'):offset<0?t('视界内部','Inside horizon'):t('视界外部','Outside horizon');
  put('region',t(rt.chart.name.zh,rt.chart.name.en)+' · '+region+' · Δr = '+radius(offset)+' '+t('（面积半径差）','(areal-radius difference)'));
  const key = [rt.modelRevision,rt.chartId, q[1], q[2]].join('/');
  if (key !== cache.key) {
    cache.metric = unwrap(rt.at(q));
    cache.gamma = unwrap(rt.connectionAt(q)).gamma;
    cache.curvature = schwarzschildCurvature(rt, event);
    cache.key = key;
  }
  const { gamma, metric, curvature } = cache, C = curvature.value;
  put('math', ['f = 1 − 2m/r', ef?'ds² = −f dv² + 2dv dr + r²dΩ²':'ds² = −f dt² + dr²/f + r²(dθ² + sin²θ dφ²)',
    'g =\n' + rows(metric.g), 'g⁻¹ =\n' + rows(metric.inverse),
    (ef?'Γᵛᵥᵣ = ':'Γᵗₜᵣ = ') + format(gamma[0][0][1]) + (ef?'   Γʳᵥᵥ = ':'   Γʳₜₜ = ') + format(gamma[1][0][0]),
    'Γʳᵣᵣ = ' + format(gamma[1][1][1]) + '   Γʳφφ = ' + format(gamma[1][3][3]),
    C ? 'Ric =\n' + rows(C.ricci) + '\nR = ' + format(C.scalar) + '\nK = ' + (C.K == null ? '—' : format(C.K)) +
      '\n48m²/r⁶ = ' + format(C.reference) : curvature.error.message,
    ...(curvature.warnings?.length ? [t('此处有限差分精度受限。K 未通过解析对照时显示为 —。','Finite differences lose precision here. A dash means K failed its analytic check.'), ...curvature.warnings] : [])].join('\n'));
  const label = line.role === 'observer' ? 'dq/dt' : line.role === 'particle' ? 'U = dq/dτ' : 'k = dq/dλ';
  put('time', axis+' = ' + clock(q[0]));
  put('event', ['q ('+axis+', r, θ, φ) = ' + vec(q), axis+' = ' + clock(q[0]) + '   r = ' + radius(q[1]),
    'τ = ' + clock(sample.properTime), t('公共时间','Shared time')+' T = v − r = '+clock(historyTime(event,m)), label + ' = ' + vec(u), u[0]===0?'dv = 0':'dr/d'+axis+' = ' + format(u[1] / u[0]),
    'g(u,u) = ' + format(sample.normSquared) + ' · ' + (causal.kind === 'null' ? t('类光','null') : t('类时','timelike')) + ' · ' + t('未来指向','future-directed'),
    sample.interpolation ? t('区间内插值','Interpolated event') : t('已计算样本','Computed sample'),
    t('全局可达性未确定','Global reachability undetermined')].join('\n'));
  put('frame', (ef?t('局部未来类时标架 U = (1, −m/r, 0, 0)','Local future timelike frame U = (1, −m/r, 0, 0)'):t('当地静止观察者','Local static observer')) + '\n' + (scene.observer ? frameReadout(scene.observer, t) : scene.observerError));
  put('units', 'L₀ = '+format(rt.lengthUnitMeters)+' m\nM ≈ ' + format(m * rt.lengthUnitMeters * SPEED_OF_LIGHT ** 2 / 6.67430e-11) + ' kg\nrₛ = 2m = ' + radius(2 * m));
  const lines = Object.values(s.worldlinesById);
  const data = [t('已运行实验','Computed experiment') + ' · m = ' + format(m)];
  if (line.role === 'observer') {
    data.push('dτ/dt = √f');
    for (const l of lines) {
      const now = atTime(l, q[0])?.sample;
      data.push(l.name + '   r = ' + radius(l.segments[0].samples[0].event.q[1]) + '   τ = ' + clock(now?.properTime) +
        '\n  √f = ' + format(l.rate) + '  |Δτ − √f Δt| = ' + clock(l.error));
    }
  } else if (s.spec.experiment==='light' && !ef && !line.extended) data.push('dr/dt = ±f', 'max |δ(dr/dt)| = ' + format(line.slopeError), 'max |t − t(r)| = ' + clock(line.timeError));
  else data.push((ef?'E = f uᵛ − uʳ = ':'E = f Uᵗ = ') + format(line.first.E), 'L = r² Uφ = ' + format(line.first.L),
    'max |ΔE| = ' + format(line.energyDrift) + '   max |ΔL| = ' + format(line.momentumDrift));
  if (line.impact!=null) data.push('b = '+format(line.impact)+'    bcrit = 3√3 m = '+format(3*Math.sqrt(3)*m));
  if (s.spec.experiment==='bending') {
    const outcome={captured:t('已穿过视界','Captured'),inbound:t('仍在入射段','Still inbound'),outbound:t('已向外散射','Scattered outward')};
    data.push(outcome[line.outcome],t('数值总偏折（含远端补偿）','Numerical deflection incl. asymptotic tails')+' = '+(line.deflection==null?'—':format(line.deflection)+' rad'),
      t('弱场一阶近似','First-order weak-field approximation')+' 4m/b = '+format(4*m/line.impact)+' rad');
  }
  if (line.clipped) data.push(t('静态图仅显示安全外部段；EF 图可查看后续历史。','Static view ends at its safe exterior limit. Switch to EF for the remaining history.'));
  data.push(t('终止状态','Termination') + ' · ' + line.termination.reason,
    line.termination.details.boundaryId ?? line.error?.message ?? '',
    ...new Set(line.warnings.map(w => w.code ?? w)));
  if (line.coveredRange) data.push('λ ∈ ' + vec(line.coveredRange));
  if (scene.geometry) data.push(t('切片诱导度规','Induced slice metric') + '\n' + rows(scene.geometry.induced));
  put('results', data.filter(Boolean).join('\n'));
}
