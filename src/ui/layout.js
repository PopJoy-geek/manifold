import packageInfo from '../../package.json' with { type: 'json' };
const sphereIcon = `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="15"/><ellipse cx="20" cy="20" rx="7" ry="15"/><ellipse cx="20" cy="20" rx="15" ry="6"/><path d="M5 20h30M20 5v30"/></svg>`;

import { FORMULA_SECTIONS } from './formulaPanel.js';
import { transformationMarkup } from './transformationPanel.js';
import { helpButton, mathHelpMarkup } from './mathHelp.js';
const FIELD_HELP = {
  angles:'coordinates', position:'embedding', velocity:'vector', speed:'norm', acceleration:'acceleration',
  parallelAngle:'parallelTransport', parallelStatus:'parallelTransport', holonomy:'holonomy',
  signedArea:'holonomy', areaRatio:'holonomy', holonomyDifference:'holonomy',
};

function inspectorSection(section) {
  const local = section.id !== 'curvature';
  const helpId = section.id === 'parallel' ? 'parallelTransport' : section.id;
  return `<details class="math-section" data-math-section="${section.id}" ${['coordinates','metric','curvature'].includes(section.id) ? 'open' : ''} aria-labelledby="math-${section.id}">
    <summary class="math-heading"><h3 id="math-${section.id}">${section.title}</h3><span class="math-symbol" aria-hidden="true">${section.symbol}</span></summary>
    <div class="formula-reference">${section.reference.map((_, i) => `<div class="formula-row" data-reference="${section.id}-${i}" tabindex="0" role="region" aria-label="${section.title} identity ${i + 1}"></div>`).join('')}</div>
    <p class="formula-note">${section.note}</p>${helpButton(helpId)}
    ${local ? '<p class="formula-empty" data-point-empty>Select P to evaluate here.</p>' : ''}
    <div class="formula-values" ${local ? 'data-point-values hidden' : ''}>
      <span class="formula-caption">${local ? 'AT P · t = 0' : 'CURVATURE'}</span>
      ${section.fields.map((key) => `<div class="formula-row" data-formula="${key}" tabindex="0" role="region" aria-label="${section.title} current ${key}"></div>${FIELD_HELP[key] ? helpButton(FIELD_HELP[key], {angles:"坐标说明",position:"X(P) 是什么？",velocity:"速度分量",speed:"模长是什么？",acceleration:"加速度是什么？",parallelAngle:"平行向量初方向",parallelStatus:"平行移动状态",holonomy:"和乐角",signedArea:"有符号球面面积",areaRatio:"面积除以 R²",holonomyDifference:"和乐角与曲率面积之差"}[key]) : ""}`).join('')}
    </div>
  </details>`;
}

export function mountLayout(root) {
  root.innerHTML = `
    <header class="app-header">
      <a class="brand" href="./" aria-label="MANIFOLD home"><span class="brand-mark">${sphereIcon}</span><span>MANIFOLD<span class="brand-subtitle">RIEMANNIAN GEOMETRY LABORATORY</span></span></a>
      <div class="header-meta"><span class="version">v${packageInfo.version}</span></div>
      <nav class="geometry-labs" aria-label="Laboratories">
        <a class="lab-switch" href="#/spacetime/minkowski">Spacetime Lab ↗</a>
        <a class="black-hole-link" href="#/spacetime/wormhole">虫洞 · Wormhole</a> <a class="black-hole-link" href="#/spacetime/white-hole">白洞 · White Hole</a> <a class="black-hole-link" href="#/spacetime/kerr">Kerr · 克尔黑洞</a> <a class="black-hole-link" href="#/spacetime/schwarzschild/appearance"><span lang="zh-CN">史瓦西黑洞</span> · Black Hole</a>
      </nav>
    </header>
    <main class="workspace">
      <aside class="sidebar" aria-label="Laboratory controls">
        <div class="panel-heading"><span>EXPLORER</span><span class="panel-meta" data-manifold-symbol>S²</span></div>
        <section class="tool-section">
          <div class="section-heading"><h2>Manifold</h2><span class="active-tag">ACTIVE</span></div>
          <label class="number-label">Select manifold<select name="manifold" data-manifold-select><option value="sphere">Sphere</option><option value="plane">Euclidean Plane</option><option value="cylinder">Cylinder</option><option value="saddle">Saddle</option><option value="torus">Torus</option></select></label>
          <a class="black-hole-link" href="#/geometry/sculptor">几何雕塑台 · Geometry Sculptor</a> <a class="black-hole-link" href="#/spacetime/cosmology">宇宙学 · Cosmology</a> <a class="black-hole-link" href="#/spacetime/gravitational-waves">引力波 · Gravitational waves</a> <div class="geometry-card"><span class="geometry-icon">${sphereIcon}</span><div><strong data-manifold-name>2-sphere</strong><span data-manifold-description>Round sphere · S²</span></div><span class="selection-dot" aria-hidden="true"></span></div>
          <div class="property" data-radius-control><label for="radius">Radius <i>R</i></label><span class="fixed-tag" data-radius-range>0.5–2.5</span></div>
          <div class="fixed-value" data-radius-control><input id="radius" name="radius" type="number" min="0.5" max="2.5" step="any" aria-describedby="radius-help" value="1" /><span>unit</span></div>
          <p class="field-help" data-radius-control id="radius-help">Edit R with the input. Two-hand gestures zoom the camera; they do not change geometry.</p><span data-sphere-controls>${helpButton("sphere", "球面与半径说明")}</span>
          <div class="property" data-shape-control><label for="shapeParameter">Shape parameter <i>a</i></label><span class="fixed-tag" data-shape-range>0.1–10</span></div>
          <div class="fixed-value" data-shape-control><input id="shapeParameter" name="shapeParameter" type="number" min="0.1" max="10" step="any" value="1" /><span>a</span></div>
          <p class="field-help" data-shape-control>Edit a to change the Saddle curvature and geometry. Camera zoom never changes a.</p>${helpButton("saddle", "鞍面与形状参数说明")}
          <div class="property" data-torus-control><label for="torusR">Major radius <i>R</i></label><span class="fixed-tag" data-torus-range>R &gt; r</span></div>
          <div class="number-pair" data-torus-control>
            <label>R<input id="torusR" name="torusR" type="number" min="0.4" max="5" step="any" value="2" /></label>
            <label>r<input id="torusr" name="torusr" type="number" min="0.1" max="2.4" step="any" value="0.75" /></label>
          </div>
          <p class="field-help" data-torus-control>Edit R and r with the ring-torus constraint R &gt; r &gt; 0. Camera zoom never changes them.</p>${helpButton("torus", "环面与半径说明")}
          <div data-height-control hidden><label class="number-label">Display height<input name="height" data-manifold-height type="number" min="1" max="8" step="any" value="3" /></label></div>
          <label class="number-label" data-coordinate-system-control>Coordinate system<select name="coordinate-system" data-coordinate-system><option value="spherical">Spherical Coordinates</option><option value="stereographic">Stereographic Coordinates</option></select></label>
          <div class="help-links">${helpButton("spherical", "球坐标说明")}${helpButton("stereographic", "立体投影说明")}</div>
          <label class="number-label" data-visualization-control>Visualization<select name="visualization" data-visualization><option value="sphere">3D Sphere</option><option value="chart">2D Coordinate Chart</option><option value="split">Split View</option></select></label>
          ${helpButton("coordinates", "坐标系与显示方式有什么区别？")}<p class="field-help" data-chart-limitation data-sphere-controls>Spherical coordinates have pole singularities and a periodic longitude seam; the sphere is smooth.</p>
        </section>
        <section class="tool-section">
          <div class="section-heading"><h2>Point <i>P</i></h2><span class="panel-meta" data-point-status>NOT SELECTED</span></div>
          <form data-point-form data-spherical-controls data-sphere-controls>
            <div class="number-pair"><label>θ · degrees<input name="theta" type="number" value="60" min="0.0001" max="179.9999" step="any" required /></label><label>φ · degrees<input name="phi" type="number" value="305" step="any" required /></label></div>
            <div class="button-pair"><button type="submit" class="action-button">Apply point</button><button type="button" class="quiet-button" data-clear disabled>Clear</button></div>
          </form>
          <form data-stereo-point-form data-sphere-controls hidden>
            <div class="number-pair"><label>u<input name="u" type="number" step="any" value="1" required></label><label>v<input name="v" type="number" step="any" value="-1" required></label></div>
            <button class="action-button" type="submit">Apply chart point</button><button class="quiet-button" type="button" data-clear>Clear</button>
          </form>
          <form data-generic-point-form hidden>
            <div class="number-pair"><label><span data-generic-coordinate-label="0">x</span><input name="coordinate0" type="number" step="any" value="0" required /></label><label><span data-generic-coordinate-label="1">y</span><input name="coordinate1" type="number" step="any" value="0" required /></label></div>
            <button class="action-button" type="submit">Apply coordinates</button>
          </form>
          <p class="field-help">Click the surface to select. Drag the gold point to move it.</p>${helpButton("point", "点 P 与位置说明")}
        </section>
        <section class="tool-section">
          <div class="section-heading"><h2>Tangent Vector</h2><span class="panel-meta">AT P</span></div>
          <div class="number-pair"><label><span data-vector-label="0">vθ · rad/t</span><input name="thetaDot" data-component="thetaDot" type="number" value="0.35" min="-2" max="2" step="any" disabled /></label><label><span data-vector-label="1">vφ · rad/t</span><input name="phiDot" data-component="phiDot" type="number" value="0.65" min="-2" max="2" step="any" disabled /></label></div>
          <p class="field-help" data-vector-help>Coordinate components, not unit-basis components. Arrow length = 0.6 × speed.</p>
          <p class="model-readout" data-speed>Select P to define a vector.</p>
          <button class="quiet-button" data-zero-vector disabled>Zero vector</button><div class="help-links">${helpButton("vector", "切向量说明")}${helpButton("norm", "速度与模长")}</div>
        </section>
        <section class="tool-section">
          <div class="section-heading"><h2>Geodesic</h2><span class="panel-meta">RK4</span></div>
          <label class="number-label">Affine duration<input name="duration" data-duration type="number" min="0" max="20" step="any" value="6" /></label>
          <p class="field-help">Fixed step 0.01. Recomputed when geometry, P or v changes.</p>
          <p class="solver-status" data-solver-status role="status">Select P to trace a geodesic.</p>
          <p class="field-help" data-solver-detail></p><div class="help-links">${helpButton("geodesic", "测地线说明")}${helpButton("time", "仿射时长")}${helpButton("rk4", "RK4 与误差")}</div>
        </section>
        <section class="tool-section">
          <div class="section-heading"><h2>Parallel Transport</h2><span class="panel-meta">CHRISTOFFEL</span></div>
          <label class="number-label">Path<select name="parallel-path" data-parallel-path><option value="geodesic">Current geodesic</option><option value="equator">Equator Loop</option><option value="latitude">Latitude Circle</option><option value="octant">Spherical Octant Triangle</option><option value="octant-reverse">Reversed Octant Triangle</option><option value="drawn">Drawn Path</option></select></label>
          <div class="button-pair"><button type="button" class="action-button" data-path-finish disabled>Finish path</button><button type="button" class="quiet-button" data-path-close disabled>Close path</button><button type="button" class="quiet-button" data-path-clear disabled>Clear path</button></div>
          <p class="field-help" data-drawn-path-status>Choose Draw Path, then drag on the sphere. Captured points are actual sphere positions.</p>
          <label class="number-label">Initial vector angle · degrees<input name="parallel-angle" data-parallel-angle type="number" min="0" max="360" step="any" value="90" disabled /></label>
          <p class="field-help">Measured in the tangent plane from the current path tangent. Positive angles follow the oriented tangent basis.</p>
          <p class="solver-status" data-transport-status role="status">Select P and a nonzero tangent to transport.</p>
          <p class="field-help" data-transport-detail></p>
          <div class="help-links">${helpButton("parallelTransport", "平行移动是什么？")}${helpButton("holonomy", "和乐角是什么？")}${helpButton("charts", "为什么需要重叠坐标图？")}</div>
        </section>
        <section class="tool-section display-section">
          <div class="section-heading"><h2>Display</h2><span class="panel-meta">LAYERS</span></div>
          <label class="toggle-row"><span><span class="layer-dot surface-dot"></span>Surface</span><input type="checkbox" role="switch" name="display-surface" data-display="surface" checked /><span class="switch" aria-hidden="true"></span></label>${helpButton("embedding", "解释此图层")}
          <label class="toggle-row"><span><span class="layer-dot grid-dot"></span>Coordinate grid</span><input type="checkbox" role="switch" name="display-grid" data-display="grid" checked /><span class="switch" aria-hidden="true"></span></label>${helpButton("grid", "解释此图层")}
          <label><span>Surface curvature colors</span><select data-surface-field><option value="off">Off</option><option value="K">K</option><option value="R">R = 2K</option></select></label><small data-surface-scale hidden></small>
          <label class="toggle-row"><span><span class="layer-dot axes-dot"></span>Coordinate axes</span><input type="checkbox" role="switch" name="display-axes" data-display="axes" checked /><span class="switch" aria-hidden="true"></span></label>${helpButton("axes", "解释此图层")}
          <label class="toggle-row"><span><span class="layer-dot grid-dot"></span>Tangent plane</span><input type="checkbox" role="switch" name="display-tangentPlane" data-display="tangentPlane" checked /><span class="switch" aria-hidden="true"></span></label>${helpButton("plane", "解释此图层")}
          <label class="toggle-row"><span><span class="layer-dot vector-dot"></span>Tangent vector</span><input type="checkbox" role="switch" name="display-tangentVector" data-display="tangentVector" checked /><span class="switch" aria-hidden="true"></span></label>${helpButton("vector", "解释此图层")}
          <label class="toggle-row"><span><span class="layer-dot parallel-dot"></span>Parallel field</span><input type="checkbox" role="switch" name="display-parallel" data-display="parallel" checked /><span class="switch" aria-hidden="true"></span></label>
          <label class="toggle-row"><span><span class="layer-dot drawn-dot"></span>Drawn path</span><input type="checkbox" role="switch" name="display-drawnPath" data-display="drawnPath" checked /><span class="switch" aria-hidden="true"></span></label>
          <label class="toggle-row"><span><span class="layer-dot path-dot"></span>Geodesic path</span><input type="checkbox" role="switch" name="display-geodesic" data-display="geodesic" checked /><span class="switch" aria-hidden="true"></span></label>${helpButton("geodesic", "解释此图层")}
        </section>
        <section class="tool-section hand-section">
          <div class="section-heading"><h2>Hand Interaction</h2><span class="panel-meta">LOCAL</span></div>
          <p class="field-help">Camera frames stay in this browser. No audio, recording or upload.</p>
          <div class="button-pair hand-buttons"><button class="action-button" data-hand-start>Start camera</button><button class="quiet-button" data-hand-stop disabled>Stop</button></div>
          <p class="field-help" data-hand-detail role="status">Camera is off.</p>
          <div class="hand-preview" data-hand-preview hidden><video data-hand-video autoplay muted playsinline aria-label="Mirrored camera preview"></video><canvas data-hand-landmarks aria-label="Detected hand landmarks"></canvas></div>
          <p class="field-help" data-hand-count></p>
          <p class="field-help">Point with your index finger. Open your hand, then pinch to grab a point or the vector handle. Use Edit v for easier vector editing.</p>
          <p class="field-help">Rotate: select Orbit, show one open palm with fingers extended for a moment, then move your hand. A green ring means rotation is active. Curl your middle, ring and little fingers to stop.</p>
          <p class="field-help">Show two hands and spread them to zoom in, or bring them together to zoom out. In 2D this zooms the coordinate chart. Move either hand out of view to finish.</p>
          <p class="field-help">Draw Path mode uses the same single pinch stream: pinch and drag on the surface, release, then use Finish path or Close path. No second MediaPipe instance is created.</p>
        </section>
        <div class="sidebar-foot"><button class="quiet-button" data-lab-reset>Reset lab</button></div>
      </aside>

      <section class="viewport-panel" aria-label="Geometry viewport">
        <div class="viewport-toolbar"><div><span class="live-dot" aria-hidden="true"></span><strong data-workspace-title>Sphere workspace</strong><span class="viewport-label" data-view-label>3D VIEW</span></div>${helpButton("notation", "数学说明")}<button class="icon-button" data-reset title="Reset camera and display layers" aria-label="Reset camera and display layers">↺</button></div>
        <div class="scene-area">
          <div class="scene-caption"><span class="eyebrow" data-scene-eyebrow>GEOMETRY / SPHERE</span><h1 data-scene-title>The sphere<span>.</span></h1><p data-scene-description>Select a point. Follow its direction.</p></div>
          <div class="interaction-modes" aria-label="Interaction mode"><button data-mode="orbit" aria-pressed="true">Orbit</button><button data-mode="point" aria-pressed="false">Move P</button><button data-mode="vector" aria-pressed="false" disabled>Edit v</button><button data-mode="transport" aria-pressed="false" disabled>Transport</button><button data-mode="draw" aria-pressed="false">Draw Path</button></div>
          <div class="view-surfaces" data-view-surfaces data-view="sphere"><div class="canvas-container" id="viewport"><span class="hand-cursor" data-hand-cursor hidden aria-hidden="true"></span><span class="hand-cursor" data-hand-cursor hidden aria-hidden="true"></span></div><section class="chart-panel" data-chart-panel hidden aria-label="Stereographic coordinate chart">
            <canvas data-chart-canvas aria-label="Stereographic chart. Click or drag to select P; use Edit v to change its vector." tabindex="0"></canvas>
            <div class="chart-tools">${helpButton("chart2d", "读懂 2D 图")}<button class="quiet-button" data-chart-fit>Fit chart</button></div>
            <p class="chart-note" data-chart-note></p>
          </section></div>
          <div class="render-error" role="alert" data-render-error hidden><strong>3D rendering unavailable</strong><p>Enable WebGL 2 / hardware acceleration, then reload. If the graphics context was interrupted, wait for recovery.</p></div>
          <div class="view-presets" aria-label="Camera views"><span>VIEW</span><button data-preset="Perspective">Perspective</button><button data-preset="Front">Front</button><button data-preset="Top">Top</button></div>
          <div class="scene-legend"><span data-grid-legend><b class="legend-line"></b>${helpButton("grid", "Grid")}</span><span data-point-legend hidden><b class="legend-dot"></b>${helpButton("point", "P")}</span><span data-vector-legend hidden><b class="legend-line vector-line"></b>${helpButton("vector", "v × 0.6")}</span><span data-parallel-legend hidden><b class="legend-line parallel-line"></b>Parallel field</span><span data-path-legend hidden><b class="legend-line path-line"></b>${helpButton("geodesic", "RK4 path")}</span><button type="button" class="math-help-button mono" data-explain="sphere" aria-haspopup="dialog" aria-label="半径 R 的解释"><span data-radius-legend>R = 1</span></button></div>
        </div>
        <div class="viewport-footer"><span data-interaction-message role="status">Click the sphere to select P, or use Apply point.</span></div>
      </section>

      <aside class="inspector" aria-label="Mathematics inspector">
        <div class="panel-heading"><span>MATHEMATICS</span><span class="panel-meta">INSPECTOR</span></div>
        <div class="inspector-intro"><div class="section-heading"><h2>Behind the surface</h2><span class="outline-symbol" aria-hidden="true">∂</span></div><p>Geometry and its mathematics,<br />side by side.</p><p class="inspector-status" data-inspector-status role="status">SELECT P FOR LOCAL VALUES</p></div>
        <div class="inspector-sections">
          ${FORMULA_SECTIONS.map(inspectorSection).join('')}
          ${transformationMarkup()}
        </div>
        <div class="development-note"><span class="eyebrow">ONE MODEL, TWO VIEWS</span><p>Drag P or edit v to update the geometry and its values together.</p><span class="note-rule"></span><p class="small-note">Numbers use five significant figures; calculations retain full precision. The inspector describes the initial point, not the path endpoint. Near a coordinate pole, the Geodesic controls report any integration stop.</p></div>
      </aside>
    </main>
    <footer class="interaction-bar" aria-label="Interaction status">
      <div class="status-group"><span class="status-item"><span class="status-dot" aria-hidden="true"></span>Hand tracking <strong data-hand-status>off</strong></span><span class="status-item">Gesture <strong data-gesture>None</strong></span><span class="status-item">Selected <strong data-selected>None</strong></span></div>
      <div class="status-group"><span class="status-item camera-status">Camera <strong data-camera-status role="status">Initializing</strong></span><button class="reset-button" data-reset>↺ <span>Reset view</span></button></div>
    </footer>${mathHelpMarkup()}`;
  return () => root.replaceChildren();
}
