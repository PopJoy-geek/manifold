import { matrix, column, formatNumber as n, renderFormula } from './formulaPanel.js';
import { helpButton } from './mathHelp.js';
const ROW_HELP={point:'point',metric:'metric',gamma:'connection',vector:'vector',norm:'norm',curvature:'curvature',path:'geodesic',length:'length'};
const tex=String.raw;
export const TRANSFORMATION_REFERENCES=[
  tex`\begin{pmatrix}u\\v\end{pmatrix}=R\cot\frac\theta2\begin{pmatrix}\cos\phi\\\sin\phi\end{pmatrix}`,
  tex`\theta=2\operatorname{atan2}(R,\sqrt{u^2+v^2})`,
  tex`\phi=\operatorname{atan2}(v,u)\pmod{2\pi}`,
  tex`J=\frac{\partial(u,v)}{\partial(\theta,\phi)},\quad B=J^{-1}`,
  tex`g'=B^{\mathsf T}gB,\qquad V'=JV`,
];
export const COMPARISON_ROWS=[['point','Point coordinates','components'],['metric','Metric','components'],['gamma','Christoffel matrices','components'],['vector','Vector components','components'],['norm','Vector norm','invariant'],['curvature','Gaussian curvature','invariant'],['path','Geodesic endpoint','components'],['length','Geodesic length','invariant']];
export function transformationMarkup(){
  return `<details class="math-section transformation-panel" open><summary>Coordinate transformation</summary>
    <p class="formula-note">Representations change; physical objects remain the same.</p>${helpButton("invariants", "什么随坐标改变，什么保持不变？")}
    <details><summary>Mappings &amp; Jacobians</summary>${helpButton("jacobian", "变换与 Jacobian 的定义")}
      ${TRANSFORMATION_REFERENCES.map((_,i)=>`<div class="formula-row" data-transform-reference="${i}" tabindex="0" role="region" aria-label="Transformation identity ${i+1}"></div>`).join('')}
      <p class="field-help">At (u,v)=(0,0), the south pole is regular in this chart, but spherical azimuth and the cross-chart Jacobian are undefined.</p>
      <div class="formula-row" data-compare="jacobian" tabindex="0"></div><div class="formula-row" data-compare="inverseJacobian" tabindex="0"></div>
      <div class="formula-row" data-compare="transformed" tabindex="0"></div><div class="formula-row" data-compare="inverseTransformed" tabindex="0"></div>
    </details>
    <details open><summary>Components vs. invariants</summary>
      <p data-comparison-empty>Select P to compare actual values.</p>
      <div class="comparison-scroll" data-comparison-local hidden tabindex="0" role="region" aria-label="Coordinate invariance comparison">
        <table class="comparison-table"><thead><tr><th>Quantity</th><th>Spherical</th><th>Stereographic</th></tr></thead><tbody>
        ${COMPARISON_ROWS.map(([key,title,kind])=>`<tr><th scope="row">${title}<small>${kind}</small>${helpButton(ROW_HELP[key], "解释")}</th><td><div data-compare="${key}A"></div></td><td><div data-compare="${key}B"></div></td></tr>`).join('')}
        </tbody></table>
      </div><p class="field-help">Length integrates metric speed over the accepted RK4 interval, including partial paths. It is not Euclidean length on the chart.</p>
    </details>
    <details><summary>Geodesic coordinate paths</summary>${helpButton("geodesic", "如何理解同一条路径？")}<p class="field-help" data-path-sample-note>Select P.</p>
      <div class="formula-row" data-compare="pathSamples" tabindex="0" role="region" aria-label="Actual geodesic samples in both coordinate systems"></div>
    </details>
    <details><summary>Numerical invariance checks</summary>${helpButton("checks", "误差与容差的定义")}<p data-check-status role="status">Select P.</p>
      <p class="field-help">Absolute differences below; tolerance = 10⁻⁸ × max(1, magnitude). Metric check uses relative component error.</p>
      ${['point','vector','norm','curvature','path','length','metric'].map(key=>`<div class="formula-row" data-compare="check-${key}" tabindex="0"></div>`).join('')}
    </details></details>`;
}
export function comparisonValues(model,c){
  if(!model||!c)return {};
  const p=model.point, initial=model.trajectory.samples[0], last=model.trajectory.samples.at(-1);
  const gammas=g=>tex`\begin{gathered}${matrix(g[0])}\\${matrix(g[1])}\end{gathered}`;
  const values={
    jacobian:tex`J\approx ${matrix(c.jacobian)}`,inverseJacobian:tex`B\approx ${matrix(c.inverseJacobian)}`,
    transformed:tex`B^{\mathsf T}gB\approx ${matrix(c.transformedMetric)}`,
    inverseTransformed:tex`(g')^{-1}\approx ${matrix(c.inverseMetric)}`,
    pointA:column([p.theta,p.phi]),pointB:column(c.uv),metricA:matrix(p.metric),metricB:matrix(c.metric),
    gammaA:gammas(p.christoffel),gammaB:gammas(c.christoffel),vectorA:column([initial.thetaDot,initial.phiDot]),vectorB:column(c.vector),
    normA:n(model.speed),normB:n(c.speed),curvatureA:n(p.gaussianCurvature),curvatureB:n(c.curvature),
    pathA:column([last.theta,last.phi]),pathB:column(c.samples.at(-1).coordinates),lengthA:n(c.sphericalLength),lengthB:n(c.stereoLength),
  };
  const indices=[...new Set(Array.from({length:9},(_,i)=>Math.round(i*(c.samples.length-1)/8)))];
  const rows=indices.map(i=>{const a=model.trajectory.samples[i],b=c.samples[i];return [a.time,a.theta,a.phi,...b.coordinates].map(n).join('&');});
  values.pathSamples=tex`\begin{array}{r|rr|rr}t&\theta&\phi&u&v\\\hline ${rows.join(tex`\\`)}\end{array}`;
  for(const [key,check]of Object.entries(c.checks))values[`check-${key}`]=tex`\Delta_{\mathrm{${key}}}\approx ${n(check.difference)},\quad \tau=${n(check.tolerance)}`;
  return values;
}
export function bindTransformationPanel(root,store,getModel,getCoordinates){
  const panel=root.querySelector('.transformation-panel'),cache=new Map();
  TRANSFORMATION_REFERENCES.forEach((expression,i)=>renderFormula(panel.querySelector(`[data-transform-reference="${i}"]`),expression));
  let previous,frame=0;
  function update(){frame=0;const state=store.getState(),model=getModel(state);if(previous===model)return;previous=model;
    const c=getCoordinates(state),values=comparisonValues(model,c);
    panel.querySelector('[data-path-sample-note]').textContent=c?`Showing ${Math.min(9,c.samples.length)} of ${c.samples.length} accepted samples at matching times. Angles in radians; longitude remains unwrapped. Both views draw the full accepted path.`:'Select P.';
    panel.querySelector('[data-comparison-empty]').hidden=Boolean(model);
    panel.querySelector('[data-comparison-local]').hidden=!model;
    panel.querySelector('[data-check-status]').textContent=c?`${Object.values(c.checks).every(x=>x.pass)?'Within tolerance':'Outside tolerance'} · ${model.trajectory.status} · t = ${model.trajectory.diagnostics.integratedDuration.toFixed(3)}`:'Select P.';
    panel.querySelectorAll('[data-compare]').forEach(el=>{const value=values[el.dataset.compare];if(cache.get(el)===value)return;if(value===undefined)el.replaceChildren();else renderFormula(el,value);cache.set(el,value);});
  }
  update();const off=store.subscribe(()=>{if(!frame)frame=requestAnimationFrame(update);});
  return()=>{off();cancelAnimationFrame(frame);};
}
