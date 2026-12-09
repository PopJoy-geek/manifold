import test from 'node:test';
import assert from 'node:assert/strict';
import {binary64Spacing,componentReview,lorentzField,surfaceField} from '../src/math/calculationReview.js';
import {createManifoldRuntime} from '../src/math/manifolds/index.js';
import {unwrap} from '../src/math/lorentzian/results.js';
import {schwarzschildRuntime} from '../src/math/lorentzian/spacetimes/schwarzschild.js';
import {experimentReadings} from '../src/shell/scienceReadings.js';
import {experiment,initial} from '../src/labs/waves/experiment.js';

function close(actual,expected,tolerance=1e-9){
  assert.ok(Math.abs(actual-expected)<=tolerance,actual+' vs '+expected);
}
test('surface components use the selected point, basis and radius',()=>{
  const radius=2,q=[.87,.4],field=surfaceField(createManifoldRuntime('sphere',{radius}),q,[.2,.6],['θ','φ']);
  const read=(kind,indices=[])=>componentReview(field,kind,indices);
  const g=radius**2*Math.sin(q[0])**2;
  close(read('metric',[1,1]).value,g);
  close(read('inverseComponent',[1,1]).value,1/g);
  close(read('connection',[0,1,1]).value,-Math.sin(q[0])*Math.cos(q[0]));
  close(read('gaussian').value,1/radius**2);
  close(read('kretschmann').value,4/radius**4);
  field.vector=[.8,.5];
  close(read('transport',[0]).value,Math.sin(q[0])*Math.cos(q[0])*.6*.5);
  const coarse=componentReview(field,'derivative',[0,1,1],false,.01);
  const fine=componentReview(field,'derivative',[0,1,1],true,.01);
  const exact=radius**2*Math.sin(2*q[0]);
  assert.ok(Math.abs(fine.value-exact)<Math.abs(coarse.value-exact)/1000);
  assert.match(fine.notes[0],/D\(h\/2\)/);
});
test('non-diagonal horizon chart contracts all four indices and survives gvv=0',()=>{
  const rt=unwrap(schwarzschildRuntime()).inChart('ingoing-ef');
  for(const r of [1.5,2,4]){
    const field=lorentzField(rt,[0,r,1.2,0]);
    close(componentReview(field,'inverseComponent',[0,1]).value,1);
    close(componentReview(field,'kretschmann',[]).value,48/r**6);
    close(componentReview(field,'scalar',[]).value,0);
  }
});
test('bounded stencils report one-sided differences and reject invalid indices',()=>{
  const rt=createManifoldRuntime('plane'),field=surfaceField(rt,[0,0],null,['x','y']);
  const metric=field.metric;
  field.metric=p=>{if(p[0]<0)throw RangeError('outside');return metric(p);};
  const result=componentReview(field,'derivative',[0,0,0]);
  close(result.value,0);assert.match(result.notes[0],/one-sided/);
  assert.throws(()=>componentReview(field,'derivative',[2,0,0]));
});
test('unreceived binary wave keeps the source orbit and retarded-time calculation',()=>{
  const p={...initial(),kind:'binary'},model=experiment(p);
  const event=model.event(model.duration*.3,'source');
  const report=experimentReadings('waves',{p,epoch:'source'},{model,event});
  assert.equal(report.items[0].value,event.t-model.bin.D);
  close(report.items[1].value,Math.sqrt(model.bin.M/event.orbit.R**3)/Math.PI);
  assert.equal(report.study,undefined);
});
test('collapse quadrature changes with the selected event and converges to analytic time',()=>{
  const calc=eta=>experimentReadings('schwarzschildScience',{tab:'dust',R0:6,eta}).study;
  const s=calc(1.7);
  assert.notEqual(calc(.8).reference,s.reference);
  assert.ok(Math.abs(s.run(32)-s.reference)<Math.abs(s.run(8)-s.reference)/200);
});

test('binary64 spacing tracks magnitude from subnormal wave readings to large scales',()=>{
  assert.equal(binary64Spacing(0),Number.MIN_VALUE);
  assert.equal(binary64Spacing(1),Number.EPSILON);
  assert.equal(binary64Spacing(-8),8*Number.EPSILON);
  assert.ok(binary64Spacing(1e-21)<1e-36);
  assert.ok(Number.isFinite(binary64Spacing(Number.MAX_VALUE)));
});
