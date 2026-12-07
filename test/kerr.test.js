import test from 'node:test';
import assert from 'node:assert/strict';
import {kerrRuntime,boundaries,isco,geometry,circularOmega} from '../src/math/lorentzian/spacetimes/kerr.js';
import {schwarzschildRuntime} from '../src/math/lorentzian/spacetimes/schwarzschild.js';
import {unwrap} from '../src/math/lorentzian/results.js';
import {curvatureAt,contractRiemann} from '../src/math/lorentzian/curvature.js';
import {cameraRay,launch,orbitLaunch,integrate,momentum,diskShift} from '../src/math/lorentzian/spacetimes/kerrGeodesics.js';
import {integrateRay,shadowAngle} from '../src/labs/appearance/optics.js';
import {resolveRoute} from '../src/shell/router.js';

const near=(actual,expected,tol=1e-10)=>assert.ok(Math.abs(actual-expected)<=tol,`${actual} vs ${expected}, tolerance ${tol}`);
const gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
test('Kerr route and exterior domain reject invalid parameters, horizon and poles',()=>{
  assert.equal(resolveRoute('#/spacetime/kerr').lab,'kerr');
  for(const [m,s] of [[0,0],[1,1.01],[1,-1.01],[NaN,.7],[1,Infinity]])assert.equal(kerrRuntime(m,s).ok,false);
  const rt=unwrap(kerrRuntime(1,1));
  for(const q of [[0,1,1,0],[0,1.000001,1,0],[0,5,0,0],[0,5,Math.PI,0]]){
    const result=rt.at(q);assert.equal(result.error.code,'domain-boundary');assert.ok(result.error.details.boundaryId);
  }
  assert.throws(()=>orbitLaunch({chi:-1,radius:2.1,kind:'retrograde'}));
});
for(const chi of [0,.7,-.7,.999,-.999,1,-1]){
  test('BL metric, derivative, vacuum tensors and analytic Weyl invariant χ='+chi,()=>{
    const m=1.7,rt=unwrap(kerrRuntime(m,chi)),a=m*chi;
    for(const [r,h] of [[4*m,.86],[6*m,Math.PI/2]]){
      const q=[0,r,h,0],{g,inverse,determinant,inertia}=unwrap(rt.at(q));
      const sigma=r*r+(a*Math.cos(h))**2;
      near(determinant,-(sigma**2)*Math.sin(h)**2,1e-8);
      near(g[0][3],-2*m*r*a*Math.sin(h)**2/sigma);
      assert.equal(inertia.negative,1);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){near(g[i][j],g[j][i]);near(g[i].reduce((sum,v,k)=>sum+v*inverse[k][j],0),+(i===j));}
      if(chi===0)assert.ok(gap(g.flat(),unwrap(unwrap(schwarzschildRuntime(m)).at(q)).g.flat())<1e-12);
      const curv=unwrap(curvatureAt(rt,rt.event(q)));
      assert.ok(curv.diagnostics.metricCompatibility<1e-7);
      assert.ok(Math.max(...curv.ricci.flat().map(Math.abs),...curv.einstein.flat().map(Math.abs),Math.abs(curv.scalar))<2e-7);
      const z=a*Math.cos(h);
      const reference=48*m*m*(r**6-15*r**4*z*z+15*r*r*z**4-z**6)/sigma**6;
      near(contractRiemann(curv.lowered,inverse),reference,2e-7*Math.abs(reference));
    }
  });
  test('horizons, static limit, ZAMO drag and ISCO χ='+chi,()=>{
    const a=chi,{plus,minus,omegaH}=boundaries(1,chi,0);
    near(plus+minus,2);near(plus*minus,a*a);near(boundaries(1,chi,0).ergo,plus);
    near(boundaries(1,chi,Math.PI/2).ergo,2);
    near(geometry(plus,.7,1,a).omega,omegaH);
    const rt=unwrap(kerrRuntime(1,chi)),q=[0,5,.7,0],g=unwrap(rt.at(q)).g;
    near(geometry(5,.7,1,a).omega,-g[0][3]/g[3][3]);assert.equal(Math.sign(omegaH),Math.sign(chi));
    for(const retro of [false,true]){
      const r=isco(1,chi,retro),signed=(retro?-1:1)*Math.abs(a);
      near(r*r-6*r+8*signed*Math.sqrt(r)-3*a*a,0,1e-10);
      assert.ok(retro?r>=6:r<=6);
    }
  });
}
test('extremal ISCO limits and zero-spin circular tetrad and frequency ratio',()=>{
  near(isco(2,0),12);near(isco(1,-1),1);near(isco(1,1,true),9);
  const ray=cameraRay({chi:0,inclination:70},0,.2);
  near(diskShift(ray,8),Math.sqrt((1-3/8)/(1-2/35)));
  const rt=unwrap(kerrRuntime(1,.7));
  const ray2=cameraRay({chi:.7,inclination:70},.5,.1);
  const r=8,g=unwrap(rt.at([0,r,Math.PI/2,0])).g,om=circularOmega(r,1,.7,false);
  const ut=1/Math.sqrt(-(g[0][0]+2*om*g[0][3]+om**2*g[3][3]));
  near(diskShift(ray2,r),1/Math.abs(ut*(-ray2.E+om*ray2.L)));
});
for(const mass2 of [0,1])test('generic inclined geodesic constraints and fourth-order convergence, mass²='+mass2,()=>{
  const rt=unwrap(kerrRuntime()),ray=launch({r:8,theta:1.1},[-.16,.14,.37],mass2);
  const solve=step=>integrate(ray,{step,duration:.24}),traj=solve(.002);
  assert.equal(traj.reason,'duration');
  for(const s of traj.samples.filter((_,i)=>i%6===0)){
    const u=momentum(ray,s),g=unwrap(rt.at(s.slice(0,4))).g,p=g.map(row=>row.reduce((sum,x,i)=>sum+x*u[i],0));
    near(p.reduce((sum,x,i)=>sum+x*u[i],0),-mass2,1e-9);
    near(-p[0],ray.E);near(p[3],ray.L);
    near(p[2]**2+Math.cos(s[2])**2*(ray.a**2*(mass2-p[0]**2)+(p[3]/Math.sin(s[2]))**2),ray.Q,2e-9);
  }
  const end=step=>solve(step).samples.at(-1),reference=end(.00025);
  assert.ok(gap(end(.008),reference)/gap(end(.004),reference)>14);
  const back=integrate({...ray,state:traj.samples.at(-1)},{duration:-.24,step:.002});
  assert.ok(gap(back.samples.at(-1),ray.state)<1e-9);
});
test('circular radius, coordinate frequency, frame-dragged radial fall and causal endpoints',()=>{
  for(const chi of [-.85,.85])for(const kind of ['prograde','retrograde']){
    const ray=orbitLaunch({chi,radius:10,kind}),v=integrate(ray,{duration:1.4});
    for(const s of v.samples){near(s[1],10,1e-10);near(s[2],Math.PI/2);}
    const s=v.samples.at(-1);near(s[3]/s[0],circularOmega(10,1,chi,kind==='retrograde'));
  }
  for(const kind of ['infall','capture','escape']){
    const ray=orbitLaunch({kind}),trace=integrate(ray);
    assert.equal(trace.reason,kind==='escape'?'escaped':'horizon-limit');
    assert.ok(trace.samples.every(s=>s[1]>ray.plus));
    if(kind==='infall'){near(ray.L,0);assert.ok(trace.samples.at(-1)[3]>0);}
  }
});
test('finite-observer Schwarzschild shadow and Stage 5 null-ray solver agree on both sides of critical impact',()=>{
  for(const ratio of [.3,.93,.999,1.001,1.07,1.4]){
    const angle=ratio*shadowAngle(35),x=Math.tan(angle)/Math.tan(38*Math.PI/360),ray=cameraRay({inclination:68,chi:0},x,0);
    const b=Math.sqrt(ray.Q+ray.L**2)/Math.abs(ray.E);
    const trace=integrate(ray,{step:.0015});
    assert.equal(trace.reason,integrateRay(b,35,4096).captured?'horizon-limit':'escaped');
    assert.equal(trace.reason,ratio<1?'horizon-limit':'escaped');
  }
});
test('higher-order equator crossings converge; reversing spin and azimuth mirrors the ray',()=>{
  function trace(chi,x,step){return integrate(cameraRay({chi,inclination:72},x,.05),{step});}
  const fine=trace(.7,-.32,.0005),medium=trace(.7,-.32,.002),coarse=trace(.7,-.32,.006);
  assert.equal(fine.reason,'escaped');assert.equal(fine.crossings.length,2);
  assert.ok(fine.crossings[0].r<isco(1,.7));assert.ok(fine.crossings[1].r>isco(1,.7));
  const error=v=>Math.abs(fine.crossings[1].r-v.crossings[1].r);
  assert.ok(error(medium)<error(coarse));assert.ok(error(medium)<.002);
  const mirror=trace(-.7,.32,.0005);
  near(fine.crossings[1].r,mirror.crossings[1].r);near(fine.crossings[1].phi,-mirror.crossings[1].phi);
});

test('equatorial Kerr critical directions agree with unstable photon orbit constants',()=>{
  for(const a of [.55,-.8,.999]){
    const metric=unwrap(unwrap(kerrRuntime(1,a)).at([0,35,Math.PI/2,0])).g;
    const R=Math.sqrt(metric[3][3]),omega=-metric[0][3]/metric[3][3],alpha=Math.sqrt(-metric[0][0]+(omega*R)**2);
    for(const sign of [-1,1]){
      const r=2*(1+Math.cos(2/3*Math.acos(sign*a)));
      const xi=(r*r*(r-3)+a*a*(r+1))/(a*(1-r));
      const dir=-xi*alpha/(R*(1-omega*xi));
      const criticalX=dir/(Math.sqrt(1-dir*dir)*Math.tan(38*Math.PI/360));
      for(const factor of [.999,1.001]){
        const ray=cameraRay({chi:a,inclination:90},criticalX*factor,0);
        const trace=integrate(ray,{step:.0008,duration:15});
        assert.equal(trace.reason,factor<1?'horizon-limit':'escaped');
      }
    }
  }
});
test('meridional polar transit preserves the null ray and reports its chart reflection',()=>{
  const ray=cameraRay({chi:0,inclination:20},0,.85),trace=integrate(ray,{step:.001});
  assert.equal(trace.reason,'escaped');assert.ok(trace.axisPasses>0);
  assert.ok(trace.samples.every(s=>s[2]>=0 && s[2]<=Math.PI));
  near(trace.samples.at(-1)[1],400,1e-7);
});

test('registered BL chart and Carter flow agree with shared Christoffel solver at equal affine time',async()=>{
  const {solveSpacetimeGeodesic}=await import('../src/math/lorentzian/geodesic.js');
  const rt=unwrap(kerrRuntime(1,-.7));
  for(const mass2 of [0,1]){
    const ray=launch({chi:-.7,r:7,theta:.8},[-.17,.14,.37],mass2);
    const end=integrate(ray,{duration:.07,step:.0005}).samples.at(-1);
    const event=rt.event(ray.state.slice(0,4));
    const checked=solveSpacetimeGeodesic(rt,{event,tangent:{baseEvent:event,components:momentum(ray,ray.state)},
      expectedClass:mass2?'timelike':'null',parameterKind:mass2?'proper-time':'affine',lambdaRange:[0,end[6]],stepSize:.07});
    assert.equal(checked.status,'completed',JSON.stringify(checked.error));
    assert.ok(gap(checked.value.lastAccepted.event.q,end.slice(0,4))<1e-9);
    assert.ok(gap(checked.value.lastAccepted.u,momentum(ray,end))<1e-9);
  }
  for(const launch of rt.definition.initialConditions(rt.parameters,'bl')){
    const q=launch.event.q,u=launch.tangent.components,g=unwrap(rt.at(q)).g;
    near(u.reduce((sum,ui,i)=>sum+ui*g[i].reduce((row,gij,j)=>row+gij*u[j],0),0),launch.expectedClass==='null'?0:-1);
  }
});

test('linked optical event reproduces the analytic radial Schwarzschild light travel time',async()=>{
  const {imageOfEvent}=await import('../src/labs/kerr/launchImage.js');
  const camera={chi:0,m:1,azimuth:0,inclination:90,field:38};
  const hit=imageOfEvent(camera,[7,9,Math.PI/2,0]);
  near(hit.x,0);near(hit.y,0);near(hit.arrival,7+26+2*Math.log(33/7),.0002);
  assert.equal(imageOfEvent(camera,[0,40,Math.PI/2,0]),null);
});
test('linked optical directions retrace to the selected events at the inferred times for either spin sign',async()=>{
  const {imageOfEvent}=await import('../src/labs/kerr/launchImage.js');
  for(const chi of [-.8,.8]){
    const camera={chi,m:2,azimuth:.3,inclination:65,field:38},event=[14,15,1.2,1.5];
    const hit=imageOfEvent(camera,event);
    const trace=integrate(cameraRay(camera,hit.x,hit.y),{duration:hit.duration/camera.m,step:.0003});
    assert.equal(trace.reason,'duration');
    const last=trace.samples.at(-1);near(last[1],event[1],.0001);near(last[2],event[2],.00001);near(last[3],event[3],.00001);
    near(hit.arrival+last[0],event[0],.0003);
  }
});
