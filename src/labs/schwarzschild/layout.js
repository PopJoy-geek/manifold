const pair = (zh, en) => '<span lang="zh">' + zh + '</span><span lang="en">' + en + '</span>';
const button = (id, zh, en) => '<button type="button" data-action="' + id + '">' + pair(zh, en) + '</button>';
const field = (id, zh, en) => '<label>' + pair(zh, en) + '<input type="number" step="any" required name="' + id + '"></label>';
export function layout(root) {
  root.innerHTML = `<div class="nv"><header class="st-header"><a class="st-wordmark" href="#/geometry">MANIFOLD</a><nav><a href="#/geometry">Geometry</a><a href="#/spacetime/minkowski">Minkowski</a><a href="#/spacetime/navigator">Navigator</a></nav>${button('language','English','中文')}</header>
  <main class="lab-workspace"><section class="lab-stage"><h1>${pair('史瓦西外部时空','Schwarzschild exterior')}</h1>
  <div class="nv-tabs">${button('slice','弯曲空间截面','Curved spatial section')}${button('diagram','半径–时间图','Radius–time diagram')}${button('volume','2+1 时空图','2+1 diagram')}</div>
  <div data-plot-key></div><div class="nv-plot" tabindex="0" aria-label="Schwarzschild spacetime"></div>
  <output data-observable></output><div class="st-playback">${button('play','播放 / 暂停','Play / Pause')}<label><output data-time></output><input name="time" type="range" aria-label="Time navigation" step="1" min="0"></label></div></section>
  <div class="lab-panels"><section class="lab-panel lab-settings st-card"><h2>${pair('实验设置','Experiment settings')}</h2>
  <form><label>${pair('实验','Experiment')}<select name="experiment"></select></label>
  ${field('m','几何质量 m','Geometric mass m')}<div class="nv-fields">${field('r','初始半径 r（钟 A）','Initial radius r (clock A)')}${field('rB','钟 B 半径','Clock B radius')}</div>
  <div class="nv-fields">${field('t','起始坐标时 t','Initial coordinate time t')}${field('duration','积分区间长度','Integration interval')}</div>
  <div class="nv-fields">${field('theta','极角 θ (rad)','Polar angle θ (rad)')}${field('phi','方位角 φ (rad)','Azimuth φ (rad)')}</div>
  <label>${pair('光线方向','Ray direction')}<select name="direction"></select></label>
  <div class="nv-fields">${field('ur','径向四速度 Uʳ','Radial four-velocity Uʳ')}${field('uphi','角四速度 Uφ','Angular four-velocity Uφ')}</div>
  <p data-guide></p><p data-warning role="status"></p><button type="submit">${pair('运行实验','Run experiment')}</button></form>
  <p data-error role="alert" hidden></p><hr><label>${pair('查看世界线','Inspect worldline')}<select name="line"></select></label>
  <label><input type="checkbox" name="si">${pair('读数使用国际单位','Show readings in SI')}</label>
  <div class="nv-tools">${button('zoomIn','放大','Zoom in')}${button('zoomOut','缩小','Zoom out')}${button('orbit','旋转视角','Rotate view')}</div><div data-candidates></div></section>
  <aside class="lab-panel lab-inspection st-card"><h2>${pair('事件检查器','Event inspector')}</h2><pre data-event></pre><pre data-results></pre>
  <details open><summary>${pair('怎样读这张图','Reading the plot')}</summary><p data-view-help></p></details><details open><summary>${pair('坐标与参考观察者','Coordinates and observer')}</summary><p>${pair('t 是远处静止钟标定的坐标时间；τ 是随身钟的读数。静止钟由外力保持半径，自由落体粒子沿测地线运动。面积半径 r 表示球面面积为 4πr²，沿径向量尺测得的距离元是 dr/√f。','Coordinate time t is calibrated by a stationary clock at infinity. Proper time τ is what a carried clock reads. A static clock needs support. A freely falling particle follows a geodesic. Areal radius r gives a sphere of area 4πr². A radial ruler on a static slice measures dr/√f.')}</p><pre data-frame></pre></details>
  <details open><summary>${pair('单位与适用范围','Units and domain')}</summary><p>${pair('内部 c = G = 1，L₀ = 1000 m。输入和图轴使用内部坐标。长度单位为 L₀，时间单位为 L₀/c。几何质量 m = GM/(c²L₀)，对应物理质量 M = mc²L₀/G。r = 2m 是静态坐标边界；物理曲率奇点 r = 0 在图册外。','Internally c = G = 1 and L₀ = 1000 m. Inputs and axes use internal coordinates. Length and time units are L₀ and L₀/c. Geometric mass m = GM/(c²L₀) corresponds to physical mass M = mc²L₀/G. The static chart ends at r = 2m. The curvature singularity at r = 0 lies outside this chart.')}</p><pre data-units></pre></details>
  <details open><summary>${pair('度规与曲率','Metric and curvature')}</summary><p>${pair('度规 g 给出局部时空间隔，逆度规 g⁻¹ 用于升指标。连接 Γ 决定自由落体坐标加速度。真空中 Ricci 张量为零，潮汐曲率仍可由 K 测出。','The metric g gives local spacetime intervals. Its inverse raises indices. The connection Γ determines coordinate acceleration in free fall. In vacuum the Ricci tensor vanishes, while tidal curvature is still measurable through K.')}</p><pre data-math></pre></details></aside></div></main></div>`;
}
