import test from 'node:test';
import assert from 'node:assert/strict';
import { compact, expand, locate, geometry, radiusRatio, toKruskal, toSchwarzschild, radialEvent, kruskalRuntime, inspectEvent } from '../src/math/lorentzian/spacetimes/kruskal.js';
import { causalPair, comparison, launch, trace } from '../src/math/lorentzian/spacetimes/kruskalExperiments.js';
import { resolveRoute } from '../src/shell/router.js';
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol, a+' vs '+b);
const at=(sample,m)=>geometry(...sample.event.q.slice(0,2),m);

for(const m of [.5,1,3]){
  test('Static patch transforms and independent null exponential, M='+m,()=>{
    for(const region of ['I','II','III','IV'])for(const factor of [1e-8,.25]){
      const r=2*m*(1+(['I','III'].includes(region)?factor:-factor)),t=.7*m;
      const star=r+2*m*Math.log(Math.abs(r/(2*m)-1)), p=toKruskal(t,r,m,region);
      near(Math.abs(p.U),Math.exp(-(t-star)/(4*m)),1e-10);near(Math.abs(p.V),Math.exp((t+star)/(4*m)),1e-10);
      const back=toSchwarzschild(p.T,p.X,m);near(back.t,t);near(back.r,r);assert.equal(back.region,region);
    }
  });
  test('4D metric, signature, vacuum and independently known tidal curvature, M='+m,()=>{
    const rt=kruskalRuntime(m);
    for(const [T,X] of [[0,.7],[0,-.9],[.65,.3],[-.7,.25],[.4,.4],[-.4,.4],[.4,-.4],[-.4,-.4],[0,0],[.4+.00001,.4]]){
      const q=[T,X,1.1,.6], checked=inspectEvent(rt,q);assert.ok(checked.ok);
      const v=checked.value,r=v.r,C=32*m**3/r*Math.exp(-r/(2*m));
      const entries=[-C,C,r*r,(r*Math.sin(q[2]))**2];
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        near(v.g[i][j],i===j?entries[i]:0);near(v.g[i][j],v.g[j][i]);near(v.inverse[i][j],i===j?1/entries[i]:0);
      }
      near(v.determinant/(-C*C*r**4*Math.sin(q[2])**2),1);
      assert.deepEqual(v.inertia,{negative:1,positive:3,zero:0});
      near(Math.max(...v.ricci.flat().map(Math.abs)),0,1e-7);near(v.scalar*m*m,0,1e-7);
      near(Math.max(...v.einstein.flat().map(Math.abs)),0,1e-7);
      near(v.K*r**6/(48*m*m),1,1e-7);
    }
  });
  test('Independent parabolic free-fall clock and separate forward white-hole IVP, M='+m,()=>{
    const rt=kruskalRuntime(m), {black,white}=comparison(rt);
    assert.equal(black.status,'partial');assert.equal(black.termination.details.boundaryId,'radial-cutoff');
    assert.equal(white.status,'completed');near(at(black.value.lastAccepted,m).r/m,.4,2e-6);
    for (const [run,sign,from,to] of [[black,-1,'I','II'],[white,1,'IV','I']]){
      const samples=run.value.samples,r0=at(samples[0],m).r, seq=[];
      for(const [i,s] of samples.entries()){
        const g=at(s,m);if(seq.at(-1)!==g.region)seq.push(g.region);
        assert.ok(s.u[0]>Math.abs(s.u[1]));near(s.normSquared,-1,1e-8);
        // E=1 radial geodesics obey r^(3/2)=r0^(3/2) ± (3/2) sqrt(2M) τ.
        near((g.r**1.5-r0**1.5-sign*1.5*Math.sqrt(2*m)*s.lambda)/m**1.5,0,2e-7);
        if(i){assert.ok(s.event.q[0]>samples[i-1].event.q[0]);assert.ok(Math.abs(g.r-at(samples[i-1],m).r)<.02*m);}
      }
      assert.deepEqual(seq,[from,to]);
    }
    const s=white.value.samples[Math.floor(white.value.samples.length*.65)];
    const back=trace(rt,s.event.q,s.u,'timelike',{duration:-s.lambda,step:.005*m});
    assert.equal(back.status,'completed');near(at(back.value.lastAccepted,m).r,at(white.value.samples[0],m).r,1e-7*m);
  });
}

test('Inversion at the singular limit, horizon and large radius; invalid and exhausted evaluations',()=>{
  for(const x of [.0001,.05,.3,.98,1,1.02,5,60,500]){
    const s=(x-1)*Math.exp(x);
    near(radiusRatio(s),x,1e-10);
  }
  near(radiusRatio(Number.MAX_VALUE)+Math.log(radiusRatio(Number.MAX_VALUE)-1),Math.log(Number.MAX_VALUE),1e-10);
  const rt=kruskalRuntime(1);
  for(const q of [[1,0,1,0],[-1,0,1,0],[2,0,1,0],[.5,.5,0,0],[0,0,Math.PI,0],[NaN,0,1,0]])assert.equal(rt.at(q).ok,false);
  for(const p of [[1,1],[-1,-1],[-1,1],[1,-1],[0,0]]){assert.equal(geometry(...p,2).r,4);assert.throws(()=>toSchwarzschild(...p,2));}
  assert.throws(()=>radiusRatio(.5,0),e=>e.info.code==='radius-convergence');assert.throws(()=>toKruskal(0,2,1));
  assert.throws(()=>kruskalRuntime(0));assert.throws(()=>toKruskal(1000,2.1,1));assert.throws(()=>expand(0,2));
  const q=radialEvent([.2,.4]),res=trace(rt,q,launch(rt,q,'timelike',.4,1),'timelike',{maxSteps:1});
  assert.equal(res.termination.reason,'budget-exceeded');assert.ok(res.value.lastAccepted.lambda>0);
});

test('Null affine reference, 45-degree propagation in both charts and RK4 convergence',()=>{
  const rt=kruskalRuntime(1), q=radialEvent([0,.8]);
  const u=launch(rt,q,'null',0,-1),g=geometry(0,.8,1),dr=2*(g.dxT*u[0]+g.dxX*u[1]);
  const errors=[];
  for(const step of [.3,.15,.075]){
    const result=trace(rt,q,u,'null',{step,duration:.6});
    assert.equal(result.status,'completed');
    for(const s of result.value.samples){
      const [t,x]=s.event.q;near(t+x,.8);near(s.normSquared,0,1e-12);assert.ok(s.u[0]>0);
      const [p,y]=compact(t,x);near(p+y,Math.atan(.8));
    }
    errors.push(Math.abs(at(result.value.lastAccepted,1).r-(g.r+.6*dr)));
  }
  assert.ok(errors[0]/errors[1]>14 && errors[1]/errors[2]>14);
  for(const [start,direction,end] of [[[0,.8],-1,'II'],[[-.65,.3],1,'I'],[[-.65,.3],-1,'III'],[[0,-.8],1,'II']]){
    const q=radialEvent(start),r=trace(rt,q,launch(rt,q,'null',0,direction),'null',{duration:4});
    const last=r.value.lastAccepted;assert.equal(at(last,1).region,end);near(last.normSquared,0,1e-10);
    assert.ok(Math.abs(last.u[0]-r.value.samples[0].u[0])>1e-3);
  }
});
test('Penrose boundaries, inverses, horizons and radial causal classification',()=>{
  for(const p of [[.8,0],[-.8,.1],[0,2],[0,-3],[-.32,.32],[.32,-.32]]){
    const back=expand(...compact(...p));back.forEach((v,i)=>near(v,p[i]));
  }
  for(const x of [-3,-.3,0,1,9])for(const sign of [-1,1])near(compact(sign*Math.hypot(1,x),x)[0],sign*Math.PI/4);
  near(compact(0,1e10)[1],Math.PI/2,2e-10);
  near(compact(1e8,1e8)[0]+compact(1e8,1e8)[1],Math.PI/2,6e-9);
  for(const [t,x,k] of [[1,1,'future'],[-1,1,'past'],[1,-1,'future'],[-1,-1,'past'],[0,0,'bifurcation']])assert.equal(locate(t,x).horizon,k);
  const a=[-.65,.3],b=[0,.8];assert.equal(causalPair(a,b,1).connects,true);assert.equal(causalPair(b,a,1).order,'past');
  assert.equal(causalPair([0,-.8],[0,.8],1).connects,false);assert.equal(causalPair(a,a,1).kind,'coincident');
  assert.equal(causalPair([0,0],[.4,.4],1).interval,0);
  // X=0 and T=0 are symmetry geodesics. Independent Simpson quadrature checks physical lengths.
  for(const timelike of [true,false]){
    const pos=z=>timelike?[z,0]:[0,z], left=-.3,right=.4,n=200;
    let sum=0;for(let i=0;i<=n;i++)sum+=(i===0||i===n?1:i%2?4:2)*Math.sqrt(geometry(...pos(left+i*(right-left)/n),1).C);
    near(causalPair(pos(left),pos(right),1).interval,(timelike?-1:1)*(sum*(right-left)/(3*n))**2,1e-7);
  }
  assert.equal(resolveRoute('#/spacetime/white-hole').lab,'whitehole');
});

test('Finite-event interval recovers the elapsed clock on an independently integrated off-axis orbit',()=>{
  const rt=kruskalRuntime(1),q=radialEvent([-.45,.36]), u=launch(rt,q,'timelike',.52,1);
  const run=trace(rt,q,u,'timelike',{duration:1.1,step:.01});
  assert.equal(run.status,'completed');
  const end=run.value.lastAccepted.event.q.slice(0,2);
  for(const pair of [[q.slice(0,2),end],[end,q.slice(0,2)]]){
    const result=causalPair(...pair,1);near(result.interval,-(1.1**2),1e-7);
  }
});
