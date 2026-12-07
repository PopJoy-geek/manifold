import test from 'node:test';
import assert from 'node:assert/strict';
import {shape,embedding,wormholeRuntime,fieldData,initialVelocity,integrate,constants,cameraFrame,bridgeAttempt} from '../src/math/lorentzian/spacetimes/wormhole.js';
import {geometry,radialEvent,kruskalRuntime} from '../src/math/lorentzian/spacetimes/kruskal.js';
import {causalPair} from '../src/math/lorentzian/spacetimes/kruskalExperiments.js';
import {skyRay,directImage,skyDirection,sight,pastRay} from '../src/labs/wormhole/optics.js';
import {resolveRoute} from '../src/shell/router.js';
import {rk4} from '../src/math/lorentzian/rk4StepDoubling.js';
const near=(actual,expected,tol=1e-8)=>assert.ok(Math.abs(actual-expected)<=tol,actual+' vs '+expected);
const equator=Math.PI/2,identity=[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];

test('Both embeddings reproduce their induced metrics, including the smooth shared ring',()=>{
  for(const a of [.5,1,3])for(const model of ['ellis','er'])for(const h of [-2,-.7,0,.3,1.7]){
    const eps=1e-5,point=embedding(model,h,.47,a),plus=embedding(model,h+eps,.47,a),minus=embedding(model,h-eps,.47,a);
    const gHH=plus.reduce((sum,v,i)=>sum+((v-minus[i])/(2*eps))**2,0);
    near(gHH,model==='er'?4*a*a*(1+h*h):a*a,2e-8);
    const r=Math.hypot(...point.slice(0,2));near(r,model==='er'?a*(1+h*h):a*Math.hypot(1,h));
    near(embedding(model,-h,.47,a)[2],-point[2]);if(!h)near(r,a);
    if(model==='er'){
      const X=h*Math.exp((1+h*h)/2);
      near(geometry(0,X,a/2).r,r);assert.ok(kruskalRuntime(a/2).at(radialEvent([0,X])).ok);
    }
  }
});
test('An ER attempt from either exterior enters II; monotone U,V forbid the opposite exterior',()=>{
  for(const side of [-1,1])for(const kind of ['null','timelike']){
    const v=bridgeAttempt(1,side,kind);assert.equal(v.termination.details.boundaryId,'radial-cutoff');
    let u=-Infinity,w=-Infinity;
    for(const sample of v.value.samples){
      const g=geometry(...sample.event.q.slice(0,2),.5);
      assert.ok(g.U>=u-1e-11 && g.V>=w-1e-11);
      u=g.U;w=g.V;
    }
    assert.equal(geometry(...v.value.lastAccepted.event.q.slice(0,2),.5).region,'II');
    assert.equal(causalPair([0,side*.8],[0,-side*.8],.5).connects,false);
  }
});
for(const a of [.5,1,2.5])test('Throat, Ricci, Kretschmann and orthonormal Einstein stress a='+a,()=>{
  const rt=wormholeRuntime(a,0);
  for(const l of [-3*a,-a*1e-4,0,a*1e-4,2*a])for(const theta of [.72,1.54]){
    const q=[.1,l,theta,.4],f=fieldData(rt,q),r2=l*l+a*a,A=a*a/(8*Math.PI*r2*r2);
    near(f.R*r2*r2/(-2*a*a),1,2e-7);near(f.K*r2**4/(12*a**4),1,2e-7);
    near(f.rho/A,-1,2e-7);near(f.pr/A,-1,2e-7);near(f.pt/A,1,2e-7);near(f.nec/A,-2,2e-7);
    assert.deepEqual([f.NEC,f.WEC,f.SEC,f.DEC],[false,false,false,false]);
    near(f.gamma[1][2][2],-l);near(f.gamma[2][1][2],l/r2);near(f.det,-r2*r2*Math.sin(theta)**2);
    for(let i=0;i<4;i++)near(f.g[i][i]*f.inverse[i][i],1);
    assert.equal(f.g.filter((row,i)=>row[i]<0).length,1);
  }
  assert.equal(rt.at([0,0,0,0]).ok,false);
});
test('Bounded redshift, asymptotic flatness, flare-out and independent nonzero-redshift Einstein equations',()=>{
  for(const alpha of [-.35,.2,.35]){
    const p={a:1.4,alpha},rt=wormholeRuntime(p.a,alpha),{a}=p;
    near(shape(0,p).b,a);near(shape(0,p).lapse,Math.exp(alpha));near(shape(1e7,p).lapse,1);
    const b=r=>a*a/r;near((b(a+1e-6)-b(a-1e-6))/2e-6,-1,1e-8);
    for(const l of [0,-1.2,1.2,6,20]){
      const {r,dPhi}=shape(l,p),f=fieldData(rt,[0,l,1.2,0]),dr=l/r,ddr=a*a/r**3;
      const d2Phi=-2*alpha*a*a*(a*a-3*l*l)/r**6;
      near(8*Math.PI*f.pr,(-1+dr*dr+2*r*dr*dPhi)/r**2,4e-8);
      near(8*Math.PI*f.pt,ddr/r+d2Phi+dPhi**2+dr*dPhi/r,5e-8);
      if(l)assert.ok(b(r)<r);if(l===20)assert.ok(f.K<1e-6);
    }
  }
  assert.throws(()=>wormholeRuntime(-1,0));assert.throws(()=>wormholeRuntime(1,.9));
});
function trajectory(kind,l,L,speed,duration,alpha=0,h=.03,theta=equator){
  const rt=wormholeRuntime(1,alpha),q=[0,l,theta,.1],u=initialVelocity(q,rt.parameters,{kind,speed,L});
  const run=integrate(rt,q,u,kind,duration,h);assert.equal(run.status,'completed',run.error?.message);
  return run.value.samples;
}
test('Radial null and timelike proper-time clocks cross in both parameter directions',()=>{
  for(const kind of ['null','timelike']){
    const samples=trajectory(kind,2,0,.7,5),v0=samples[0];
    for(const v of samples){
      near(v.event.q[1],2+v0.u[1]*v.lambda);near(v.event.q[0],v0.u[0]*v.lambda);
      near(v.normSquared,kind==='null'?0:-1);assert.equal(v.causal.orientation,'future');
    }
    const end=samples.at(-1);assert.ok(end.event.q[1]<0);
    const reverse=integrate(wormholeRuntime(),end.event.q,end.u,kind,-5,.03);
    near(reverse.value.lastAccepted.event.q[1],2);near(reverse.value.lastAccepted.event.q[0],0);
  }
});
test('Nonradial trajectories conserve angular momentum and energy, can turn or cross',()=>{
  for(const [kind,L,cross,theta] of [['null',.82,true,1.1],['null',1.15,false,equator],['timelike',.4,true,1.2],['timelike',1.1,false,equator]]){
    const samples=trajectory(kind,3,L,.65,12,0,.025,theta);
    for(const v of samples){
      const c=constants(v.event.q,v.u,{a:1,alpha:0});near(c.L,Math.abs(L),2e-8);
      near(v.u[1]**2,c.E**2-(kind==='null'?0:1)-L**2/(1+v.event.q[1]**2),1e-8);
    }
    assert.equal(samples.at(-1).event.q[1]<0,cross);if(!cross)assert.ok(samples.at(-1).u[1]>0);
  }
});
test('Throat photon orbit, critical limit, nonzero-redshift orbit and RK4 refinement',()=>{
  for(const alpha of [0,.28]){
    const rt=wormholeRuntime(1,alpha),q=[0,0,equator,0],u=[Math.exp(-2*alpha),0,0,Math.exp(-alpha)];
    const v=integrate(rt,q,u,'null',5,.04);assert.equal(v.status,'completed');near(v.value.lastAccepted.event.q[1],0,1e-12);
  }
  const ref=trajectory('timelike',1.5,.49,.65,3,.15,.006).at(-1).event.q;
  const err=[.16,.08,.04].map(h=>Math.abs(trajectory('timelike',1.5,.49,.65,3,.15,h).at(-1).event.q[1]-ref[1]));
  assert.ok(err[0]/err[1]>12&&err[1]/err[2]>12);
});

// Independent Hamiltonian affine IVP; neither turning-radius root nor quadrature
// from the transfer function is used. Add asymptotic flat-space angular tail.
function reference(l,eta,alpha){
  const r=Math.hypot(1,l),b=r*Math.exp(-alpha/(r*r))*Math.sin(eta);
  let y=[l,Math.exp(-alpha/(r*r))*Math.cos(eta),0],t=0;
  const rhs=(_,[x,v])=>{const r2=1+x*x;
    return [v,2*alpha*x/r2**2*Math.exp(-2*alpha/r2)+b*b*x/r2**2,b/r2];};
  for(let i=0;i<10000&&Math.abs(y[0])<3000;i++){
    const dt=.012*(1+Math.abs(y[0]));y=rk4(t,t+dt,y,rhs);t+=dt;
  }
  return {side:Math.sign(y[0]),angle:y[2]+Math.asin(b/Math.hypot(1,y[0]))};
}
test('Backward sky transfer vs an independent affine CPU solver, both skies, windings, flat limit',()=>{
  for(const alpha of [-.3,0,.3])for(const l of [-3,-.02,0,.02,3])for(const eta of [.11,.72,1.42,1.82,2.51,3.04]){
    const v=skyRay(l,eta,alpha),ref=reference(l,eta,alpha);
    assert.equal(v.status,'resolved');assert.equal(v.side,ref.side);near(v.angle,ref.angle,8e-4);
    const mirror=skyRay(-l,Math.PI-eta,alpha);near(v.angle,mirror.angle,1e-8);
  }
  near(skyRay(2,Math.PI,0).angle,0);assert.equal(skyRay(2,Math.PI,0).side,-1);
  const eta=Math.PI-Math.asin(.9995/Math.sqrt(10));assert.ok(skyRay(3,eta,0).order>=1);
  assert.equal(skyRay(3,Math.PI-Math.asin(1/Math.sqrt(10)),0).status,'unresolved');
  near(skyRay(100,.8,0).angle,.8,1e-4);
});
test('Observer basis, aberration, sky orientation and directly received moving emitter',()=>{
  for(const v of trajectory('timelike',1,.25,.65,4,.1,.06).filter((_,i)=>i%5===0)){
    const {basis,diagnostics}=cameraFrame(wormholeRuntime(1,.1),v.event.q,v.u);
    assert.ok(diagnostics.spatialOrthonormalityResidual<1e-10);
    const ray=pastRay(basis,sight(.2,.1,1,.1,.2,1.5));near(Math.hypot(...ray.n),1);assert.ok(ray.frequency>0);
    near(Math.hypot(...skyDirection(v.event.q,ray.n,1.3)),1);
  }
  const history=Array.from({length:21},(_,i)=>[i/10,1-i*.05,equator,0,2/Math.sqrt(3),-1/Math.sqrt(3),0,0]);
  const image=directImage(history,[2,2,equator,0],identity,1,0);
  near(image.emission[0],2/3,.0001);near(image.delay,4/3,.0001);near(image.g,1/Math.sqrt(3),1e-6);
  near(image.direction[0],-1);assert.equal(resolveRoute('#/spacetime/wormhole').lab,'wormhole');
});

test('A delayed off-axis source image agrees with an independent forward four-dimensional light ray',()=>{
  const a=1,alpha=.22,rt=wormholeRuntime(a,alpha),source=[0,-1.3,1.27,.14];
  const k=initialVelocity(source,{a,alpha},{kind:'null',speed:.5,L:.37,direction:1});
  const run=integrate(rt,source,k,'null',3.5,.009);
  assert.equal(run.status,'completed');
  const arrival=run.value.lastAccepted.event.q,emissionTime=2;
  const obs=[arrival[0]+emissionTime,...arrival.slice(1)];
  assert.ok(obs[1]>0);
  const emitterU=[1/shape(source[1],{a,alpha}).lapse,0,0,0];
  const history=Array.from({length:81},(_,i)=>[i*.1,...source.slice(1),...emitterU]);
  const image=directImage(history,obs,identity,a,alpha);
  assert.ok(image);
  near(image.emission[0],emissionTime,3e-4);near(image.delay,arrival[0],3e-4);
  near(image.g,shape(source[1],{a,alpha}).lapse/shape(obs[1],{a,alpha}).lapse,1e-8);
  const incoming=run.value.lastAccepted.u,r=Math.hypot(a,obs[1]),energy=shape(obs[1],{a,alpha}).lapse*incoming[0];
  [incoming[1],r*incoming[2],r*Math.sin(obs[2])*incoming[3]].forEach((v,i)=>near(image.direction[i],-v/energy,5e-4));
  assert.throws(()=>cameraFrame(rt,obs,[0,0,0,0]));
});
