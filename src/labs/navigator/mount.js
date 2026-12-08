import { frameReadout } from '../spacetime/views/frameReadout.js';
import { fitVisibleViewport } from '../spacetime/viewport.js';
import { layout } from './layout.js';
import { createNavigatorStore, viewAxes } from '../spacetime/navigatorStore.js';
import { sampleRefs } from '../spacetime/timeNavigation.js';
import { displayedState } from '../spacetime/referenceFrame.js';
import { buildScene, axisNames } from '../spacetime/views/navigatorScene.js';
import { diagramView } from '../spacetime/views/diagramView.js';
import { pickEvent } from '../spacetime/views/picking.js';
import { bindNavigatorInput } from '../spacetime/navigatorInput.js';
import { format } from '../spacetime/diagram.js';
import '../spacetime/spacetime.css';
import './navigator.css';

import {inertialPair} from '../spacetime/measurements.js';
import {boostMatrix} from '../../math/lorentzian/spacetimes/minkowski.js';
import {matrixVectorMultiply} from '../../math/matrix.js';
export const createSession = createNavigatorStore;
export function mount(root, { session, language, devices, current }) {
  layout(root);
  const unfit = fitVisibleViewport(root);
  const $ = q => root.querySelector(q), control = n => $('[name="' + n + '"]'), plot = $('.nv-plot');
  const state = session.getState, listeners = new AbortController(), opts = { signal: listeners.signal };
  let disposed = false, scene, renderer, mode, screen, generation = 0, revision, formLine, candidates = [], overlaps = [], input;
  let sceneKey, languageKey, pending = null;
  const live = () => !disposed && current(), en = () => language.get() === 'en';
  const t = (zh, eng) => en() ? eng : zh, vec = a => '(' + a.map(v => format(v)).join(', ') + ')';
  const message = txt => { const el = $('[data-error]'); el.hidden = !txt; el.textContent = txt; };
  function send(a) {
    const result = session.update(a);
    if (live()) message(result.ok ? '' : result.error.message);
    return result;
  }
  function options(name, entries, value) {
    const el = control(name);
    const key = JSON.stringify(entries);
    if (el.dataset.options !== key) { el.replaceChildren(...entries.map(([v, label]) => new Option(label, v))); el.dataset.options = key; }
    el.value = value;
  }
  function move({ dx = 0, dy = 0, zoom = 1, pan = false }) {
    const s = state(), c = { ...s.camerasByView[s.viewMode] };
    if (s.viewMode === 'diagram' || pan) { c.panX += dx; c.panY += dy; }
    else { c.yaw -= dx * .009; c.pitch = Math.max(-1.5, Math.min(1.5, c.pitch + dy * .009)); }
    c.zoom = Math.max(.1, Math.min(16, c.zoom * zoom)); send({ type: 'camera', camera: c });
  }
  function choose(ref) { candidates = []; overlaps = []; showCandidates(); send({ type: 'pick', ref, revision: ref.sample.event.modelRevision }); }
  function showCandidates() {
    const host = $('[data-candidates]'); host.replaceChildren();
    if (!candidates.length) return;
    const title = document.createElement('p'); title.textContent = t('选择四维事件（含隐藏坐标）', 'Choose a four-dimensional event (including hidden coordinates)'); host.append(title);
    for (const range of overlaps) {
      const note = document.createElement('p');
      note.textContent = state().worldlinesById[range.id].name + ' · λ ∈ ' + vec(range.range) + ' · ' + t('整段投影重合；选择世界线并指定坐标时。','A whole segment overlaps here. Choose the worldline and enter a coordinate time.');
      host.append(note);
    }
    for (const [i, r] of candidates.entries()) {
      const b = document.createElement('button'); b.dataset.candidate = i;
      b.textContent = state().worldlinesById[r.id].name + ' ' + vec(r.sample.event.q); host.append(b);
    }
  }
  function pick(point) {
    if (!screen || !scene) return;
    const result = pickEvent(point, scene.pickIndex, { screen, tolerance: 8 });
    candidates = result.candidates; overlaps = result.ranges;
    if (candidates.length === 1) choose(candidates[0]);
    else {
      showCandidates();
      if (candidates.length) $('[data-candidates]').scrollIntoView({ block: 'nearest' });
    }
  }
  function draw() { if (live() && renderer && scene) screen = renderer.draw(scene, state().camerasByView[state().viewMode]); }
  function display(s) {
    if (mode !== s.viewMode || revision !== s.modelRevision && pending) {
      generation++; renderer?.dispose(); renderer = null; pending = null; screen = null; mode = s.viewMode;
      if (mode === 'diagram') renderer = diagramView(plot);
      else {
        plot.textContent = t('正在加载三维视图…', 'Loading 3D view…');
        const token = generation, version = s.modelRevision;
        pending = import('../spacetime/views/threeView.js').then(({ threeView }) => {
          if (!live() || token !== generation || version !== state().modelRevision) return;
          renderer = threeView(plot); pending = null; draw();
        }).catch(e => { if (live() && token === generation) { pending = null; message(e.message); } });
      }
    }
    draw();
  }
  let pinned=null;
  function render(canonical, action) {
    if (!live() || action?.type === 'input') return;
    if (action?.type === 'camera') { draw(); return; }
    const s = displayedState(canonical);
    const line = s.worldlinesById[s.selectedWorldlineId], ref = s.selectedEvent;
    const languageChanged = languageKey !== language.get();
    $('.nv').dataset.language = languageKey = language.get();
    $('.nv').lang = en() ? 'en' : 'zh-CN'; document.title = t('时空导航', 'Spacetime Navigator') + ' · MANIFOLD';
    const key = [s.modelRevision, s.chartId, canonical.selectedEvent, s.viewMode, s.projectionAxes, s.filter, s.fixed, s.slice, s.coordinateTimeCursor, s.observer, s.observerBeta, s.coneSettings, s.visible];
    const dirty = !sceneKey || key.some((v, i) => v !== sceneKey[i]);
    if (dirty) { scene = buildScene(s); sceneKey = key; candidates = []; overlaps = []; showCandidates(); }
    display(s);
    if (revision !== undefined && revision !== s.modelRevision) input.stop();
    const changed = formLine !== line || languageChanged;
    revision = s.modelRevision; formLine = line;
    const names = Object.values(s.worldlinesById).map(l => [l.id, l.name]);
    options('chart', [['cartesian', 'S'], ['boosted', 'S′ (β = 0.6)']], s.chartId);
    options('line', names, s.selectedWorldlineId);
    options('observer', [['stationary', t('实验室静止', 'At rest in S')], ['boosted', t('指定速度', 'Specified velocity')], ...names.filter(([id]) => s.worldlinesById[id].role !== 'light').map(([id, n]) => ['line:' + id, n])], s.observer);
    control('beta').value = s.observerBeta;
    const spatial = [1, 2, 3].map(k => [k, axisNames[k]]);
    options('axis1', spatial, s.projectionAxes[0]); options('axis2', spatial, s.projectionAxes[1]);
    options('filter', [['projection', t('投影', 'Projection')], ['fixed', t('固定坐标截面', 'Fixed-coordinate section')]], s.filter);
    options('sliceAxis', [[0, 'ct'], [1, 'x']], s.slice.axis);
    control('sliceAxis').disabled = s.viewMode !== 'slice';
    control('filter').disabled = s.viewMode === 'slice';
    control('axis1').disabled = s.viewMode === 'slice'; control('axis2').disabled = s.viewMode !== 'volume';
    const { hiddenAxes } = viewAxes(s);
    $('[data-fixed]').hidden = s.filter !== 'fixed' || s.viewMode === 'slice';
    for (let i = 1; i <= 3; i++) { control('fixed' + i).disabled = !hiddenAxes.includes(i); control('fixed' + i).value = s.fixed[i]; }
    control('cones').checked = s.coneSettings;
    for (const el of root.querySelectorAll('.nv-tabs button')) el.setAttribute('aria-pressed', String(el.dataset.action === s.viewMode));
    const value = ref?.sample;
    $('[data-advance]').hidden = line?.role !== 'observer';
    const refs = line ? sampleRefs(line) : [], times = refs.map(r => r.sample.event.q[0]);
    const slider = control('time');
    slider.min = times.length ? Math.min(...times) : 0; slider.max = times.length ? Math.max(...times) : 0;
    slider.disabled = !times.length; slider.value = s.coordinateTimeCursor; control('cursor').value = s.coordinateTimeCursor;
    $('[data-time]').textContent = format(s.coordinateTimeCursor) + ' s   [' + format(+slider.min) + ', ' + format(+slider.max) + ']';
    $('[data-history]').textContent = t('过去 / 当前 / 未来样本', 'Past / current / future samples') + '  ' + [times.filter(v => v < s.coordinateTimeCursor).length, times.filter(v => v === s.coordinateTimeCursor).length, times.filter(v => v > s.coordinateTimeCursor).length].join(' / ');
    $('[data-info]').textContent = 'Minkowski · ' + (s.chartId === 'boosted' ? 'S′' : 'S') + ' · ' + scene.axes.map(k => axisNames[k]).join(' × ') + ' (ls) · ' + (s.viewMode === 'slice' ? 'F = ' + axisNames[s.slice.axis] + ' = ' + format(s.slice.axis ? s.fixed[s.slice.axis] : s.coordinateTimeCursor) : hiddenAxes.map(k => s.filter === 'fixed' ? axisNames[k] + ' = ' + s.fixed[k] : t('隐藏 ', 'Hidden ') + axisNames[k]).join(', '));
    $('[data-caption]').textContent = s.viewMode === 'slice' ? t('坐标网格，距离由诱导度规确定。', 'Coordinate grid. Physical distances use the induced metric.') : t('网格间距 ', 'Grid spacing ') + scene.gridStep + ' ls · ' + t('光锥以选中事件为锚点，虚线世界线来自类光测地线积分。', 'The selected event anchors the cone. Dashed light worldlines are integrated null geodesics.');
    const seconds = value && format(value.event.q[0]);
    const position = value && vec(value.event.q.slice(1));
    $('[data-reading]').textContent = !value ? t('当前时刻超出已计算范围，选择已有样本可查看位置。', 'The cursor is outside the computed interval. Select a sample to see its position.') :
      t(`在当前参考系的 ${seconds} 秒，${line.name} 位于 ${position} 光秒。三个数依次是 x、y、z。`,
        `At ${seconds} s in this frame, ${line.name} is at ${position} light-seconds. The three numbers give x, y and z in order.`);
    if(pinned&&pinned.revision!==canonical.modelRevision)pinned=null;
    const pair=pinned&&value?inertialPair(pinned.q,canonical.selectedEvent.sample.event.q):null;
    const bPrime=pair&&matrixVectorMultiply(boostMatrix(canonical.runtime.parameters.beta),canonical.selectedEvent.sample.event.q);
    const direction=pair?.order===1?t('未来','future'):pair?.order===-1?t('过去','past'):'';
    const shownA=pinned&&(s.chartId==='boosted'?matrixVectorMultiply(boostMatrix(canonical.runtime.parameters.beta),pinned.q):pinned.q);
    $('[data-pair-reading]').textContent=pair?'A = '+vec(shownA)+' ls\nB(S) = '+vec(canonical.selectedEvent.sample.event.q)+' ls\nB(S′) = '+vec(bPrime)+' ls\nΔs² = '+format(pair.s2)+' ls² · '+({timelike:t('类时','timelike'),spacelike:t('类空','spacelike'),null:t('类光','null'),coincident:t('重合','coincident')})[pair.kind]+' '+direction:t('选择事件后固定 A。','Select an event and pin A.');
    $('[data-event]').textContent = value ? [
      line.name + ' · ' + line.role + ' · ' + line.integrationStatus + (line.integrationStatus === 'completed' ? '' : ' · ' + line.termination.reason),
      'q = ' + vec(value.event.q) + ' ls', 'dq/dλ = ' + vec(value.u), 'g(u,u) = ' + format(value.normSquared) + ' · ' + value.causal.kind + ' / ' + value.causal.orientation,
      't = ' + format(value.event.q[0]) + ' s   τ = ' + (value.properTime == null ? 'N/A' : format(value.properTime) + ' s') + '   λ = ' + format(value.lambda),
      t('轨迹段 ', 'Segment ') + (ref.segment + 1) + ' / ' + line.segments.length + (line.segments.some(seg => seg.corner) ? t(' · 分段测地线，转角处改变速度', ' · Piecewise geodesic with velocity corners') : ''),
      value.interpolation ? t('插值', 'Interpolated') + ' · ' + t('源区间 ', 'source interval ') + value.interpolation.interval + ' · ε ≈ ' + format(value.interpolation.estimatedError) : t('积分样本', 'Integrated sample'),
      'RK ε (normalized) = ' + (value.diagnostics ? format(value.diagnostics.normalizedError) : t('未记录', 'unrecorded')),
      (pair?t('与固定事件 A 的关系见下方对照。','See the comparison with pinned event A below.'):t('全局可达性：未确定（未选择第二个事件）', 'Global reachability undetermined (no second event selected)'))].join('\n') : t('此时刻没有已计算事件。', 'No computed event at this time.');
    const fr = scene.observer;
    $('[data-frame]').textContent = fr ? frameReadout(fr, t) +
      (scene.cone ? '\nmax |g(k,k)| = ' + format(Math.max(...scene.cone.rings.flat().map(k => Math.abs(k.causal.normSquared)))) : '') : scene.observerError ?? '—';
    $('.nv-legend').hidden = s.viewMode === 'slice';
    const g = scene.geometry;
    if (g && !g.spacelike) $('[data-caption]').textContent = t('法向量非类时，此超曲面没有空间距离读数。仍可使用两个时空图。','The normal is not timelike. Spatial distances are unavailable on this hypersurface. Both spacetime diagrams remain available.');
    $('[data-slice]').textContent = !g ? '' : g.spacelike ? 'g⁰⁰ = ' + g.normalNorm + ' · γ = ' + g.induced.map(vec).join(' ') + ' · ' + t('交点 ', 'Intersections ') + scene.intersections.reduce((n, h) => n + h.events.length, 0) : t('该超曲面非法作空间切片：法向量非类时。空间距离已禁用。', 'This hypersurface has no spatial-distance interpretation. Its normal is not timelike.') + ' g⁻¹(dF,dF) = ' + g.normalNorm;
    if (changed) {
      const layers = $('[data-layers]'); layers.replaceChildren();
      for (const [id, name] of names) { const label = document.createElement('label'), box = document.createElement('input'); box.type = 'checkbox'; box.dataset.layer = id; box.checked = s.visible[id] !== false; label.append(box, name); layers.append(label); }
      options('role', [['observer', t('观察者', 'Observer')], ['particle', t('有质量粒子', 'Massive particle')], ['light', t('光线', 'Light ray')]], line?.role ?? 'particle');
      const spec = line?.spec ?? { name: '', initial: [0, 0, 0, 0], velocity: [0, 0, 0], duration: 5 };
      control('title').value = spec.name; control('duration').value = spec.duration;
      spec.initial.forEach((v, i) => control('q' + i).value = v); spec.velocity.forEach((v, i) => control('v' + i).value = v);
    }
  }
  function save(id) {
    const old = state().worldlinesById[id];
    const numbers = (key, n) => Array.from({ length: n }, (_, i) => control(key + i).valueAsNumber);
    return send({ type: 'save', spec: { id, role: control('role').value, name: control('title').value, initial: numbers('q', 4), velocity: numbers('v', 3), duration: control('duration').valueAsNumber, corners: old?.spec.corners ?? [] } });
  }
  root.addEventListener('click', e => {
    const button = e.target.closest('button'); if (!button || !live()) return;
    if (button.dataset.candidate !== undefined) { choose(candidates[+button.dataset.candidate]); return; }
    const a = button.dataset.action, s = state();
    if (['diagram', 'volume', 'slice'].includes(a)) send({ type: 'view', mode: a });
    else if (['Home', 'ArrowLeft', 'ArrowRight', 'End'].includes(a)) send({ type: 'key', key: a });
    else if (a === 'language') { language.set(en() ? 'zh' : 'en'); render(s); }
    else if (a === 'pin'&&s.selectedEvent){pinned={revision:s.modelRevision,q:[...s.selectedEvent.sample.event.q]};render(s);}
    else if(a==='pinInput'){
      const q=[0,1,2,3].map(i=>control('q'+i).valueAsNumber);
      if(!q.every(Number.isFinite)){ $('[data-pair-reading]').textContent=t('请填写四个有限的 S 坐标。','Enter four finite S coordinates.');return;}
      pinned={revision:s.modelRevision,q};render(s);
    }
    else if (a === 'create') save(crypto.randomUUID());
    else if (a === 'save' && s.selectedWorldlineId) save(s.selectedWorldlineId);
    else if (a === 'delete') send({ type: 'delete', id: s.selectedWorldlineId });
    else if (a === 'advance') send({ type: 'advance', duration: control('extension').valueAsNumber });
    else if (a === 'corner') send({ type: 'corner', velocity: [0, 1, 2].map(i => control('v' + i).valueAsNumber) });
    else if (a === 'start') input.start(); else if (a === 'stop') input.stop();
    else if (a === 'reset') send({ type: 'camera', camera: { yaw: s.viewMode === 'diagram' ? 0 : .62, pitch: s.viewMode === 'diagram' ? 0 : .30, zoom: 1, panX: 0, panY: 0 } });
    else if (a === 'zoomIn' || a === 'zoomOut') move({ zoom: a === 'zoomIn' ? 1.25 : .8 });
    else if (a === 'up' || a === 'down') move({ dy: a === 'up' ? 15 : -15 });
    else if (a === 'pan' || a === 'panLeft') move({ dx: a === 'pan' ? 25 : -25, pan: true });
    else if (a === 'panUp' || a === 'panDown') move({ dy: a === 'panUp' ? -25 : 25, pan: true });
    else if (a === 'left' || a === 'right') move({ dx: a === 'left' ? -30 : 30 });
  }, opts);
  root.addEventListener('change', e => {
    const el = e.target, k = el.name, s = state();
    if (el.dataset.layer) send({ type: 'visibility', id: el.dataset.layer, visible: el.checked });
    if (k === 'chart') send({ type: 'chart', id: el.value });
    if (k === 'cursor' && Number.isFinite(el.valueAsNumber)) send({ type: 'time', time: el.valueAsNumber });
    if (k === 'line') send({ type: 'line', id: el.value });
    if (k === 'observer' || k === 'beta') send({ type: 'observer', id: k === 'beta' ? 'boosted' : el.value, beta: control('beta').valueAsNumber });
    if (k === 'cones') send({ type: 'cone', visible: el.checked });
    if (k === 'sliceAxis') send({ type: 'slice', axis: +el.value });
    if (k === 'axis1' || k === 'axis2') {
      const i = k === 'axis1' ? 0 : 1, axes = [...s.projectionAxes];
      if (axes[1 - i] === +el.value) axes[1 - i] = axes[i]; axes[i] = +el.value; send({ type: 'axes', axes });
    }
    if (k === 'filter' || k?.startsWith('fixed')) {
      const fixed = [0, ...[1, 2, 3].map(i => control('fixed' + i).valueAsNumber)];
      if (fixed.every(Number.isFinite)) send({ type: 'filter', mode: control('filter').value, fixed });
    }
  }, opts);
  $('form').addEventListener('submit', e => { e.preventDefault(); if (state().selectedWorldlineId) save(state().selectedWorldlineId); }, opts);
  control('time').addEventListener('input', e => send({ type: 'time', time: e.target.valueAsNumber }), opts);
  for (const element of [control('time'), plot]) element.addEventListener('keydown', e => {
    if (['Home', 'End', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); send({ type: 'key', key: e.key }); }
  }, opts);
  input = bindNavigatorInput({ root, plot, slider: control('time'), devices, current, getState: state, update: send, move, pick, status: (code, msg) => { $('[data-camera]').textContent = msg; $('[data-camera]').dataset.status = code; } });
  render(state());
  const stop = session.subscribe(render), size = new ResizeObserver(draw); size.observe(plot);
  return { dispose() { if (disposed) return; disposed = true; generation++; stop(); listeners.abort(); size.disconnect(); unfit(); input.dispose(); renderer?.dispose(); root.replaceChildren(); } };
}
