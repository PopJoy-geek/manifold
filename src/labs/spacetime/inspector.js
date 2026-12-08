import { format } from './diagram.js';

export function renderInspector(host, state, en) {
  const { frames, chartId, beta } = state;
  const active = frames[chartId], name = chartId === 'boosted' ? 'S′' : 'S';
  const t = (zh, eng) => en ? eng : zh;
  const f = format;
  const vector = a => '(' + a.map(x => f(x)).join(', ') + ')';
  const cell = key => '<span data-readout="' + key + '"></span>';
  const row = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
  host.innerHTML = `<h2>${t('事件检查器', 'Event inspector')} ${cell('event')}</h2>
    <p>${t('闵可夫斯基时空 · 笛卡尔坐标', 'Minkowski spacetime · Cartesian coordinates')}</p>
    <h3>${t('同一事件的坐标', 'Coordinates of the same event')}</h3>
    <table><thead><tr><th>${t('轴', 'Axis')}</th><th>S</th><th>S′</th></tr></thead><tbody>
    ${['ct', 'x', 'y', 'z'].map((axis, i) => `<tr><th>${axis} <small>ls</small></th><td>${cell('s'+i)}</td><td>${cell('b'+i)}</td></tr>`).join('')}</tbody></table>
    <dl>${row(t('当前参考系', 'Active frame'), name)}
    ${row(t('S′ 相对 S 的速度', 'Speed of S′ relative to S') + ' β', f(beta))}
    ${row(t('坐标时', 'Coordinate time') + ' t' + (name === 'S′' ? '′' : ''), cell('time'))}
    ${row(t('自出发的坐标时差', 'Coordinate time since A'), cell('dt'))}</dl>
    <h3>${t('洛伦兹不变量', 'Lorentz invariants')}</h3>
    <dl>${row(t('自出发的间隔', 'Interval from A') + ' Δs²', cell('interval'))}
    ${row(t('位移类型', 'Displacement'), cell('kind'))}
    ${row(t('运动钟固有时', 'Moving clock proper time') + ' τ', cell('proper'))}</dl>
    <h3>${t('观测者测量', 'Observer measurements')}</h3>
    <dl>${row(t('在当前系中的速度', 'Velocity in this frame') + ' vₓ/c', f(active.velocity[1] / active.velocity[0]))}
    ${row(t('四速度', 'Four-velocity') + ' U', vector(active.velocity))}</dl>
    <p>${t('坐标随参考系改变。固有时是随钟同行者在两个事件间读出的时间。', 'Coordinates depend on the frame. Proper time is the time a clock carries between two events.')}</p>`;
  const cells = Object.fromEntries([...host.querySelectorAll('[data-readout]')].map(el => [el.dataset.readout, el]));
  return snapshot => {
    const { moving, fraction } = snapshot;
    cells.event.textContent = fraction === 0 ? 'A' : fraction === 1 ? 'B' : t('途中', 'In transit');
    for (let i = 0; i < 4; i++) {
      cells['s'+i].textContent = f(moving.cartesian[i]);
      cells['b'+i].textContent = f(moving.boosted[i]);
    }
    cells.time.textContent = f(moving[chartId][0]) + ' s';
    cells.dt.textContent = f(moving[chartId][0] - active.moving[0][0]) + ' s';
    cells.proper.textContent = f(moving.properSeconds) + ' s';
    // The inertial clock joins the endpoints by one timelike geodesic.
    cells.interval.textContent = f(frames.arrivalInterval * fraction ** 2) + ' ls²';
    cells.kind.textContent = fraction === 0 ? t('零位移','zero') : t('类时','timelike');
  };
}
