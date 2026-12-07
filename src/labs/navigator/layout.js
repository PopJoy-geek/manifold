import { conceptHelp } from '../spacetime/conceptHelp.js';

const dual = (zh, en) => '<span lang="zh">' + zh + '</span><span lang="en">' + en + '</span>';
const btn = (id, zh, en) => '<button type="button" data-action="' + id + '">' + dual(zh, en) + '</button>';
const sel = (key, zh, en) => '<label>' + dual(zh, en) + '<select name="' + key + '"></select></label>';
const field = (key, text, value = '0') => '<label>' + text + '<input name="' + key + '" type="number" required step="any" value="' + value + '"></label>';
const tabs = [['diagram', '1+1 时空图', '1+1 diagram'], ['volume', '2+1 时空图', '2+1 diagram'], ['slice', '空间切片', 'Spatial slice']];
export function layout(root) {
  root.innerHTML = `<div class="nv"><header class="st-header"><a class="st-wordmark" href="#/geometry">MANIFOLD</a><nav><a href="#/geometry">Geometry</a><a href="#/spacetime/minkowski">Minkowski</a><a href="#/spacetime/schwarzschild">${dual('史瓦西时空', 'Schwarzschild spacetime')}</a>
  <a class="black-hole-link" href="#/spacetime/white-hole">白洞 · White Hole</a> <a class="black-hole-link" href="#/spacetime/wormhole">虫洞 · Wormhole</a> <a class="black-hole-link" href="#/spacetime/kerr">Kerr · 克尔黑洞</a> <a class="black-hole-link" href="#/spacetime/schwarzschild/appearance">${dual('史瓦西黑洞', 'Schwarzschild Black Hole')}</a></nav>${btn('language', 'English', '中文')}</header>
  <main class="lab-workspace"><section class="lab-stage nv-chart"><h1>${dual('时空导航', 'Spacetime Navigator')}</h1>
  <div class="nv-tabs">${tabs.map(([k, z, e]) => btn(k, z, e)).join('')}</div>
  <p data-info></p><div class="nv-plot" tabindex="0" aria-label="Spacetime view"></div></section>
  <div class="lab-panels"><div class="lab-panel lab-settings">  <section class="st-card"><h2>${dual('时间导航', 'Time navigation')}</h2>
  <label>t · s <output data-time></output><input type="range" name="time" step="any"></label>
  <div class="nv-tools">${[['Home', '起点', 'Home'], ['ArrowLeft', '上一个样本', 'Previous'], ['ArrowRight', '下一个样本', 'Next'], ['End', '终点', 'End']].map(x => btn(...x)).join('')}</div>
  ${field('cursor', dual('浏览坐标时 t（秒）', 'Browse coordinate time t (s)'))}<p data-history></p>${conceptHelp('clocks')}<div data-advance>${field('extension',dual('追加实验室时长（秒）','Additional lab duration (s)'),'1')}${btn('advance','推进观察者世界线','Extend observer worldline')}</div></section>
  <section class="st-card"><h2>${dual('显示设置', 'View settings')}</h2>
  <div class="nv-tools">${btn('zoomOut', '缩小', 'Zoom out')}${btn('zoomIn', '放大', 'Zoom in')}${btn('left', '左转', 'Orbit left')}${btn('right', '右转', 'Orbit right')}${btn('up', '向上转', 'Tilt up')}${btn('down', '向下转', 'Tilt down')}${btn('panLeft', '左移', 'Pan left')}${btn('pan', '右移', 'Pan right')}${btn('panUp', '上移', 'Pan up')}${btn('panDown', '下移', 'Pan down')}${btn('reset', '重置视图', 'Reset view')}</div><div class="nv-fields">${sel('chart', '惯性坐标系', 'Inertial chart')}${sel('axis1', '第一空间轴', 'First spatial axis')}${sel('axis2', '第二空间轴', 'Second spatial axis')}${sel('filter', '隐藏轴处理', 'Hidden coordinates')}${sel('sliceAxis', '切片函数 F', 'Slice function F')}</div>
  ${conceptHelp('views')}<div data-fixed class="nv-fields">${['x', 'y', 'z'].map((v, i) => field('fixed' + (i + 1), v + ' (ls)')).join('')}</div>
  <label><input type="checkbox" name="cones" checked>${dual('精确闵可夫斯基光锥', 'Exact Minkowski cone')}</label><div data-layers></div>
  <details><summary>${dual('操作与手势', 'Controls and gestures')}</summary><p>${dual('滚动控制区或说明区查看内容，Ctrl 或 ⌘ 加滚轮缩放图形。触屏在图外滑动翻页，图内点击选事件、拖动平移或旋转、双指缩放。三维视图按 Shift 拖动可平移。时间轴支持方向键和 Home / End。启用摄像头后，张开一只手移动视图，张开双手改变间距缩放。', 'Scroll the controls or inspector to read more. Ctrl or ⌘ plus scroll zooms the plot. On touchscreens swipe outside the plot to scroll; inside it tap to pick, drag to pan or orbit, and pinch to zoom. Shift-drag pans a 3D view. Use arrows or Home / End on the timeline. With the camera enabled, move an open palm to pan or orbit, or spread two open palms to zoom.')}</p>
  ${btn('start', '启用摄像头', 'Start camera')}${btn('stop', '关闭摄像头', 'Stop camera')} <output data-camera></output><video hidden muted playsinline></video></details></section>
  <section class="st-card"><h2>${dual('世界线编辑器', 'Worldline editor')}</h2><p>${dual('初始事件决定从哪里、何时出发。给粒子的 x 速度填 0.6、y 和 z 填 0，表示沿 x 以 0.6 倍光速飞行。光线始终以光速传播，三个输入只指定方向。', 'The initial event sets where and when the trip starts. For a particle, velocities (0.6, 0, 0) mean motion along x at 60% of light speed. A light ray always travels at light speed; its three inputs specify its direction.')}</p><form><div class="nv-fields"><label>${dual('名称', 'Name')}<input name="title" maxlength="60" required></label>${sel('role', '角色', 'Role')}${field('duration', 'Δt (s)', '5')}</div>
  <fieldset><legend>${dual('S 系初始事件（光秒）', 'Initial event in S (ls)')}</legend><div class="nv-fields">${['ct', 'x', 'y', 'z'].map((v, i) => field('q' + i, v)).join('')}</div></fieldset>
  <fieldset><legend>${dual('S 系速度 v/c 或光线方向', 'Velocity v/c or ray direction in S')}</legend><div class="nv-fields">${['x', 'y', 'z'].map((v, i) => field('v' + i, v)).join('')}</div></fieldset>
  <div class="nv-tools">${btn('create', '创建新线', 'Create new')}${btn('save', '保存修改', 'Save edits')}${btn('corner', '在选中事件改变速度', 'Change velocity at selection')}${btn('delete', '删除当前线', 'Delete selected')}</div></form></section><p data-error role="alert" hidden></p></div>
  <aside class="st-card lab-panel lab-inspection"><div data-candidates></div><h2>${dual('事件与观察者', 'Event and observer')}</h2>${sel('line', '当前世界线', 'Selected worldline')}
  <pre data-event></pre>${sel('observer', '观察者标架', 'Observer frame')}${field('beta', 'βₓ (v/c)', '.6')}
  <pre data-frame></pre>${conceptHelp('observer')}<p data-slice></p><p data-caption></p><p data-reading></p><p class="nv-intro">${dual('先在“当前世界线”选择 Particle B，再点“终点”。图上的点是粒子抵达的事件。切换上方的视图，可以从不同角度查看同一事件。', 'Choose Particle B under Selected worldline, then press End. The marked point is the particle’s arrival event. Switch views to see the same event from different perspectives.')}</p>${conceptHelp('diagram')}<p class="nv-legend">${dual('光线为虚线。光锥截面内为类时，边界类光，截面外为类空。上方实线为未来，下方虚线为过去。隐藏方向的光线可投影到锥内。', 'Dashed worldlines are light rays. Within the cone section the interior is timelike, boundary null and exterior spacelike. Solid upper rays point to the future, dashed lower rays to the past. Hidden motion can project inside the cone.')}</p>
  ${conceptHelp('causal')}</aside></div></main></div>`;
}
