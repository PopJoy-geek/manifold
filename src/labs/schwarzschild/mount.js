import { layout } from './layout.js';
import { compute, createSession } from './session.js';
import { spatialSection, drawSectionOverlay } from './spatialSection.js';
import { format } from '../spacetime/diagram.js';
import { inspector } from './inspector.js';
import { fitVisibleViewport } from '../spacetime/viewport.js';
import { buildScene } from '../spacetime/views/navigatorScene.js';
import { diagramView } from '../spacetime/views/diagramView.js';
import { pickEvent } from '../spacetime/views/picking.js';
import { atTime, sampleRefs, stepTime } from '../spacetime/timeNavigation.js';
import '../spacetime/spacetime.css';
import '../navigator/navigator.css';

export { createSession };
export function mount(root, { session: s, language, current }) {
  layout(root);
  const $ = q => root.querySelector(q), form = $('form'), plot = $('.nv-plot');
  const field = k => $('[name="' + k + '"]'), t = (zh, en) => language.get() === 'en' ? en : zh;
  const controller = new AbortController(), opts = { signal: controller.signal }, unfit = fitVisibleViewport(root);
  const cache = {}, camera = { yaw: .85, pitch: .42, zoom: 1, panX: 0, panY: 0 };
  let section, sectionRevision, scene, renderer, screen, mode, generation = 0, timer, candidates = [];
  const line = () => s.worldlinesById[s.selectedWorldlineId];
  const stop = () => { clearInterval(timer); timer = null; };
  const error = text => { const el = $('[data-error]'); el.textContent = text; el.hidden = !text; };
  function menus() {
    const experiment = field('experiment').value || s.spec.experiment, direction = field('direction').value || s.spec.direction;
    field('experiment').replaceChildren(...s.runtime.definition.experiments.map(e => new Option(e.name[language.get()], e.id)));
    field('direction').replaceChildren(new Option(t('向内','Ingoing'), -1), new Option(t('向外','Outgoing'), 1));
    field('experiment').value = experiment; field('direction').value = direction;
    $('.nv').dataset.language = language.get(); $('.nv').lang = language.get();
    document.title = t('史瓦西外部时空','Schwarzschild exterior') + ' · MANIFOLD';
  }
  function guide() {
    const kind = field('experiment').value, clocks = kind === 'clocks', light = kind === 'light';
    for (const [k, show] of Object.entries({ rB: clocks, direction: light, theta: kind !== 'particle', ur: kind === 'particle', uphi: kind === 'particle' })) {
      field(k).disabled = !show; field(k).closest('label').style.display = show ? '' : 'none';
    }
    $('[data-guide]').textContent = clocks ? t('输入共同的坐标时间间隔 Δt。运行后，两枚标记同步前进，钟旁的 τ 是各自经历的时间。','Enter a shared coordinate interval Δt. Both markers advance together. Each clock accumulates its own proper time τ.') :
      light ? t('输入仿射参数间隔 Δλ。虚线是零测地线，斜率 dr/dt = ±f 是坐标速度。','Enter an affine interval Δλ. The dashed curve is a null geodesic. Its coordinate velocity is dr/dt = ±f.') :
      t('输入固有时间间隔 Δτ 和赤道面初速度 dr/dτ、dφ/dτ。令 Uφ = 0 得到径向运动；时间分量由归一化确定。E、L 是单位质量的守恒能量与角动量。','Enter elapsed proper time Δτ and equatorial dr/dτ and dφ/dτ. Set Uφ = 0 for radial motion. Normalization fixes Uᵗ. E and L are conserved energy and angular momentum per unit mass.');
    const r = Math.min(+field('r').value, clocks ? +field('rB').value : Infinity), m = +field('m').value;
    const theta = kind === 'particle' ? Math.PI / 2 : +field('theta').value;
    $('[data-warning]').textContent = (r <= 2.5 * m || Math.sin(theta) < .02 ? '⚠ ' : '') +
      t('静态图要求 r > 2m、0 < θ < π。靠近极轴或视界时误差增大。轨迹积分止于 r = 2.2m；光可在其他坐标中继续传播。','The static chart requires r > 2m and 0 < θ < π. Conditioning deteriorates near the poles and horizon. Integration stops at r = 2.2m. Light continues in regular coordinates.');
  }
  function draw() {
    if (!current() || !renderer || !scene) return;
    screen = renderer.draw(scene, camera);
    if (mode === 'slice') drawSectionOverlay(plot.querySelector('svg'), section, scene, s, screen);
  }
  function render() {
    s.coordinateTimeCursor = s.selectedEvent.sample.event.q[0];
    if (s.viewMode === 'slice' && sectionRevision !== s.modelRevision) {
      section = spatialSection(s); sectionRevision = s.modelRevision;
    }
    scene = buildScene(s, s.viewMode === 'slice' ? section : undefined);
    if (mode !== s.viewMode) {
      const token = ++generation;
      renderer?.dispose(); renderer = null; screen = null; mode = s.viewMode;
      if (mode === 'diagram') renderer = diagramView(plot);
      else {
        plot.textContent = t('正在加载…','Loading…');
        import('../spacetime/views/threeView.js').then(({ threeView }) => {
          if (current() && generation === token) { renderer = threeView(plot); draw(); }
        }).catch(e => {
          if (current() && generation === token) {
            s.viewMode = 'diagram'; render();
            error(t('三维视图加载失败，已打开半径–时间图。','3D view unavailable. Showing the radius–time diagram. ') + ' ' + e.message);
          }
        });
      }
    }
    draw();
    const refs = sampleRefs(line()), index = refs.findIndex(r => r.sample.lambda >= s.selectedEvent.sample.lambda);
    field('time').max = refs.length - 1; field('time').value = Math.max(0, index);
    $('.nv').dataset.revision = s.modelRevision; $('.nv').dataset.computeMs = s.elapsedMs.toFixed(2);
    $('.nv').dataset.samples = Object.values(s.worldlinesById).reduce((n, l) => n + l.segments[0].samples.length, 0);
    for (const b of root.querySelectorAll('.nv-tabs button')) b.setAttribute('aria-pressed', b.dataset.action === mode);
    field('line').value = line().id; field('si').checked = s.si;
    $('[data-action=orbit]').disabled = mode === 'diagram';
    const sample = s.selectedEvent.sample;
    const name = s.runtime.definition.experiments.find(e => e.id === s.spec.experiment).name[language.get()];
    $('[data-plot-key]').textContent = name + ' · ' + (mode === 'slice'
      ? t('等时空间截面 · 高度表示径向距离的拉伸', 'Constant-time section · height shows radial stretching')
      : mode === 'diagram' ? t('横轴 r，纵轴 t', 'Horizontal r, vertical t') : t('坐标投影 (r, t, φ)', 'Coordinate projection (r, t, φ)'));
    $('[data-view-help]').textContent = mode === 'slice'
      ? t('取经过实验对象和中心的平面，在同一坐标时刻画出它的空间几何。沿曲面量出的径向弧长就是固有距离。内圈标出静态坐标边界。表针每圈代表一个内部固有时单位。光线和粒子的轨迹叠加了不同时刻的位置，标记给出当前时刻。',
          'At fixed coordinate time, this section passes through the centre and the experiment. Radial arc length on the surface equals proper distance. The inner rim marks the static chart boundary. Each clock hand makes one turn per internal unit of proper time. The light and particle tracks overlay positions from successive times. The marker shows the current event.')
      : t('每一点是一个事件。沿世界线往上读，可以看出坐标时间增加时半径如何变化。网格用来读取坐标。','Each point is an event. Follow its worldline upward to see how radius changes with coordinate time. The grid gives coordinate readings.');
    const time = v => format(s.si ? s.runtime.seconds(v) : v, 4) + (s.si ? ' s' : '');
    const r = sample.event.q[1];
    let reading;
    if (s.spec.experiment === 'clocks') {
      reading = Object.values(s.worldlinesById).map(l => {
        const ref = atTime(l, s.coordinateTimeCursor);
        return l.name + '   τ = ' + (ref ? time(ref.sample.properTime) : '—') + '  (×' + format(l.rate, 3) + ')';
      }).join('     ·     ');
    } else {
      const radius = s.si ? format(r * s.runtime.lengthUnitMeters, 4) + ' m' : format(r, 4);
      reading = 'r = ' + radius + (s.spec.experiment === 'light'
        ? '   ·   dr/dt = ' + format(sample.u[1] / sample.u[0], 4)
        : '   ·   φ = ' + format(sample.event.q[3], 4) + ' rad   ·   τ = ' + (sample.properTime == null ? '—' : time(sample.properTime)));
    }
    $('[data-observable]').textContent = reading;
    inspector(root, s, scene, t, cache);
  }
  function select(ref) {
    if (!ref || ref.sample.event.modelRevision !== s.modelRevision) return;
    s.selectedWorldlineId = ref.id; s.selectedEvent = ref;
    candidates = []; $('[data-candidates]').replaceChildren(); render();
  }
  function linesMenu() {
    field('line').replaceChildren(...Object.values(s.worldlinesById).map(l => new Option(l.name, l.id)));
  }
  function play() {
    stop();
    const refs = sampleRefs(line());
    if (refs.length < 2) return;
    let index = Number(field('time').value);
    if (index >= refs.length - 1) { index = 0; select(refs[0]); }
    const start = performance.now(), from = index;
    timer = setInterval(() => {
      if (!current()) { stop(); return; }
      index = Math.min(refs.length - 1, from + Math.ceil((performance.now() - start) / 2400 * (refs.length - 1)));
      select(refs[index]); if (index === refs.length - 1) stop();
    }, 65);
  }
  menus();
  for (const [k, v] of Object.entries(s.spec)) field(k).value = v;
  guide(); linesMenu(); render();
  form.addEventListener('input', e => { if (e.target.name === 'experiment') return; stop(); guide(); error(t('参数已编辑。点击运行实验以更新图像。','Parameters edited. Run the experiment to update the plot.')); }, opts);
  function run() {
    stop();
    const switching = field('experiment').value !== s.spec.experiment;
    guide();
    try {
      if (!form.checkValidity()) throw new Error(t('请填写有效的数值。','Enter valid numbers.'));
      const spec = { ...s.spec };
      for (const k of Object.keys(spec)) {
        if (!field(k).disabled) spec[k] = k === 'experiment' ? field(k).value : Number(field(k).value);
      }
      if (!(spec.duration > 0)) throw new Error(t('区间长度须为正数','Duration must be positive.'));
      const next = compute(spec);
      Object.assign(s, next); error(''); candidates = []; $('[data-candidates]').replaceChildren();
      linesMenu(); render(); play();
    } catch (e) {
      if (switching) { field('experiment').value = s.spec.experiment; guide(); }
      const reason = e.info?.details?.boundaryId ?? e.info?.code ?? '';
      error(t('输入未生效，图中仍为上次成功运行的实验。','Inputs were not applied. Showing the last successful run. ') + ' ' + reason + ' ' + e.message);
    }
  }
  form.addEventListener('submit', e => { e.preventDefault(); run(); }, opts);
  root.addEventListener('change', e => {
    if (e.target.name === 'experiment') run();
    if (e.target.name === 'line') {
      stop(); const l = s.worldlinesById[e.target.value];
      select(atTime(l, s.coordinateTimeCursor) ?? sampleRefs(l)[0]);
    }
    if (e.target.name === 'si') { s.si = e.target.checked; render(); }
  }, opts);
  field('time').addEventListener('input', e => { stop(); select(sampleRefs(line())[e.target.valueAsNumber]); }, opts);
  root.addEventListener('keydown', e => {
    if (![plot, field('time')].includes(e.target)) return;
    const ref = stepTime(line(), s.selectedEvent, e.key);
    if (ref) { e.preventDefault(); stop(); select(ref); }
  }, opts);
  plot.addEventListener('click', e => {
    if (!screen) return;
    const rect = plot.getBoundingClientRect();
    const hit = pickEvent([e.clientX - rect.left, e.clientY - rect.top], scene.pickIndex, { screen, tolerance: 8 });
    stop(); candidates = hit.candidates;
    if (candidates.length === 1) select(candidates[0]);
    else $('[data-candidates]').replaceChildren(...candidates.map((r, i) => {
      const b = document.createElement('button'); b.dataset.candidate = i;
      b.textContent = r.id + ' · q = (' + r.sample.event.q.map(x => Number(x.toPrecision(4))).join(', ') + ')'; return b;
    }));
  }, opts);
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.action;
    if (b.dataset.candidate !== undefined) select(candidates[Number(b.dataset.candidate)]);
    if (['diagram', 'volume', 'slice'].includes(a)) { s.viewMode = a; render(); }
    if (a === 'language') { language.set(language.get() === 'en' ? 'zh' : 'en'); menus(); guide(); render(); }
    if (a === 'play') { if (timer) stop(); else play(); }
    if (a === 'zoomIn' || a === 'zoomOut') { camera.zoom = Math.max(.2, Math.min(8, camera.zoom * (a === 'zoomIn' ? 1.25 : .8))); draw(); }
    if (a === 'orbit') { camera.yaw += .25; draw(); }
  }, opts);
  const resize = new ResizeObserver(draw); resize.observe(plot);
  return { dispose() {
    stop(); generation++; controller.abort(); resize.disconnect(); unfit(); renderer?.dispose(); root.replaceChildren();
  } };
}
