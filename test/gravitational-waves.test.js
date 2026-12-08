import test from 'node:test';
import assert from 'node:assert/strict';
import {basis,defaults,packet,spatialTensor,jets,linearized,deviations,properChange,waveRuntime,dot,eta} from '../src/math/lorentzian/spacetimes/wave.js';
import {binary,binaryDefaults,antenna,detector,reception,solarSeconds,c} from '../src/math/lorentzian/spacetimes/inspiral.js';
import * as L from '../src/math/lorentzian/index.js';
import {experiment,initial} from '../src/labs/waves/experiment.js';
import {resolveRoute} from '../src/shell/router.js';
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b+' ± '+tol);
const max=a=>Math.max(...a.flat(Infinity).map(Math.abs));
const regular={...defaults,frequency:1,amplitude:.001,theta:.7,phi:-.45,psi:.32,ratio:.64};
test('TT basis, gauge, mixed metric and propagation at unit speed',()=>{
  for(const theta of [0,.7,Math.PI])for(const psi of [0,.55]){
    const p={...regular,theta,psi},b=basis(p),rt=waveRuntime(p),q=[1.7,.2,.17,-.22],u=q[0]-dot(b.n,q.slice(1)),w=packet(u,p);
    const h=spatialTensor(w,b),j=jets(w,b),lin=linearized(j);
    near(dot(b.n,b.p),0,1e-15);near(dot(b.p,b.q),0,1e-15);for(const row of h)near(dot(b.n,row),0,1e-18);
    near(lin.trace,0,1e-18);near(max(lin.divergence),0,1e-17);near(max(lin.box),0,1e-16);near(max(lin.ricci),0,1e-16);near(max(lin.einstein),0,1e-16);
    const metric=rt.at(q);assert.ok(metric.ok);const next=[q[0]+.38,...q.slice(1).map((v,i)=>v+.38*b.n[i])];
    for(let i=0;i<4;i++)for(let k=0;k<4;k++){near(metric.value.g[i][k],metric.value.g[k][i],0);near(rt.at(next).value.g[i][k],metric.value.g[i][k],1e-15);}
    for(let i=0;i<3;i++)for(let k=0;k<3;k++)near(lin.R[i+1][0][k+1][0],-spatialTensor(w,b,2)[i][k]/2,1e-16);
  }
  const p={...defaults,amplitude:.001,frequency:1,crossOnly:1},w=packet(2.5,p);
  near(waveRuntime(p).at([2.5,0,0,0]).value.g[1][2],w.cross[0],1e-15);
  assert.deepEqual(waveRuntime({...p,amplitude:0}).at([2,0,0,0]).value.g,eta);
});
test('Generic nonlinear curvature converges to the independent linear operator at quadratic order',()=>{
  const q=[2.44,.1,-.06,.07],errors=[],ricci=[];
  for(const amplitude of [.004,.002,.001]){
    const p={...regular,amplitude},rt=waveRuntime(p),b=basis(p),w=packet(q[0]-dot(b.n,q.slice(1)),p),lin=linearized(jets(w,b)),full=L.curvatureAt(rt,rt.event(q),{derivativePolicy:{outerStep:1e-5}});assert.ok(full.ok);
    const x=full.value.riemann.flat(3),y=lin.R.flat(3);
    errors.push(Math.max(...x.map((v,i)=>Math.abs(v-y[i]))));ricci.push(max(full.value.ricci));
  }
  for(const v of [errors,ricci])for(let i=1;i<v.length;i++)assert.ok(v[i-1]/v[i]>3.85&&v[i-1]/v[i]<4.15,v.join(','));
});
test('Trace reversal and sourced linearized curvature use all spacetime indices',()=>{
  const j=jets(packet(0,defaults),basis(defaults));j.h[0][0]=.2;j.ddh[1][1][0][0]=2;
  const l=linearized(j);near(l.trace,-.2,1e-15);near(l.bar[0][0],.1,1e-15);near(l.bar[2][2],.1,1e-15);
  near(l.R[1][0][1][0],-1,1e-15);near(l.ricci[0][0],-1,1e-15);near(l.scalar,2,1e-15);
});
test('Orthonormal frame, TT rest geodesics, proper time and a transported transverse ruler',()=>{
  const p={...defaults,amplitude:.002,frequency:1},rt=waveRuntime(p),q=[0,.2,.1,0],e=rt.event(q);
  const v=components=>({baseEvent:e,components});
  assert.ok(L.constructObserverFrame(rt,e,{U:v([1,0,0,0]),seeds:[v([0,1,0,0]),v([0,0,1,0]),v([0,0,0,1])]}).ok);
  const tr=L.solveSpacetimeGeodesic(rt,{event:e,tangent:v([1,0,0,0]),parameterKind:'proper-time',expectedClass:'timelike',lambdaRange:[0,1.75],stepSize:.05});
  assert.equal(tr.status,'completed');assert.deepEqual(tr.value.lastAccepted.event.q.slice(1),q.slice(1));
  const path=L.pathFromTrajectory(rt,tr).value;near(L.properTime(rt,path).value.valueInternal,1.75,1e-12);
  const result=L.transportVector(rt,{initial:v([0,1,0,0]),path,stepSize:.01});
  assert.equal(result.status,'completed');near(result.value.lastAccepted.V[1],1/Math.sqrt(1+packet(1.75,p).plus[0]),2e-10);
});
test('Compact C2 packet, circular quadrature, spin-two rotation and tiny measurable proper distance',()=>{
  const p={...defaults,frequency:1,ratio:1};for(const t of [-1,0,5,6])for(const a of Object.values(packet(t,p)))assert.deepEqual(a,[0,0,0]);
  const u=2.13,w=packet(u,p);near(Math.hypot(w.plus[0],w.cross[0]),p.amplitude*Math.sin(Math.PI*u/5)**4,1e-36);
  const rotated=basis({...p,psi:Math.PI/4});near(rotated.plus[0][1],1,1e-15);near(rotated.plus[0][0],0,1e-15);
  near(properChange([1,0,0],[[1e-21,0,0],[0,-1e-21,0],[0,0,0]]),5e-22,1e-38);
});
test('Jacobi RK4 converges against analytic separation and cross shear with undisturbed initial data',()=>{
  const p={...defaults,frequency:1,ratio:.7},T=2.31,w=packet(T,p);
  const err=[20,40,80].map(n=>{const s=deviations(0,T,n,t=>packet(t,p)).at(-1);return Math.max(Math.abs(s[0]-w.plus[0]/2),Math.abs(s[1]-w.cross[0]/2));});
  assert.ok(err[0]/err[1]>13&&err[1]/err[2]>13,err.join(','));
});
for(const masses of [[30,30],[32,9],[1.5,1.3]])test('Kepler, energy balance, orbital phase and chirp for '+masses,()=>{
  const p={...binaryDefaults,m1:masses[0],m2:masses[1]},m=binary(p),t=m.duration*.61,dt=m.duration*1e-6;
  const o=m.orbit(t),l=m.orbit(t-dt),r=m.orbit(t+dt);near(m.Mc/solarSeconds,(p.m1*p.m2)**.6/(p.m1+p.m2)**.2,2e-13);
  near(o.omega**2*o.R**3/m.M,1,1e-14);near(o.f/(o.omega/(2*Math.PI)),2,1e-14);
  near((r.energy-l.energy)/(2*dt*o.power),-1,1e-8);near((r.phase-l.phase)/(2*dt*o.omega),1,1e-8);
  const chirp=96/5*Math.PI**(8/3)*m.Mc**(5/3)*o.f**(11/3);near((r.f-l.f)/(2*dt*chirp),1,1e-8);
  near(m.orbit(m.duration).R/m.M,12,1e-12);assert.equal(m.orbit(m.duration+dt),null);assert.equal(m.strain(-dt),null);
});
test('Quadrupole projection, inclination, distance and phase-preserving two-epoch reception',()=>{
  for(const inclination of [0,Math.PI/4,Math.PI/2]){const p={...binaryDefaults,inclination},m=binary(p),t=m.duration*.42,o=m.orbit(t),w=m.strain(t),ci=Math.cos(inclination);
    const A=4*m.Mc**(5/3)*(Math.PI*o.f)**(2/3)/m.D;
    near(w.plus[0]/A,(1+ci*ci)*Math.cos(2*o.phase)/2,1e-13);near(w.cross[0]/A,ci*Math.sin(2*o.phase),1e-13);
    const far=binary({...p,distance:p.distance*2});near(far.strain(t).plus[0],w.plus[0]/2,2e-36);near(far.D,2*m.D,0);
    assert.equal(reception(m,'source',t).status,'before');assert.equal(reception(m,'arrival',-.1).wave,null);
    assert.deepEqual(reception(m,'arrival',t).wave,w);assert.deepEqual(reception(m,'arrival',t,.01).wave,m.strain(t-.01));
  }
  assert.throws(()=>binary({...binaryDefaults,r0:11}));assert.throws(()=>binary({...binaryDefaults,distance:1e-16}));
});
test('Detector tensor, blind spots, sign, 4 km reference and finite-arm exclusion',()=>{
  const b=basis(defaults),a=antenna(b,0);near(a.F[0],1,0);near(a.F[1],0,0);
  const det=detector(a,1e-21,0,4000,1064,100);near(det.diff,4e-18,1e-32);near(det.du,2e-18,1e-32);near(det.dv,-2e-18,1e-32);
  near(det.phase,4*Math.PI*4e-18/1.064e-6,1e-25);near(antenna(b,Math.PI/4).F[1],1,1e-15);
  near(antenna(b,Math.PI/2).F[0],-1,1e-15);
  const blind=antenna(basis({...defaults,theta:Math.PI/2,phi:Math.PI/4}),0);near(max(blind.F),0,1e-15);
  assert.equal(detector(a,1e-21,0,1e6,1064,100).status,'long-wave-limit');
  assert.equal(detector(a,1e-21,0,1e6,1064,100).diff,undefined);
});
test('Sampling, noise reproducibility, origin separation and shared timeline',()=>{
  const m=experiment({...initial(),kind:'binary'}),n=experiment(m.p);assert.ok(m.fs>=79.99*m.maxF);
  assert.deepEqual(m.samples[11],n.samples[11]);assert.equal(m.event(.001,'source').det,null);
  assert.equal(m.event(.001,'arrival').state,'valid');assert.equal(resolveRoute('#/spacetime/gravitational-waves').lab,'waves');
});

test('Outgoing waveform on a distant simultaneous slice has transit delay and inverse-radius decay',()=>{
  const m=binary(binaryDefaults),r=122/m.f0,u=.4*m.duration,dr=.1/m.f0;
  const a=m.farField(r,u,r),b=m.farField(r,u+dr,r+dr);
  near(a.emission,b.emission,3e-14);near(a.plus*r,b.plus*(r+dr),2e-14);
  assert.equal(m.farField(r,0,r+dr).status,'before');assert.equal(m.farField(r,0,m.R0*2).status,'near-zone');
});
