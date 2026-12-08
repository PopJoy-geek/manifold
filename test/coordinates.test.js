import test from 'node:test';
import assert from 'node:assert/strict';
import { sphericalToStereographic as forward, stereographicToSpherical as inverse, forwardJacobian, inverseJacobian } from '../src/math/coordinates.js';
import { transformVector, transformMetric } from '../src/math/tensor.js';
import { metricTensor } from '../src/math/metric.js';
const near = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b) <= tol * Math.max(1,Math.abs(a),Math.abs(b)), `${a} != ${b}`);
for (const radius of [0.25,1,2.5,7]) {
  test(`coordinate round trip, Jacobian finite differences and inverse, R=${radius}`, () => {
    for (const theta of [1.1e-6,0.3,1.2,Math.PI/2,2.8,Math.PI-1.1e-6]) for (const phi of [-0.01,0,1.3,6.28]) {
      const uv=forward(radius,theta,phi), p=inverse(radius,...uv);
      near(p.theta,theta); near(Math.sin(p.phi),Math.sin(phi)); near(Math.cos(p.phi),Math.cos(phi));
      const j=forwardJacobian(radius,theta,phi), b=inverseJacobian(radius,...uv);
      for (let i=0;i<2;i++) for(let k=0;k<2;k++) near(b[i][0]*j[0][k]+b[i][1]*j[1][k],Number(i===k),1e-8);
      const vector=[0.2,-0.4]; transformVector(b,transformVector(j,vector)).forEach((x,i)=>near(x,vector[i]));
      const g=transformMetric(metricTensor(radius,theta),b);
      near(g[0][0],g[1][1]); near(g[0][1],0);
    }
    for(const theta of [0.3,1.2,2.8]) {
      const phi=0.6,h=1e-6,j=forwardJacobian(radius,theta,phi);
      const a=forward(radius,theta+h,phi),b=forward(radius,theta-h,phi);
      const c=forward(radius,theta,phi+h),d=forward(radius,theta,phi-h);
      for(let i=0;i<2;i++){ near(j[i][0],(a[i]-b[i])/(2*h));near(j[i][1],(c[i]-d[i])/(2*h)); }
    }
  });
}
test('north pole is excluded; south pole is finite but has no spherical azimuth/Jacobian',()=>{
  assert.throws(()=>forward(1,0,0),/north pole/);
  assert.deepEqual(forward(2,Math.PI,0),[0,0]);
  assert.deepEqual(inverse(2,0,0),{theta:Math.PI,phi:0,azimuthDefined:false});
  assert.throws(()=>inverseJacobian(2,0,0),RangeError);
  assert.ok(inverse(1,1e300,1e300).theta>0);
  assert.throws(()=>inverse(1,Infinity,0),RangeError);
});

import { stereographicPosition, stereographicBasis, stereographicMetric, stereographicInverseMetric, stereographicChristoffel, stereographicCurvature } from '../src/math/stereographic.js';
import { spherePosition, tangentVelocity } from '../src/math/sphere.js';
import { innerProduct } from '../src/math/tensor.js';
import { christoffelFromMetric } from '../src/math/christoffel.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { compareCoordinates } from '../src/math/coordinateComparison.js';
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
for (const radius of [0.25,1,2.5,7]) {
  test(`stereographic embedding, metric pullback, vector and curvature invariance R=${radius}`,()=>{
    for(const theta of [1.1e-6,0.3,1.2,Math.PI/2,2.8,Math.PI-1.1e-6]) for(const phi of [0,1.3,6.28]) {
      const uv=forward(radius,theta,phi), basis=stereographicBasis(radius,...uv), g=stereographicMetric(radius,...uv);
      stereographicPosition(radius,...uv).forEach((x,i)=>near(x,spherePosition(radius,theta,phi)[i]));
      const pulled=transformMetric(metricTensor(radius,theta),inverseJacobian(radius,...uv));
      for(let i=0;i<2;i++)for(let j=0;j<2;j++) {
        near(pulled[i][j]/g[0][0],Number(i===j),1e-8);
        near(dot(basis[i],basis[j])/g[0][0],Number(i===j),1e-8);
      }
      const velocity=[0.35,-0.65], transformed=transformVector(forwardJacobian(radius,theta,phi),velocity);
      const xyz=basis[0].map((x,i)=>x*transformed[0]+basis[1][i]*transformed[1]);
      xyz.forEach((x,i)=>near(x,tangentVelocity(radius,theta,phi,...velocity)[i],1e-8));
      near(innerProduct(g,transformed,transformed),innerProduct(metricTensor(radius,theta),velocity,velocity));
      near(stereographicCurvature(radius,...uv),1/radius**2);
    }
  });
  test(`Christoffel from differentiated metric and curvature from differentiated connection R=${radius}`,()=>{
    for(const [u,v] of [[0,0],[radius*.3,-radius*.8],[radius*3,radius*2]]) {
      const h=radius*1e-5, gamma=stereographicChristoffel(radius,u,v), g=stereographicMetric(radius,u,v);
      const dg=[0,1].map(axis=>{
        const plus=[u,v],minus=[u,v];plus[axis]+=h;minus[axis]-=h;
        return stereographicMetric(radius,...plus).map((row,i)=>row.map((x,j)=>(x-stereographicMetric(radius,...minus)[i][j])/(2*h)));
      });
      const fromMetric=christoffelFromMetric(stereographicInverseMetric(radius,u,v),dg);
      gamma.flat(2).forEach((x,i)=>near(x,fromMetric.flat(2)[i],1e-8));
      const du=(stereographicChristoffel(radius,u+h,v)[0][1][1]-stereographicChristoffel(radius,u-h,v)[0][1][1])/(2*h);
      const dv=(stereographicChristoffel(radius,u,v+h)[0][0][1]-stereographicChristoffel(radius,u,v-h)[0][0][1])/(2*h);
      let riemann=du-dv;
      for(let m=0;m<2;m++)riemann+=gamma[0][0][m]*gamma[m][1][1]-gamma[0][1][m]*gamma[m][0][1];
      near(riemann/g[1][1],1/radius**2,2e-8);
      near(gamma[1][1][1],-2*v/(radius**2+u*u+v*v));
    }
  });
}
test('stereographic south pole is regular and enormous finite coordinates embed stably',()=>{
  assert.deepEqual(stereographicPosition(2,0,0),[0,0,-2]);
  assert.deepEqual(stereographicMetric(2,0,0),[[4,0],[0,4]]);
  near(stereographicCurvature(2,0,0),0.25);
  assert.ok(stereographicPosition(1,1e200,1e200).every(Number.isFinite));
  assert.throws(()=>stereographicMetric(1,1e200,0),RangeError);
});
test('same accepted geodesic samples and metric-quadrature length agree in both charts',()=>{
  for(const radius of [0.5,1,2.5]) for(const [theta,phi,a,b,duration] of [[1,0.2,.3,.7,6],[Math.PI/2,6.2,0,1,8],[0.1,0,-1,0,2],[Math.PI-1.1e-6,2,0,0,0]]){
    const store=createStore();store.dispatch({type:'geometry/radius',radius});store.dispatch({type:'point/set',theta,phi});store.dispatch({type:'vector/set',thetaDot:a,phiDot:b});store.dispatch({type:'geodesic/set',duration});
    const model=createModelSelector()(store.getState()), comparison=compareCoordinates(model);
    Object.entries(comparison.checks).forEach(([key,value])=>assert.ok(value.pass,`${key}: ${JSON.stringify(value)}`));
    near(comparison.sphericalLength,model.speed*model.trajectory.diagnostics.integratedDuration,1e-7);
    assert.equal(comparison.samples.length,model.trajectory.samples.length);
  }
});

import katex from 'katex';
import { FORMULA_OPTIONS, coordinateSections, coordinateInspectorValues } from '../src/ui/formulaPanel.js';
import { comparisonValues, TRANSFORMATION_REFERENCES } from '../src/ui/transformationPanel.js';
import { createCoordinateSelector } from '../src/app/coordinateModel.js';
import { createStereographicGrid } from '../src/scene/stereographicGrid.js';

test('coordinate/view switches preserve physical state, shared model, path and comparison identities',()=>{
  const store=createStore(), select=createModelSelector(),coordinates=createCoordinateSelector(select);
  store.dispatch({type:'point/set',theta:1.1,phi:5.2});
  const model=select(store.getState()), c=coordinates(store.getState()),before=store.getState();
  for(const chart of ['stereographic','spherical'])for(const view of ['split','chart','sphere']){
    store.dispatch({type:'coordinates/chart',chart});store.dispatch({type:'coordinates/view',view});
    assert.equal(select(store.getState()),model);assert.equal(coordinates(store.getState()),c);
    for(const key of ['point','vector','geometry','geodesic'])assert.equal(store.getState()[key],before[key]);
  }
  store.dispatch({type:'point/stereographic',u:0.7,v:-0.3});
  coordinates(store.getState()).uv.forEach((x,i)=>near(x,[0.7,-0.3][i]));
  const components=[.2,-.4];store.dispatch({type:'vector/stereographic',uDot:components[0],vDot:components[1]});
  coordinates(store.getState()).vector.forEach((x,i)=>near(x,components[i]));
  const valid=select(store.getState());store.dispatch({type:'point/stereographic',u:0,v:0});
  assert.equal(select(store.getState()),valid);assert.match(store.getState().interaction.message,/pole/);
  store.dispatch({type:'coordinates/chart',chart:'stereographic'});store.dispatch({type:'view/reset'});
  assert.equal(store.getState().coordinates.chart,'stereographic');
});

test('all chart formulas and actual comparison expressions render strict KaTeX',()=>{
  const expressions=[...TRANSFORMATION_REFERENCES];
  for(const chart of ['spherical','stereographic']){
    expressions.push(...coordinateSections(chart).flatMap(s=>s.reference));
    for(const theta of [1.1e-6,1.2,Math.PI-1.1e-6]){
      const store=createStore();store.dispatch({type:'point/set',theta,phi:.9});store.dispatch({type:'geodesic/set',duration:.1});
      const model=createModelSelector()(store.getState()), c=compareCoordinates(model);
      expressions.push(...Object.values(coordinateInspectorValues(model,1,chart,c)),...Object.values(comparisonValues(model,c)));
    }
  }
  for(const expression of expressions){const html=katex.renderToString(expression,FORMULA_OPTIONS);assert.match(html,/<math /);assert.doesNotMatch(html,/NaN|Infinity|katex-error/);}
});

test('stereographic grid vertices lie on the sphere and each curve fixes one actual chart coordinate',()=>{
  const radius=2,grid=createStereographicGrid(radius);
  assert.equal(grid.children.length,26);
  for(const line of grid.children){const position=line.geometry.attributes.position;
    for(const i of [0,64,128,192,256]){
      const xyz=[position.getX(i),position.getY(i),position.getZ(i)].map(x=>x/1.002);
      near(Math.hypot(...xyz),radius,1e-6);
      const uv=[radius*xyz[0]/(radius-xyz[2]),radius*xyz[1]/(radius-xyz[2])];
      near(uv[line.userData.axis],line.userData.fixed,2e-4);
    }
    line.geometry.dispose();
  }
  new Set(grid.children.map(x=>x.material)).forEach(x=>x.dispose());
});
