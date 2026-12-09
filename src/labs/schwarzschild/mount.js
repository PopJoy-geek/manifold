import { layout } from './layout.js';
import { compute, createSession, advanced, preset, continueEF, emitLight } from './session.js';
import { spatialSection, drawSectionOverlay } from './spatialSection.js';
import { criticalImpact } from '../spacetime/experiments/blackHole.js';
import { horizonGuides } from './horizonDiagram.js';
import { atHistoryTime, historyTime, switchChart } from './history.js';
import { format } from '../spacetime/diagram.js';
import { inspector } from './inspector.js';
import { fitVisibleViewport } from '../spacetime/viewport.js';
import { buildScene } from '../spacetime/views/navigatorScene.js';
import { diagramView } from '../spacetime/views/diagramView.js';
import { pickEvent } from '../spacetime/views/picking.js';
import { atTime, sampleRefs, stepTime } from '../spacetime/timeNavigation.js';
import '../spacetime/spacetime.css';
import '../navigator/navigator.css';

import {blackHoleMass} from './massState.js';
export { createSession };
export function mount(root, { session: s, language, current }) {
  if(s.spec.m!==blackHoleMass.coordinateMass || s.runtime.lengthUnitMeters!==blackHoleMass.lengthUnitMeters){
    const ratio=blackHoleMass.coordinateMass/s.spec.m;
    const spec={...s.spec,m:blackHoleMass.coordinateMass,r:s.spec.r*ratio,rB:s.spec.rB*ratio,duration:s.spec.duration*ratio,t:s.spec.t*ratio,uphi:s.spec.uphi/ratio};
    Object.assign(s,compute(spec));s.savedExperiments.clear();
  }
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
    $('[data-lens-presets]').style.display=kind==='bending'?'':'none';
    $('[data-orbit-presets]').style.display=kind==='photon'?'':'none';
    for (const [k, show] of Object.entries({ rB: clocks, direction: light || kind==='radial-ef', impact:kind==='bending', perturb:kind==='photon', r:kind!=='photon', theta: clocks || light, ur: kind === 'particle', uphi: kind === 'particle' })) {
      field(k).disabled = !show; field(k).closest('label').style.display = show ? '' : 'none';
    }
    $('[data-guide]').textContent = clocks ? t('输入共同的坐标时间间隔 Δt。运行后，两枚标记同步前进，钟旁的 τ 是各自经历的时间。','Enter a shared coordinate interval Δt. Both markers advance together. Each clock accumulates its own proper time τ.') :
      light ? t('输入仿射参数间隔 Δλ。虚线是零测地线，斜率 dr/dt = ±f 是坐标速度。','Enter an affine interval Δλ. The dashed curve is a null geodesic. Its coordinate velocity is dr/dt = ±f.') :
      t('输入固有时间间隔 Δτ 和赤道面初速度 dr/dτ、dφ/dτ。令 Uφ = 0 得到径向运动；时间分量由归一化确定。E、L 是单位质量的守恒能量与角动量。','Enter elapsed proper time Δτ and equatorial dr/dτ and dφ/dτ. Set Uφ = 0 for radial motion. Normalization fixes Uᵗ. E and L are conserved energy and angular momentum per unit mass.');
    for (const [lang,label] of [['zh',advanced(kind)?'起始入射时间 v₀':'起始坐标时 t'],['en',advanced(kind)?'Initial advanced time v₀':'Initial coordinate time t']])
      field('t').closest('label').querySelector('[lang="'+lang+'"]').textContent=label;
    if (advanced(kind)) {
      const hints = {
        horizon:t('观察者从外部以单位比能量 E = 1 落入。播放中切换至入射 EF 图，可跟随同一只钟越过视界。','An observer falls from outside with specific energy E = 1. Switch to ingoing EF during playback to follow the same clock across the horizon.'),
        'radial-ef':t('设 r 小于 2m，分别选择向内、向外。在 EF 图中两种光都走向较小的 r。','Start below 2m and compare the two radial directions. Both rays move to smaller r inside.'),
        photon:t('Δr/m 取 0、−0.03、+0.03 比较圆轨道与微扰。初速度均切向，积分区间为仿射参数。','Try offsets 0, −0.03 and +0.03 with tangential launch. Duration is affine parameter.'),
        bending:t('强偏折可用 b/m = 6，俘获用 4。弱场示例取 b/m = 60、r = 300m、区间 620m。临界值为 3√3。','Try b/m = 6 for strong scattering or 4 for capture. For weak bending use b/m = 60, r = 300m and duration 620m. The critical ratio is 3√3.')
      };
      $('[data-guide]').textContent=hints[kind]+' '+t('此实验起始时间输入为 v₀。','The initial time input for this experiment is v₀.');
    }
    const r = Math.min(+field('r').value, clocks ? +field('rB').value : Infinity), m = +field('m').value;
    const theta = kind === 'particle' ? Math.PI / 2 : +field('theta').value;
    $('[data-warning]').textContent = (r <= 2.5 * m || Math.sin(theta) < .02 ? '⚠ ' : '') +
      (advanced(kind) ? t('EF 积分的数值截止为 r = 0.5m，物理奇点在 r = 0。','EF integration stops at the numerical cutoff r = 0.5m. The singularity is at r = 0.') : t('静态图要求 r > 2m、0 < θ < π。靠近极轴或视界时误差增大。轨迹积分止于 r = 2.2m；光可在其他坐标中继续传播。','The static chart requires r > 2m and 0 < θ < π. Conditioning deteriorates near the poles and horizon. Integration stops at r = 2.2m. Light continues in regular coordinates.'));
  }
  function draw() {
    if (!current() || !renderer || !scene) return;
    screen = renderer.draw(scene, camera);
    if (mode === 'slice') drawSectionOverlay(plot.querySelector('svg'), section, scene, s, screen);
  }
  function render() {
    s.coordinateTimeCursor = s.selectedEvent.sample.event.q[0];
    if (s.viewMode === 'slice' && sectionRevision !== s.runRevision) {
      section = spatialSection(s); sectionRevision = s.runRevision;
    }
    s.observer=s.chartId==='ingoing-ef'?'chart-reference':'stationary';
    scene = buildScene(s, s.viewMode === 'slice' ? section : undefined);
    horizonGuides(scene,s,t);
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
    $('.nv').dataset.revision = s.runRevision; $('.nv').dataset.model = s.modelRevision; $('.nv').dataset.computeMs = s.elapsedMs.toFixed(2);
    $('.nv').dataset.samples = Object.values(s.worldlinesById).reduce((n, l) => n + l.segments[0].samples.length, 0);
    for (const b of root.querySelectorAll('.nv-tabs button')) b.setAttribute('aria-pressed', b.dataset.action === mode);
    field('line').value = line().id; field('si').checked = s.si;
    $('[data-action=orbit]').disabled = mode === 'diagram';
    const sample = s.selectedEvent.sample, ef = s.chartId==='ingoing-ef';
    field('displayChart').value=s.chartId; $('[data-action=slice]').disabled=ef;
    $('[data-action=extend]').hidden=!ef || !['horizon','radial-ef','light','particle'].includes(s.spec.experiment);
    $('[data-action=emit]').hidden=!ef || !['horizon','radial-ef','particle'].includes(s.spec.experiment);
    $('[data-chart-help]').textContent=ef ? t('v 是入射零坐标。时间轴按世界线的积分参数推进。','v is advanced null time. Playback follows the worldline parameter.') :
      t('静态坐标覆盖外部；切换坐标会保留当前事件、切向量和固有时。','Static coordinates cover the exterior. Switching charts keeps the event, tangent and elapsed proper time.');
    const timeAxis=ef?'v':'t';
    const title=advanced(s.spec.experiment)?t('史瓦西黑洞探索器','Schwarzschild black hole explorer'):t('史瓦西外部时空','Schwarzschild exterior');
    $('h1').textContent=title; document.title=title+' · MANIFOLD';
    const name = s.runtime.definition.experiments.find(e => e.id === s.spec.experiment).name[language.get()];
    $('[data-plot-key]').textContent = name + ' · ' + (mode === 'slice'
      ? t('等时空间截面 · 高度表示径向距离的拉伸', 'Constant-time section · height shows radial stretching')
      : mode === 'diagram' ? t('横轴 r，纵轴 ', 'Horizontal r, vertical ')+timeAxis : t('坐标投影','Coordinate projection')+' (r, '+timeAxis+', φ)');
    $('[data-view-help]').textContent = mode === 'slice'
      ? t('取经过实验对象和中心的平面，在同一坐标时刻画出它的空间几何。沿曲面量出的径向弧长就是固有距离。内圈标出静态坐标边界。表针每圈代表一个内部固有时单位。光线和粒子的轨迹叠加了不同时刻的位置，标记给出当前时刻。',
          'At fixed coordinate time, this section passes through the centre and the experiment. Radial arc length on the surface equals proper distance. The inner rim marks the static chart boundary. Each clock hand makes one turn per internal unit of proper time. The light and particle tracks overlay positions from successive times. The marker shows the current event.')
      : ef ? t('青色、紫色短线分别指向当地未来的入射光和出射光，端点表示未来方向。入射光在图中水平向左。阴影为视界内部。','Teal and purple segments point along future ingoing and outgoing radial light. Dots mark their future ends. Ingoing light travels horizontally left. Shading marks the interior.')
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
      reading = 'r = ' + radius + (line().role === 'light'
        ? (sample.u[0]===0 ? '   ·   dv = 0' : '   ·   dr/d'+timeAxis+' = ' + format(sample.u[1] / sample.u[0], 4))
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
      let next, restored=false;
      if (switching && spec.m===s.spec.m) {
        const {savedExperiments, si, ...snapshot}=s;
        savedExperiments.set(s.spec.experiment,snapshot);
        const edited=Object.keys(spec).some(k=>k!=='experiment' && spec[k]!==s.spec[k]);
        if (!edited) next=savedExperiments.get(spec.experiment);
        restored=Boolean(next);
        if(next && !advanced(spec.experiment) && !advanced(s.spec.experiment) && next.chartId===s.chartId)
          next={...next,viewMode:s.viewMode};
      }
      if (!next) {
        if (switching && advanced(spec.experiment)) Object.assign(spec,preset(spec.experiment,spec.m));
        next=compute(spec,s.runtime);
        next.viewMode=s.viewMode;
        if (next.chartId==='ingoing-ef' || spec.experiment==='horizon') next.viewMode='diagram';
        else if (['photon','bending'].includes(spec.experiment)) next.viewMode='slice';
      }
      if(spec.m!==s.spec.m) s.savedExperiments.clear();
      blackHoleMass.coordinateMass=next.spec.m;
      Object.assign(s, next); error(''); candidates = []; $('[data-candidates]').replaceChildren();
      for (const [k,v] of Object.entries(s.spec)) field(k).value=v;
      guide(); linesMenu(); render();
      if (!restored || !advanced(spec.experiment)) play();
    } catch (e) {
      if (switching) { field('experiment').value = s.spec.experiment; guide(); }
      const reason = e.info?.details?.boundaryId ?? e.info?.code ?? '';
      error(t('输入未生效，图中仍为上次成功运行的实验。','Inputs were not applied. Showing the last successful run. ') + ' ' + reason + ' ' + e.message);
    }
  }
  form.addEventListener('submit', e => { e.preventDefault(); run(); }, opts);
  root.addEventListener('change', e => {
    if (e.target.name === 'experiment') run();
    if (e.target.name === 'displayChart') {
      const playing=Boolean(timer);
      stop();
      try {
        switchChart(s,e.target.value); candidates=[]; $('[data-candidates]').replaceChildren();
        error(''); linesMenu(); render(); if(playing && Number(field('time').value)<Number(field('time').max)) play();
      } catch(err) {field('displayChart').value=s.chartId;error(t('当前事件无法变换。','Cannot transform this event. ')+err.message);}
    }
    if (e.target.name === 'line') {
      stop(); const l = s.worldlinesById[e.target.value];
      if (s.chartId==='ingoing-ef' || advanced(s.spec.experiment)) {
        const T=historyTime(s.selectedEvent.sample.event,s.spec.m), synchronized=atHistoryTime(l,T);
        if (synchronized) {error('');select(synchronized);}
        else {
          const refs=sampleRefs(l);
          select(T>historyTime(refs.at(-1).sample.event,s.spec.m)?refs.at(-1):refs[0]);
          error(t('这个时刻没有可用样本，已定位到轨迹端点。','No sample at this time. Showing the trajectory endpoint.'));
        }
      } else select(atTime(l,s.coordinateTimeCursor) ?? sampleRefs(l)[0]);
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
    if (['circular','inward','outward'].includes(a)) {
      field('perturb').value={circular:0,inward:-.03,outward:.03}[a]; run();
    }
    if (['weak','strong','critical','capture'].includes(a)) {
      const m=field('m').valueAsNumber;
      const [r,interval,impact]={weak:[300,620,60],strong:[30,70,6],critical:[12,23,criticalImpact(1)],capture:[20,40,4]}[a];
      field('r').value=r*m; field('duration').value=interval*m;field('impact').value=impact;
      run();
    }
    if (a === 'emit') {
      stop();
      try {emitLight(s);linesMenu();error('');render();} catch(err){error(err.message);}
    }
    if (a === 'extend') {
      stop();
      try { continueEF(s,field('duration').valueAsNumber);error('');render(); }
      catch(err) {error(err.message);}
    }
    if (a === 'play') { if (timer) stop(); else play(); }
    if (a === 'zoomIn' || a === 'zoomOut') { camera.zoom = Math.max(.2, Math.min(8, camera.zoom * (a === 'zoomIn' ? 1.25 : .8))); draw(); }
    if (a === 'orbit') { camera.yaw += .25; draw(); }
  }, opts);
  const resize = new ResizeObserver(draw); resize.observe(plot);
  return { dispose() {
    stop(); generation++; controller.abort(); resize.disconnect(); unfit(); renderer?.dispose(); root.replaceChildren();
  } };
}
