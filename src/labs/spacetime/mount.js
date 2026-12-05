import { createSpacetimeStore } from './store.js';
import { format, renderDiagram } from './diagram.js';
import { renderInspector } from './inspector.js';
import './spacetime.css';

export const createSession = createSpacetimeStore;
const label = (zh, en) => `<span data-zh="${zh}" data-en="${en}"></span>`;

export function mount(root, { session, language, current }) {
  const controls = new AbortController();
  root.innerHTML = `<header class="st-header"><a href="#/geometry" class="st-wordmark">MANIFOLD</a>
    <nav aria-label="Laboratories"><a href="#/geometry">${label('几何实验室', 'Geometry Lab')}</a><strong aria-current="page">${label('时空实验室', 'Spacetime Lab')}</strong><a href="#/spacetime/navigator">${label('时空导航','Navigator')}</a></nav>
    <button type="button" data-language></button></header>
    <main class="st-main"><div class="st-inner"><h1>${label('闵可夫斯基探索器', 'Minkowski Explorer')}</h1>
      <p class="st-lead">${label('比较两个惯性系中的同一事件，读取沿世界线运行的时钟。', 'Compare one event in two inertial frames and read the clocks along their worldlines.')}</p>
      <div class="st-work"><section class="st-card st-plot"><header><h2>${label('时空图', 'Spacetime diagram')}</h2>
        <div class="st-tabs" role="group" aria-label="Reference frame"><button data-frame="cartesian">${label('实验室系', 'Lab frame')} S</button><button data-frame="boosted">${label('运动系', 'Moving frame')} S′</button></div></header>
        <div class="st-legend"><span class="st-key moving"></span>${label('运动钟', 'Moving clock')}<span class="st-key rest"></span>${label('实验室静止钟', 'Lab rest clock')}</div>
        <div data-diagram></div>
        <div class="st-events"><span>${label('选中事件', 'Selected event')}</span><div class="st-tabs"><button data-select="departure">A · ${label('出发', 'Departure')}</button><button data-select="arrival">B · ${label('到达', 'Arrival')}</button></div></div>
        <p class="st-note">${label('图中投影出 x 和 ct，另两轴见检查器。1 光秒（ls）是光在 1 秒中传播的距离。', 'The plot shows x and ct. All four coordinates appear in the inspector. One light-second (ls) is the distance light travels in one second.')}</p>
        <div class="st-meters"><div><span>${label('实验室坐标时差', 'Lab coordinate duration')} Δt</span><strong data-duration></strong></div><div><span>${label('运动钟固有时', 'Moving clock proper time')} τ</span><strong data-proper></strong></div><div><span>${label('静止钟固有时', 'Rest clock proper time')}</span><strong data-stationary></strong></div></div>
      </section>
      <aside class="st-card st-inspector" data-inspector></aside>
      <section class="st-card st-controls"><h2>${label('实验设置', 'Experiment settings')}</h2>
        <div class="st-boost"><label for="frame-beta">${label('运动参考系的速度', 'Moving frame speed')} β</label><output for="frame-beta" data-beta-value></output>
        <input id="frame-beta" type="range" min="-0.99" max="0.99" step="0.01"></div>
        <form><div class="st-fields"><label>${label('时钟速度', 'Clock speed')} vₓ/c<input required name="speed" type="number" step="any"></label>
        <label>${label('实验室时差', 'Lab duration')} Δt (s)<input required name="duration" type="number" step="any"></label></div>
        <details><summary>${label('初始四维事件', 'Initial four-dimensional event')} A</summary><div class="st-fields initial">
        ${['ct', 'x', 'y', 'z'].map((axis, i) => `<label>${axis} (ls)<input name="q${i}" required type="number" step="any"></label>`).join('')}</div></details>
        <button class="st-apply" type="submit">${label('运行时钟实验', 'Run clock experiment')}</button></form>
        <p class="st-note">${label('两只钟从 A 出发，比较在实验室系 S 同时结束的读数。更换参考系只改变表示。', 'Both clocks start at A. Their final readings are simultaneous in S. Switching frames re-expresses those events.')}</p>
        <details><summary>${label('参考系怎样改变坐标？', 'How do the coordinates change?')}</summary>
        <p>ct′ = γ(ct − βx), x′ = γ(x − βct), γ = 1/√(1 − β²).</p>
        <p class="st-note">${label('β 是 S′ 相对 S 沿 x 方向的速度除以光速。调节 β 可以从另一个参考系观察同一次实验。时钟速度决定钟从 A 出发后经过哪些事件。', 'β is the velocity of S′ along x relative to S, divided by the speed of light. Adjust β to observe the same experiment from another frame. The clock speed determines which events the clock passes after A.')}</p></details>
        <details><summary>${label('数值诊断', 'Numerical diagnostics')}</summary><dl data-diagnostics></dl></details>
      </section></div><p class="st-error" role="alert" hidden></p></div></main>`;
  const query = selector => root.querySelector(selector);
  const form = query('form');
  const slider = query('#frame-beta');
  const config = session.getState().config;
  form.elements.speed.value = config.speed;
  form.elements.duration.value = config.duration;
  config.initial.forEach((v, i) => { form.elements['q' + i].value = v; });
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
    for (const btn of root.querySelectorAll('[data-select]')) btn.setAttribute('aria-pressed', String(btn.dataset.select === state.selected));
    const clock = state.experiment.moving;
    query('[data-duration]').textContent = format(clock.coordinateSeconds) + ' s';
    query('[data-proper]').textContent = format(clock.properSeconds) + ' s';
    query('[data-stationary]').textContent = format(state.experiment.stationary.properSeconds) + ' s';
    const d = clock.diagnostics;
    const diag = [[en ? 'Accepted RK4 steps' : '已接受 RK4 步数', d.acceptedSteps],
    [en ? 'Maximum signed-norm drift' : '带符号范数最大漂移', d.maxAbsoluteDrift],
    [en ? 'Clock vs analytic (s)' : '与解析固有时之差（秒）', d.clockResidual],
    [en ? 'Endpoint residual (ls)' : '终点残差（光秒）', d.endpointResidual],
    [en ? 'Interval difference S / S′ (ls²)' : '两参考系的间隔差（光秒²）', Math.abs(state.frames.interval - state.frames.boostedInterval)]];
    query('[data-diagnostics]').innerHTML = diag.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + format(v) + '</dd></div>').join('');
    renderDiagram(query('[data-diagram]'), state, en);
    renderInspector(query('[data-inspector]'), state, en);
    document.title = en ? 'Minkowski Explorer · MANIFOLD' : '闵可夫斯基探索器 · MANIFOLD';
  }
  function submit(command) {
    if (!current()) return;
    const result = session.update(command);
    const alert = query('.st-error');
    alert.hidden = result.ok;
    if (!result.ok) {
      alert.textContent = (language.get() === 'en' ? 'Check the inputs. ' : '请检查输入。') + result.error.message;
      slider.value = session.getState().beta;
    }
  }
  const options = { signal: controls.signal };
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !current()) return;
    if (button.hasAttribute('data-language')) { language.set(language.get() === 'en' ? 'zh' : 'en'); render(session.getState()); }
    if (button.dataset.frame) submit({ type: 'frame', chartId: button.dataset.frame });
    if (button.dataset.select) submit({ type: 'select', selected: button.dataset.select });
  }, options);
  slider.addEventListener('input', () => submit({ type: 'boost', beta: slider.valueAsNumber }), options);
  form.addEventListener('submit', event => {
    event.preventDefault();
    submit({
      type: 'experiment', initial: [0, 1, 2, 3].map(i => form.elements['q' + i].valueAsNumber),
      speed: form.elements.speed.valueAsNumber, duration: form.elements.duration.valueAsNumber, beta: session.getState().beta
    });
  }, options);
  render(session.getState());
  const unsubscribe = session.subscribe(render);
  return {
    dispose() {
      if (controls.signal.aborted) return;
      controls.abort(); unsubscribe(); root.replaceChildren();
    }
  };
}
