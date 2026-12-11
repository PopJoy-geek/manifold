import test from 'node:test';
import assert from 'node:assert/strict';
import {fluidGeometry,geometryCapabilities} from '../src/shell/geometryCapabilities.js';
import {calculate} from '../src/labs/tensorCalculator/derivation.js';
import {geometry,stressEnergy} from '../src/math/hydrodynamics/geometry.js';
import {initialState} from '../src/math/hydrodynamics/initial.js';
import {presets,findCase} from '../src/math/hydrodynamics/presets.js';
import {intrinsicGaussian} from '../src/math/curvature.js';
import {dustBall} from '../src/math/lorentzian/schwarzschildScience.js';
import {preset,surfaceRuntime} from '../src/labs/sculptor/model.js';
test('each paper probe uses the same four-metric as GRHD and normalizes its own fluid velocity',()=>{
 for(const c of presets){
   const x=c.domain[0][0]+.6*(c.domain[0][1]-c.domain[0][0]),y=c.domain[1][0]+.37*(c.domain[1][1]-c.domain[1][0]);
   const id=c.geometryId,m=c.parameters.M??1,a=c.parameters.a??0;
   const cfg=fluidGeometry({id,x,y,time:1,m,a}),d=calculate(cfg),g=geometry(id,x,y,m,a),f=stressEnergy(initialState(c,x,y),c.eos,g);
   const order=id==='kerr'?[0,1,3,2]:[0,1,2,3];
   let norm=0;order.forEach((j,i)=>order.forEach((k,l)=>{assert.ok(Math.abs(d.g[i][l]-g.metric[j][k])<1e-9);norm+=d.g[i][l]*f.u[j]*f.u[k];}));
   assert.ok(Math.abs(norm+1)<1e-9);assert.ok(f.T[0][0]>0);assert.ok(Math.max(...d.einstein.flat().map(Math.abs))<2e-4);
 }
});
test('embedded geometries use the selected sculpture, dust phase and radial null frame',()=>{
 const shape=preset('hill'),q=[.3,-.2],c=geometryCapabilities.sculptor({work:{shape},q},{});
 assert.ok(Math.abs(calculate(c).scalar/2-surfaceRuntime(shape).inspect(q).gaussianCurvature)<1e-6);
 const s={tab:'dust',R0:6,eta:.7},dust=dustBall(s.R0).at(s.eta),g=calculate(geometryCapabilities.schwarzschildScience(s));
 assert.ok(Math.abs(g.einstein[0][0]/(-g.g[0][0])/(8*Math.PI)-dust.rho)<1e-7);
 const model=geometryCapabilities.wormhole({model:'ellis',a:1,alpha:.2},{probe:[0,.3,1.2,.1]});
 const nullCheck=calculate(model).refs.find(r=>r.label.includes('eᵣ'));assert.ok(nullCheck.error<1e-6);
});
test('surface curvature color values and modified wave velocity match their mathematical references',()=>{
 assert.equal(intrinsicGaussian('sphere',[1,1],{radius:2}),.25);
 assert.equal(intrinsicGaussian('plane',[1,1],{}),0);
 assert.ok(intrinsicGaussian('torus',[0,Math.PI],{R:2,r:.7})<0);
 const c=structuredClone(findCase('wave'));c.parameters.speed=.4;
 const p=initialState(c,.27,.3,.17),v=.4/Math.SQRT2;
 assert.ok(Math.abs(p[0]-1-.2*Math.sin(2*Math.PI*(.57-2*v*.17)))<1e-14);assert.equal(findCase('wave').parameters.speed,.99);
});
