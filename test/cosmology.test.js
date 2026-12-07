import test from 'node:test';
import assert from 'node:assert/strict';
import {presets,evolution} from '../src/math/lorentzian/spacetimes/friedmann.js';
import {flrwRuntime,tensors,launch,S} from '../src/math/lorentzian/spacetimes/flrw.js';
import {signal,received,distanceMeasures,separation,triangle} from '../src/math/lorentzian/spacetimes/cosmicOptics.js';
import {resolveRoute} from '../src/shell/router.js';
const p=(preset,extra={})=>({h0:70,...presets[preset],...extra});
function near(x,y,tol=1e-7){assert.ok(Math.abs(x-y)<=tol*Math.max(1,Math.abs(y)),x+' vs '+y);}
const history={
  radiation:a=>[(a*a-1)/2,a-1],matter:a=>[2*(a**1.5-1)/3,2*(Math.sqrt(a)-1)],
  deSitter:a=>[Math.log(a),1-1/a],milne:a=>[a-1,Math.log(a)]
};
for(const name of Object.keys(history))test(name+' expansion, conformal time, inverse interpolation and H0 scaling',()=>{
  for(const h0 of [50,70,91]){const bg=evolution(p(name,{h0}));for(const a of [.021,.23,.889,1,1.56,3.2]){
    const s=bg.at(a),[t,eta]=history[name](a);near(s.t,t/bg.h,2e-8);near(s.eta,eta/bg.h,2e-8);
    near(bg.atTime(t/bg.h),a,2e-8);near(bg.atEta(eta/bg.h),a,2e-8);
    const d=a*1e-5;near((bg.at(a+d).eta-bg.at(a-d).eta)/(bg.at(a+d).t-bg.at(a-d).t),1/a,1e-6);
  }}
});
for(const name of Object.keys(presets))test(name+' metric and generic four-dimensional curvature',()=>{
  const params=p(name),bg=evolution(params),rt=flrwRuntime(params);
  for(const a of [.65,1,1.4]){
    const s=bg.at(a),f=tensors(rt,[s.t,.55,1.12,.3]),A=s.acc/a,B=s.H**2+bg.K/a**2;
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){near(f.g[i][j],f.g[j][i]);near(f.g[i].reduce((v,g,k)=>v+g*f.inverse[k][j],0),Number(i===j));}
    assert.deepEqual(f.g.map((r,i)=>Math.sign(r[i])),[-1,1,1,1]);
    near(f.scalar,6*(A+B),2e-5);near(f.kretschmann,12*(A*A+B*B),2e-5);
    near(f.einstein[0][0],3*B,2e-5);near(f.einstein[1][1]/(a*a),-2*A-B,2e-5);
    near(f.gamma[1][0][1],s.H,1e-7);near(s.spatialR,6*bg.K/a**2);
    if(name==='milne')assert.ok(Math.max(...f.riemann.flat(3).map(Math.abs))<2e-5);
    if(name==='radiation'){near(f.scalar,0,2e-5);assert.ok(f.kretschmann>0);}
  }
  assert.equal(rt.at([0,0,.7,0]).ok,false);assert.equal(rt.at([0,.5,0,0]).ok,false);assert.equal(rt.at([10000,.5,1,0]).ok,false);
});
test('Friedmann constraint, differentiated continuity and acceleration with mixed densities',()=>{
  const bg=evolution(p('lcdm',{r:.07,m:.33,k:-.04,L:.64}));
  for(const a of [.35,.98,1.7]){const s=bg.at(a),eps=1e-5;
    near(s.H**2,(8*Math.PI/3)*(s.rhoR+s.rhoM+s.rhoL)-bg.K/a**2);
    const lo=bg.at(a-eps),hi=bg.at(a+eps),dr=(hi.rhoR+hi.rhoM-lo.rhoR-lo.rhoM)/(hi.t-lo.t);
    near(dr,-3*s.H*(s.rhoM+4*s.rhoR/3),3e-6);
    near((hi.adot-lo.adot)/(hi.t-lo.t),s.acc,2e-6);
  }
});
test('No manufactured horizons; early/late limits and topology',()=>{
  for(const [name,past,future] of [['radiation',1,Infinity],['matter',2,Infinity],['milne',Infinity,Infinity],['deSitter',Infinity,1]]){
    const bg=evolution(p(name));const h=bg.horizons(1);
    for(const [key,value] of [['particle',past],['event',future]]){assert.equal(h[key].status,Number.isFinite(value)?'finite':'divergent');if(Number.isFinite(value))near(h[key].value,value);}
    if(name==='deSitter')for(const a of [.25,1.4,4]){near(a*bg.horizons(a).event.value,1);assert.equal(bg.horizons(a).age.status,'divergent');}
  }
  const rt=flrwRuntime(p('matter',{m:2,k:-1})),closed=evolution(rt.parameters);
  near(closed.high,2);assert.equal(closed.horizons(1).event.status,'undetermined');
  near(closed.horizons(1).cap,Math.PI);assert.equal(rt.at([0,Math.PI,1,0]).ok,false);
  assert.equal(distanceMeasures(closed,1,1,Math.PI).status,'caustic');assert.throws(()=>closed.at(2.1));
  const bounce=evolution(p('deSitter',{k:-1,L:2}));near(bounce.low,1/Math.sqrt(2));assert.equal(bounce.horizons(1).particle.status,'undetermined');
  const recollapse=evolution(p('matter',{m:1.1,L:-.1}));near(recollapse.high,Math.cbrt(11));
});
test('Comoving clocks, tilted timelike and null geodesics use shared engine',()=>{
  const rt=flrwRuntime(p('matter')),bg=evolution(rt.parameters),q=[0,.5,1.3,.2];
  for(const [type,speed,angle] of [['timelike',0,0],['timelike',.55,.57],['null',1,0],['null',1,.67]]){
    const run=launch(rt,q,type,speed,angle,.45,.016);assert.equal(run.status,'completed',JSON.stringify(run.error));
    for(const s of run.value.samples){
      const [t,x,theta]=s.event.q,a=bg.atTime(t);near(s.normSquared,type==='null'?0:-1,1e-7);assert.equal(s.causal.orientation,'future');
      if(!speed){near(t,s.lambda);near(x,q[1]);}
      else{const momentum=a*a*Math.hypot(s.u[1],S(bg.K,x)*s.u[2],S(bg.K,x)*Math.sin(theta)*s.u[3]);
        near(momentum,type==='null'?1:speed/Math.sqrt(1-speed**2),1e-7);}
      if(type==='null'&&!angle)near(x-q[1],bg.at(a).eta,1e-7);
    }
  }
});
test('RK4 step refinement for a free particle with nonradial momentum',()=>{
  const rt=flrwRuntime(p('matter')),q=[0,.7,1.3,.1];
  const solve=h=>{const run=launch(rt,q,'timelike',.52,.5,.36,h);assert.equal(run.status,'completed');return run.value.lastAccepted.event.q[1];};
  const ref=solve(.0015),errors=[.06,.03,.015].map(h=>Math.abs(solve(h)-ref));
  assert.ok(errors[0]>10*errors[1]&&errors[1]>9*errors[2],errors.join(','));
});
test('Signal arrival, physical wavelength, reciprocity and light cone inversion',()=>{
  const bg=evolution(p('matter')),ae=.49,x=.4,r=signal(bg,ae,x);
  near(r.ao,(Math.sqrt(ae)+x/2)**2);near(1+r.z,r.ao/ae);
  near(r.dl,(1+r.z)**2*r.da);near(r.dl,r.ao*x*(1+r.z));near(r.frequency,ae/r.ao);
  near(received(bg,r.ao,x).ae,ae);assert.notEqual(r.proper,r.travel);
  const ds=evolution(p('deSitter'));assert.equal(signal(ds,1,1.1).status,'unreachable');assert.equal(received(bg,1,3).status,'beyond-particle');
});
test('Intrinsic pair distances, curvature triangles, Hubble law and parameter rejection',()=>{
  for(const K of [-.5,0,.5]){const x=[.35,.1,.2],y=[-.11,.3,.12];near(separation(K,x,y).chi,separation(K,y,x).chi);
    near(separation(K,x,x).chi,0);near(separation(K,[0,0,0],x).chi,Math.hypot(...x));
    const t=triangle(K,.7);if(K)assert.equal(Math.sign(t.sum-Math.PI),Math.sign(K));
    if(!K){near(t.sum,Math.PI);near(separation(0,x,y).chi,Math.hypot(...x.map((v,i)=>v-y[i])));}
  }
  const bg=evolution(p('lcdm')),lo=bg.at(.99999),hi=bg.at(1.00001);near((hi.a-lo.a)*2/(hi.t-lo.t),2*bg.at(1).H);
  for(const change of [{m:.8},{h0:0},{r:-.1,m:.4},{h0:NaN}])assert.throws(()=>evolution(p('lcdm',change)));
  assert.equal(resolveRoute('#/spacetime/cosmology').lab,'cosmology');
});

test('Closed dust expansion approaches its turnaround from the allowed side',()=>{
  const bg=evolution(p('matter',{m:2,k:-1}));
  for(const a of [.16,1.1,1.98,1.9997]){
    const eta=Math.acos(1-a),t=eta-Math.sin(eta)-(Math.PI/2-1);
    near(bg.at(a).eta,eta-Math.PI/2,2e-8);near(bg.at(a).t,t,2e-8);near(bg.atTime(t),a,2e-8);
  }
  assert.equal(signal(bg,1,3).status,'branch-limit');
});
test('Observable events beyond the cache and errors remain distinct from causal boundaries',()=>{
  const bg=evolution(p('matter'));
  near(signal(bg,1,26).ao,196);near(received(bg,1,1.999).ae,2.5e-7,1e-12);
  assert.equal(signal(bg,1,-1).status,'invalid');
  const broken={...bg,atEta(){throw RangeError('quadrature');}};
  assert.equal(signal(broken,1,1).status,'numerical-failure');assert.equal(received(broken,1,1).status,'numerical-failure');
});

test('Flux and successive wavecrest arrival times independently recover curved-space distance reciprocity',()=>{
  for(const k of [-.22,.27]){
    const params={r:.02,m:.34,k,L:.64-k,h0:77},bg=evolution(params),rt=flrwRuntime(params);
    const ae=.62,chi=.57,first=signal(bg,ae,chi),next=signal(bg,ae+1e-5,chi);
    const properIntervalRatio=(bg.at(next.ao).t-bg.at(first.ao).t)/(bg.at(ae+1e-5).t-bg.at(ae).t);
    near(properIntervalRatio,1+first.z,2e-5);
    const sphereArea=4*Math.PI*(first.ao*S(bg.K,chi))**2,flux=first.frequency/(properIntervalRatio*sphereArea);
    near(Math.sqrt(1/(4*Math.PI*flux)),first.dl,2e-5);
    const at=bg.at(ae),f=tensors(rt,[at.t,.63,1.35,.14]),B=at.H**2+bg.K/ae**2;
    near(f.scalar,6*(at.acc/ae+B),3e-5);near(f.kretschmann,12*((at.acc/ae)**2+B**2),3e-5);
  }
});
