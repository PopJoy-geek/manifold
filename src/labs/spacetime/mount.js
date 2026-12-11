import { createSpacetimeStore } from './store.js';
import { format, renderDiagram } from './diagram.js';
import { conceptHelp } from './conceptHelp.js';
import { clockSnapshot } from './clockPlayback.js';
import { fitVisibleViewport } from './viewport.js';
import { renderInspector } from './inspector.js';
import {measurementView} from './measurements.js';
import './spacetime.css';

export const createSession = createSpacetimeStore;
const label = (zh, en) => `<span data-zh="${zh}" data-en="${en}"></span>`;

export function mount(root, { session, language, current }) {
  const controls = new AbortController();
  root.innerHTML = `<header class="st-header"><a href="#/geometry" class="st-wordmark">MANIFOLD</a>
    <nav aria-label="Laboratories"><a href="#/geometry">${label('几何实验室', 'Geometry Lab')}</a><strong aria-current="page">${label('时空实验室', 'Spacetime Lab')}</strong><a href="#/spacetime/navigator">${label('时空导航','Navigator')}</a>
      <a class="black-hole-link" href="#/spacetime/schwarzschild/appearance">${label('史瓦西黑洞', 'Schwarzschild Black Hole')}</a></nav>
    <button type="button" data-language></button></header>
    <main class="st-main lab-workspace">
      <section class="lab-stage st-plot"><header><h1>${label('闵可夫斯基探索器', 'Minkowski Explorer')}</h1>
        <div class="st-tabs" role="group" aria-label="Reference frame"><button data-frame="cartesian">${label('实验室系', 'Lab frame')} S</button><button data-frame="boosted">${label('运动系', 'Moving frame')} S′</button></div></header>
        <div class="st-legend"><span class="st-key moving"></span>${label('运动钟','Moving clock')}<span class="st-key rest"></span>${label('实验室静止钟','Lab rest clock')}</div>
        <div data-diagram></div><div data-measure-chart hidden></div>
        <div class="st-playback"><button type="button" data-play></button><label>${label('实验进度','Experiment progress')}<input data-progress type="range" min="0" max="1" step="0.001" value="1"></label></div>
        <div class="st-meters"><div><span>${label('实验室已过时间', 'Elapsed lab time')} Δt</span><strong data-duration></strong></div><div><span>${label('运动钟固有时', 'Moving clock proper time')} τ</span><strong data-proper></strong></div><div><span>${label('静止钟固有时', 'Rest clock proper time')}</span><strong data-stationary></strong></div></div>
      </section>
      <div class="lab-panels"><section class="lab-panel lab-settings st-card st-controls"><h2>${label('实验设置', 'Experiment settings')}</h2>
        <a class="black-hole-link" href="#/spacetime/cosmology">宇宙学 · Cosmology</a> <a class="black-hole-link" href="#/spacetime/gravitational-waves">引力波 · Gravitational waves</a> <a class="lab-switch" href="#/spacetime/wormhole">虫洞 · Wormhole</a> <a class="lab-switch" href="#/spacetime/white-hole">白洞 · White Hole</a> <a class="lab-switch" href="#/spacetime/kerr">${label('克尔黑洞','Kerr black hole')} →</a>
        <a class="lab-switch" href="#/spacetime/schwarzschild">${label('史瓦西时空', 'Schwarzschild spacetime')} →</a>
        <label>${label('比较实验','Comparison experiment')}<select data-measure><option value="clocks" data-zh="惯性钟与间隔" data-en="Clocks and interval"></option><option value="simultaneous" data-zh="同时性的相对性" data-en="Simultaneity"></option><option value="rod" data-zh="运动系中的量杆" data-en="Length contraction"></option><option value="twins" data-zh="双生子重逢" data-en="Twin reunion"></option></select></label>
        <label data-return-control hidden>${label('返程速率 |v|/c','Return speed |v|/c')}<input data-return type="range" min=".05" max=".95" step=".05" value=".75"><output data-return-value></output></label>
        <div class="st-boost"><label for="frame-beta">${label('运动参考系的速度', 'Moving frame speed')} β</label><output for="frame-beta" data-beta-value></output>
        <input id="frame-beta" type="range" min="-0.99" max="0.99" step="0.01"></div>
        <form novalidate><div class="st-fields"><label>${label('时钟速度', 'Clock speed')} vₓ/c<input required name="speed" type="number" step="any"></label>
        <label>${label('实验室时差', 'Lab duration')} Δt (s)<input required name="duration" type="number" step="any"></label></div>
        <details><summary>${label('初始四维事件', 'Initial four-dimensional event')} A</summary><div class="st-fields initial">
        ${['ct', 'x', 'y', 'z'].map((axis, i) => `<label>${axis} (ls)<input name="q${i}" required type="number" step="any"></label>`).join('')}</div></details>
        <button class="st-apply" type="submit">${label('运行时钟实验', 'Run clock experiment')}</button>
        <p data-run-status role="status" aria-live="polite" aria-atomic="true"></p>
        <p class="st-error" role="alert" hidden></p></form>
        ${conceptHelp('clocks')}
        <p data-clock-note class="st-note">${label('两只钟从 A 出发，比较在实验室系 S 同时结束的读数。更换参考系只改变表示。', 'Both clocks start at A. Their final readings are simultaneous in S. Switching frames re-expresses those events.')}</p>
        <details><summary>${label('参考系怎样改变坐标？', 'How do the coordinates change?')}</summary>
        <p>ct′ = γ(ct − βx), x′ = γ(x − βct), γ = 1/√(1 − β²).</p>
        <p class="st-note">${label('β 是 S′ 相对 S 沿 x 方向的速度除以光速。调节 β 可以从另一个参考系观察同一次实验。时钟速度决定钟从 A 出发后经过哪些事件。', 'β is the velocity of S′ along x relative to S, divided by the speed of light. Adjust β to observe the same experiment from another frame. The clock speed determines which events the clock passes after A.')}</p></details>
        <details data-clock-note><summary>${label('数值诊断', 'Numerical diagnostics')}</summary><p class="st-note">${label('RK4 把世界线分成小步计算。范数漂移表示本应守恒的量改变了多少；其余差值把数值结果与解析公式或另一参考系对照。越接近零，一致性越好。','RK4 computes a worldline in small steps. Norm drift measures change in a conserved quantity. The other differences compare the numerical result with a formula or the other frame. Values near zero indicate close agreement.')}</p><dl data-diagnostics></dl></details>
      </section><aside class="lab-panel lab-inspection st-card st-inspector"><pre data-measure-reading hidden></pre><p class="st-note" data-measure-help hidden></p><div data-inspector></div><div class="st-events"><span>${label('选中事件', 'Selected event')}</span><div class="st-tabs"><button data-select="departure">A · ${label('出发', 'Departure')}</button><button data-select="arrival">B · ${label('到达', 'Arrival')}</button></div></div><p data-clock-note class="st-note">${label('从 A 沿运动钟的线读到 B：两点的高度差给出当前系的经过时间，横向距离给出位置变化。切到 S′ 后，再比较检查器里的四个坐标。','Follow the moving clock from A to B. The height change gives elapsed time in the plotted frame; the horizontal change gives displacement. Switch to S′ and compare the four coordinates in the inspector.')}</p>${conceptHelp('diagram')}<p class="st-note">${label('图中投影出 x 和 ct，另两轴见检查器。1 光秒（ls）是光在 1 秒中传播的距离。', 'The plot shows x and ct. All four coordinates appear in the inspector. One light-second (ls) is the distance light travels in one second.')}</p>${conceptHelp('causal')}</aside></div></main>`;
  const query = selector => root.querySelector(selector);
  const form = query('form');
  const slider = query('#frame-beta');
  const config = session.getState().config;
  form.elements.speed.value = config.speed;
  form.elements.duration.value = config.duration;
  config.initial.forEach((v, i) => { form.elements['q' + i].value = v; });
  const unfit = fitVisibleViewport(root);
  const progress = query('[data-progress]'), play = query('[data-play]');
  const meters = ['duration', 'proper', 'stationary'].map(key => query('[data-' + key + ']'));
  const endpoints = [...root.querySelectorAll('[data-select]')];
  let fraction = session.getState().selected === 'departure' ? 0 : 1;
  let drawClocks, readInspector, animation = null;

  const comparison=measurementView(query('[data-measure-chart]'));
  function paint() {
    const state = session.getState();
    const snapshot = clockSnapshot(state, fraction);
    const mode=query('[data-measure]').value,extra=mode!=='clocks';
    for(const sel of ['[data-diagram]','.st-meters','.st-legend','[data-inspector]','.st-events'])query(sel).hidden=extra;
    query('[data-measure-chart]').hidden=query('[data-measure-reading]').hidden=!extra;
    query('[data-return-control]').hidden=mode!=='twins';
    const help=query('[data-measure-help]');help.hidden=!extra;
    if(extra){
      const text={
        twins:['在 A 同步两只钟，旅行者折返后与留守者重逢。假设转向瞬时完成。两段分别沿真实路径积分 dτ=√(1−v²/c²) dt，再相加。','Synchronize both clocks at A. The traveller turns instantaneously and meets the home clock again. Integrate dτ=√(1−v²/c²) dt on each leg and add the readings.'],
        rod:['两条竖直世界线表示量杆的两端在 S 静止。在 S′ 同时记录两端，所得距离为 L′=L√(1−β²)。切换参考系检查两个端点的时刻。','The two ends are at rest in S. Record their positions at the same time in S′ to obtain L′=L√(1−β²). Switch frames to inspect the paired events.'],
        simultaneous:['实线连接 S 同时测量的两个事件；虚线连接 S′ 同时测量的另一对。改变 β，观察实线两端在 S′ 的时间差 Δt′=−γβL（c=1）。','The solid segment joins simultaneous events in S. The dashed segment joins a different pair simultaneous in S′. Vary β to measure Δt′=−γβL for the solid pair (c=1).']
      }[mode][Number(language.get()==='en')];
      if(help.textContent!==text)help.textContent=text;
    }
    for(const note of root.querySelectorAll('[data-clock-note]'))note.hidden=extra;
    if(extra){
      const back=+query('[data-return]').value;query('[data-return-value]').textContent=back.toFixed(2);
      try{query('[data-measure-reading]').textContent=comparison(state,mode,fraction,back,language.get()==='en');}
      catch(error){stopPlayback();query('[data-measure-chart]').hidden=true;
        query('[data-measure-reading]').textContent=(language.get()==='en'?'Comparison unavailable. ':'未能计算本次对照。')+error.message;}
    }
    if(!extra){drawClocks(snapshot);readInspector(snapshot);}
    const values = [snapshot.elapsed, snapshot.moving.properSeconds, snapshot.stationary.properSeconds];
    values.forEach((seconds, i) => { meters[i].textContent = format(seconds, fraction === 1 ? 6 : 2) + ' s'; });
    progress.value = fraction;
    progress.setAttribute('aria-valuetext', format(snapshot.elapsed, 2) + ' s');
    for (const button of endpoints) {
      button.setAttribute('aria-pressed', String(fraction === (button.dataset.select === 'arrival' ? 1 : 0)));
    }
    const en = language.get() === 'en';
    play.textContent = animation !== null ? (en ? 'Pause' : '暂停') :
      fraction === 1 ? (en ? 'Replay' : '重播') : (en ? 'Play' : '播放');
  }
  function stopPlayback() {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
  }
  function startPlayback(from) {
    stopPlayback();
    fraction = from;
    const started = performance.now();
    const span = Math.max(1200, Math.min(6000, session.getState().config.duration * 1000));
    function tick(now) {
      if (!current() || controls.signal.aborted) return;
      fraction = Math.min(1, from + Math.max(0, now - started) / span);
      animation = fraction < 1 ? requestAnimationFrame(tick) : null;
      paint();
    }
    animation = requestAnimationFrame(tick);
    paint();
  }
  let runCount = 0;
  let edited = false;
  let issue = null;
  function showFeedback(state) {
    const en = language.get() === 'en';
    const status = query('[data-run-status]');
    const alert = query('.st-error');
    alert.hidden = !issue;
    alert.textContent = issue ? issue[Number(en)] : '';
    if (issue) { status.textContent = ''; return; }
    if (edited) {
      status.textContent = en ? 'Inputs changed. Run the experiment to update the clocks.' : '参数已修改，点击运行即可更新两只钟的读数。';
      return;
    }
    const mode=query('[data-measure]').value;
    if(mode!=='clocks'){
      status.textContent=mode==='twins'?(en?'Travelling clock follows the two legs shown. Read its elapsed proper time beside the plot.':'旅行钟沿图中两段世界线行进，当前固有时见图旁读数。'):
        (en?'Compare the solid and dashed pairs at one end of the rod. Change β to vary the moving frame.':'比较量杆实线和虚线配对的端点。改变 β 可更换运动参考系。');
      return;
    }
    const moving = format(state.experiment.moving.properSeconds);
    const rest = format(state.experiment.stationary.properSeconds);
    const speed = format(state.config.speed);
    const difference = format(Math.abs(state.experiment.stationary.properSeconds - state.experiment.moving.properSeconds));
    const title = runCount ? (en ? `Run ${runCount} totals.` : `第 ${runCount} 次实验完整结果。`) : (en ? 'Current readings.' : '当前读数。');
    status.textContent = en
      ? `${title} At v/c = ${speed}, the lab clock records ${rest} s and the travelling clock records ${moving} s. Difference: ${difference} s.`
      : `${title}速度 v/c = ${speed} 时，实验室静止钟走过 ${rest} 秒，运动钟走过 ${moving} 秒，两钟相差 ${difference} 秒。`;
  }
  function selectClock(value){stopPlayback();fraction=value;paint();}
  function render(state) {
    if (!current()) return;
    const en = language.get() === 'en';
    query('.st-main').lang = en ? 'en' : 'zh-CN';
    query('.st-header').lang = query('.st-main').lang;
    for (const el of root.querySelectorAll('[data-zh]')) el.textContent = en ? el.dataset.en : el.dataset.zh;
    query('[data-language]').textContent = en ? '中文' : 'English';
    slider.value = state.beta;
    query('[data-beta-value]').textContent = state.beta.toFixed(2);
    for (const btn of root.querySelectorAll('[data-frame]')) btn.setAttribute('aria-pressed', String(btn.dataset.frame === state.chartId));
    const clock = state.experiment.moving;
    const d = clock.diagnostics;
    const diag = [[en ? 'Accepted RK4 steps' : '已接受 RK4 步数', d.acceptedSteps],
    [en ? 'Maximum signed-norm drift' : '带符号范数最大漂移', d.maxAbsoluteDrift],
    [en ? 'Clock vs analytic (s)' : '与解析固有时之差（秒）', d.clockResidual],
    [en ? 'Endpoint residual (ls)' : '终点残差（光秒）', d.endpointResidual],
    [en ? 'Interval difference S / S′ (ls²)' : '两参考系的间隔差（光秒²）', Math.abs(state.frames.interval - state.frames.boostedInterval)]];
    query('[data-diagnostics]').innerHTML = diag.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + format(v) + '</dd></div>').join('');
    drawClocks = renderDiagram(query('[data-diagram]'), state, en,selectClock);
    readInspector = renderInspector(query('[data-inspector]'), state, en);
    paint();
    showFeedback(state);
    document.title = en ? 'Minkowski Explorer · MANIFOLD' : '闵可夫斯基探索器 · MANIFOLD';
  }
  function submit(command) {
    if (!current()) return;
    const result = session.update(command);
    if (!result.ok) {
      issue = ['计算未完成，保留上次结果。' + result.error.message, 'Calculation failed. The last result is still shown. ' + result.error.message];
      slider.value = session.getState().beta;
    } else if (command.type === 'experiment') {
      issue = null;
      edited = false;
      runCount++;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        stopPlayback();
        fraction = 1;
        paint();
      } else startPlayback(0);
    }
    showFeedback(session.getState());
  }
  const options = { signal: controls.signal };
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !current()) return;
    if (button.hasAttribute('data-language')) { language.set(language.get() === 'en' ? 'zh' : 'en'); render(session.getState()); }
    if (button.dataset.frame) submit({ type: 'frame', chartId: button.dataset.frame });
    if (button.dataset.select) {
      stopPlayback();
      fraction = button.dataset.select === 'arrival' ? 1 : 0;
      submit({ type: 'select', selected: button.dataset.select });
    }
    if (button === play) {
      if (animation === null) startPlayback(fraction === 1 ? 0 : fraction);
      else { stopPlayback(); paint(); }
    }
  }, options);
  progress.addEventListener('input', () => {
    stopPlayback();
    fraction = progress.valueAsNumber;
    paint();
  }, options);
  slider.addEventListener('input', () => submit({ type: 'boost', beta: slider.valueAsNumber }), options);
  form.addEventListener('input', e => {
    e.target.removeAttribute('aria-invalid');
    edited = true;
    issue = null;
    showFeedback(session.getState());
  }, options);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const speed = form.elements.speed;
    const duration = form.elements.duration;
    const invalidCoordinate = [...form.querySelectorAll('[name^="q"]')].find(el => !Number.isFinite(el.valueAsNumber));
    let invalid;
    if (!Number.isFinite(speed.valueAsNumber) || Math.abs(speed.valueAsNumber) >= 1) {
      invalid = speed;
      issue = ['请输入大于 −1 且小于 1 的时钟速度，例如 0.6 表示光速的 60%。', 'Enter a clock speed strictly between −1 and 1. For example, 0.6 means 60% of light speed.'];
    } else if (!(duration.valueAsNumber > 0 && Number.isFinite(duration.valueAsNumber))) {
      invalid = duration;
      issue = ['实验室时差必须是大于零的秒数，例如 5。', 'Enter a positive lab duration in seconds, for example 5.'];
    } else if (invalidCoordinate) {
      invalid = invalidCoordinate;
      invalid.closest('details').open = true;
      issue = ['请为初始事件的每个坐标输入一个有限数值；原点可填 0。', 'Enter a finite number for each initial coordinate. Use 0 for the origin.'];
    }
    if (invalid) {
      invalid.setAttribute('aria-invalid', 'true');
      invalid.focus();
      showFeedback(session.getState());
      return;
    }
    submit({
      type: 'experiment', initial: [0, 1, 2, 3].map(i => form.elements['q' + i].valueAsNumber),
      speed: form.elements.speed.valueAsNumber, duration: form.elements.duration.valueAsNumber, beta: session.getState().beta
    });
  }, options);
  query('[data-measure]').addEventListener('change',()=>{stopPlayback();paint();showFeedback(session.getState());},options);
  query('[data-return]').addEventListener('input',paint,options);
  render(session.getState());
  const unsubscribe = session.subscribe(render);
  const resize = new ResizeObserver(() => {
    if (!current() || controls.signal.aborted) return;
    drawClocks = renderDiagram(query('[data-diagram]'), session.getState(), language.get() === 'en',selectClock);
    paint();
  });
  resize.observe(query('[data-diagram]'));
  return {
    scienceState: () => ({clock:clockSnapshot(session.getState(),fraction),mode:query('[data-measure]').value,back:+query('[data-return]').value}),
    dispose() {
      if (controls.signal.aborted) return;
      stopPlayback(); resize.disconnect(); unfit(); controls.abort(); unsubscribe(); root.replaceChildren();
    }
  };
}
