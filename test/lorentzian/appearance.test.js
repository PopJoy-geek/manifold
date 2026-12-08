import test from 'node:test';
import assert from 'node:assert/strict';
import { columns, rows, maxAngle, maxImpact, integrateRay, radii, transferTable, shadowAngle } from '../../src/labs/appearance/optics.js';
import { schwarzschildRuntime, lapseSquared } from '../../src/math/lorentzian/spacetimes/schwarzschild.js';
import { unwrap } from '../../src/math/lorentzian/results.js';
import { blackHoleExperiment } from '../../src/labs/spacetime/experiments/blackHole.js';

const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,`${a} differs from ${b} by ${Math.abs(a-b)}`);
function sample(path,psi) {
  const y=psi*(path.length-1)/maxAngle, i=Math.floor(y);
  return path[i]+(path[i+1]-path[i])*(y-i);
}
function pathAt(b,r,n=rows) {
  const path=new Float64Array(n);
  const ray=integrateRay(b,r,n,(i,u)=>{path[i]=u;});
  return {path,...ray};
}
test('static tetrad shadow boundary separates rays captured and escaping on both sides of 3√3',()=>{
  assert.equal(lapseSquared(radii.horizon,1),0);
  near(radii.photon,3,1e-14);near(radii.isco,6,1e-14);near(radii.critical,Math.sqrt(27),1e-14);
  for(const r of [34,42,80]) {
    const angle=shadowAngle(r);
    near(angle,Math.asin(Math.sqrt(27*lapseSquared(r,1))/r),1e-14);
    for(const sign of [-1,1]){
      const ray=pathAt(maxImpact(r)*Math.sin(angle+sign*.00003),r);
      assert.equal(ray.captured,sign<0);assert.equal(ray.truncated,false);
      assert.equal(ray.path.at(-1),sign<0?.5:0);
    }
  }
});
test('orbital-angle radii match the existing ingoing EF null solver including pericentre and disk nodes',()=>{
  const ef=unwrap(schwarzschildRuntime()).inChart('ingoing-ef'), r=34,b=8;
  const line=blackHoleExperiment(ef,{experiment:'bending',r,t:0,phi:0,impact:b,duration:75});
  const reference=line.segments[0].samples, {path,end}=pathAt(b,r);
  for(const s of reference) near(sample(path,s.event.q[3]),1/s.event.q[1],1.4e-5);
  const inc=64*Math.PI/180, tangentY=-.72;
  const psi=Math.atan(-Math.cos(inc)/tangentY);
  near(Math.cos(inc)*Math.cos(psi)+tangentY*Math.sin(psi),0,1e-14);
  const i=reference.findIndex(s=>s.event.q[3]>=psi);
  const [a,z]=[reference[i-1],reference[i]].map(s=>s.event.q);
  const hit=a[1]+(z[1]-a[1])*(psi-a[3])/(z[3]-a[3]);
  assert.ok(hit>6 && hit<19);near(1/sample(path,psi),hit,.005);
  assert.ok(psi+Math.PI<end);
});
test('strong lensing winds near the photon sphere and RK4 converges at fixed orbital angle',()=>{
  const ray=pathAt(5.197,42);
  assert.ok(ray.end>3*Math.PI);assert.equal(ray.truncated,false);
  assert.ok(integrateRay(7,42).end>integrateRay(16,42).end);
  const point=n=>pathAt(6.4,42,n+1).path[n/16], ref=point(4096);
  const coarse=Math.abs(point(64)-ref),fine=Math.abs(point(128)-ref);
  assert.ok(coarse/fine>12 && coarse/fine<20);
  assert.equal(integrateRay(radii.critical,42).truncated,true);
});
test('GPU transfer rows store finite bounded radii and signed, segregated termination angles',()=>{
  const table=transferTable(42);
  for(let x=0;x<columns;x++){
    near(table[x],1/42,1e-8);
    const end=table[rows*columns+x];
    assert.ok(Number.isFinite(end) && Math.abs(end)<=maxAngle+1e-6);
    assert.equal(end<0,x<columns/2);
  }
  for(const u of table.subarray(0,rows*columns))assert.ok(u>=0 && u<=.5);
});
