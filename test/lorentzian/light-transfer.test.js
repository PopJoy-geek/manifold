import test from 'node:test';
import assert from 'node:assert/strict';
import {integrateRay,maxAngle,radii} from '../../src/labs/appearance/optics.js';
import {delayAt,frequencyShift,starRadius} from '../../src/labs/appearance/lightTransfer.js';
import {blackHoleExperiment} from '../../src/labs/spacetime/experiments/blackHole.js';
import {schwarzschildRuntime} from '../../src/math/lorentzian/spacetimes/schwarzschild.js';
import {unwrap} from '../../src/math/lorentzian/results.js';
test('radial light time is the exact tortoise difference, static and radial Doppler ratios',()=>{
  const R=42,r=6,f=1-2/r, g=Math.sqrt(f/(1-2/R));
  assert.ok(Math.abs(delayAt(R,0,1/r,1,0)-(R-r+2*Math.log((R-2)/(r-2))))<1e-12);
  assert.ok(Math.abs(frequencyShift(R,r,0,0,[1/Math.sqrt(f),0,0,0],0,0,1)-g)<1e-12);
  const v=.4,gamma=1/Math.sqrt(1-v*v);
  assert.ok(Math.abs(frequencyShift(R,r,1,1,[gamma/Math.sqrt(f),gamma*v*Math.sqrt(f),0,0],0,0,1)-g/(gamma*(1-v)))<1e-12);
  assert.equal(frequencyShift(R,2,1,0,[1,0,0,0],0,0,1),null);
});
test('null time of flight agrees with independent ingoing EF propagation through a turning point',()=>{
  const R=34,b=8,rt=unwrap(schwarzschildRuntime()).inChart('ingoing-ef');
  const line=blackHoleExperiment(rt,{experiment:'bending',r:R,t:0,phi:0,impact:b,duration:73});
  const times=[],n=4097;
  integrateRay(b,R,n,(i,u,p,extra)=>{times[i]=delayAt(R,b,u,p,extra);});
  for(const sample of line.segments[0].samples.filter((_,i)=>i%15===0)){
    const [v,r,,phi]=sample.event.q, y=phi/maxAngle*(n-1),i=Math.floor(y),f=y-i;
    const actual=times[i]*(1-f)+times[i+1]*f;
    assert.ok(Math.abs(actual-(v-starRadius(r)+starRadius(R)))<.01);
  }
});
test('near-critical winding travel time converges with orbital step refinement',()=>{
  const at=n=>{let result;integrateRay(radii.critical*1.0003,42,n+1,(i,u,p,e)=>{
    if(i===n/2)result=delayAt(42,radii.critical*1.0003,u,p,e);});return result;};
  const ref=at(16384);
  assert.ok(Number.isFinite(ref) && Math.abs(at(1024)-ref)<Math.abs(at(256)-ref));
});
test('weak-field bending approaches Einstein deflection 4M/b',()=>{
  const b=1000,R=1e6;
  const angle=integrateRay(b,R,8193).end+Math.asin(b/R)-Math.PI;
  assert.ok(Math.abs(angle/(4/b)-1)<.005);
});
