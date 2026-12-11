import test from 'node:test';
import assert from 'node:assert/strict';
import {dot,cone,fluid,flux,llf,recover,entropyPair} from '../src/math/hydrodynamics/fluid.js';
import {geometry,toADM,stressEnergy,mappedPoint,fromADM} from '../src/math/hydrodynamics/geometry.js';
import {wave,michel,initialState} from '../src/math/hydrodynamics/initial.js';
import {gll,axisRepair,weightedPCP,ssprk3} from '../src/math/hydrodynamics/methods.js';
import {dampElements} from '../src/math/hydrodynamics/oe.js';
import {simulation,geometricSource,geometryDerivatives} from '../src/math/hydrodynamics/simulation.js';
import {presets} from '../src/math/hydrodynamics/presets.js';
import {planarWaveDG} from '../src/math/hydrodynamics/dgsem.js';
import {inverseMatrix} from '../src/math/matrix.js';
const near=(a,b,eps=2e-11)=>assert.ok(Math.abs(a-b)<=eps*Math.max(1,Math.abs(b)),a+' vs '+b);
const vector=(a,b,eps)=>a.flat(Infinity).forEach((v,i)=>near(v,b.flat(Infinity)[i],eps));
test('Gamma-law EOS, primitive ordering, cone and bracketed pressure recovery',()=>{
 for(const p of [[1,0,0,.5],[1e-6,.4,-.3,7.73e-9],[.004143,.99464,0,.05]]){
  const g=5/3,state=fluid(p,g);near(state.h,1+2.5*p[3]/p[0]);near(state.cs**2,g*p[3]/(p[0]*state.h));
  near(state.U[0],p[0]/Math.sqrt(1-p[1]**2-p[2]**2));assert.ok(cone(state.U)>0);vector(recover(state.U,g),p);
 }
 for(const p of [[0,0,0,1],[1,0,0,-1],[1,.8,.8,1],[1,0,0,NaN]])assert.throws(()=>fluid(p,1.4));
 assert.throws(()=>fluid([1,0,0,1],1));assert.throws(()=>recover([2,0,0,1],1.4));
});
test('Appendix B two-point entropy identities, consistency and LLF interface sign',()=>{
 const p=[1,.6,-.2,1],q=[.3,-.35,.1,.5],g=4/3,a=fluid(p,g),b=fluid(q,g),dV=b.V.map((v,i)=>v-a.V[i]);
 for(const axis of [-1,0,1]){
  const field=f=>axis<0?f.U:flux(f.P,g,axis);
  const potential=f=>dot(f.V,field(f))-f.eta*(axis<0?1:f.P[axis+1]);
  const dPsi=potential(b)-potential(a);
  near(dot(dV,entropyPair(p,q,g,axis)),dPsi);vector(entropyPair(p,p,g,axis),field(a));
  if(axis>=0){assert.ok(dot(dV,llf(p,q,g,axis))<=dPsi);vector(llf(p,p,g,axis),field(a));}
 }
});
for(const id of ['plane','cylinder','schwarzschild','kerr'])test('ADM and orthonormal metric in '+id,()=>{
 const g=geometry(id,3,.8,1,.7),adm=toADM(g.metric),inverse=inverseMatrix(g.gamma);
 vector(fromADM(adm.alpha,adm.beta,adm.gamma),g.metric);near(adm.alpha,g.alpha);vector(adm.beta.slice(0,2),g.beta);
 for(const i of [0,1])for(const j of [0,1])near(g.theta.reduce((s,row)=>s+row[i]*row[j],0),inverse[i][j]);
 const {u,T}=stressEnergy([1,.3,-.4,.2],5/3,g);near(dot(u,g.metric.map(row=>dot(row,u))),-1);near(T[1][2],T[2][1]);
});
test('Kerr zero-spin limit including chart permutations and BL excision',()=>{
 const k=geometry('kerr',4,1,1,0),s=geometry('schwarzschild',4,Math.PI/2,1),perm=[0,1,3,2];
 vector(k.metric,s.metric.map((_,i)=>perm.map(j=>s.metric[perm[i]][j])));
 const a=.9,r=1+Math.sqrt(1-a*a);near(Math.hypot(...mappedPoint(r,.7,a,1,false)),Math.hypot(r,a));
 assert.equal(mappedPoint(r,.7,a,1,true),null);
});
test('GLL exactness, polynomial derivative and SBP',()=>{
 for(const N of [1,2,3,4,8]){
  const {nodes,weights,D,residual}=gll(N);near(residual,0);near(dot(weights,nodes.map(x=>x**(2*N-2))),2/(2*N-1));
  D.forEach((row,k)=>near(dot(row,nodes.map(x=>x**N)),N*nodes[k]**(N-1)));
 }
});
test('Conservative PCP and axis reconstruction preserve the stored mean',()=>{
 const {weights,D}=gll(2),W=[[-1,2,0,1],[3,0,0,5],[2,0,0,3]],chi=[1,2,1];
 const result=weightedPCP(W,chi,weights),moment=u=>u[0].map((_,k)=>dot(weights,u.map(r=>r[k])));
 vector(moment(result.W),moment(W));assert.ok(result.theta[0]<1);assert.ok(result.W.every(u=>u[0]>0&&cone(u)>0));
 const repair=axisRepair([[1],[3],[5]],[0,1,2],weights,D);vector(moment(repair.repaired),moment([[1],[3],[5]]));assert.equal(repair.repaired[0][0],0);
 vector(axisRepair([[0],[3],[6]],[0,1,2],weights,D).traces,[3]);
});
test('Directional OE preserves χ-weighted moments and damps the measured jumps',()=>{
 const {weights}=gll(2),elements=Array.from({length:4},(_,k)=>({chi:Array.from({length:9},(_,l)=>1+l/9),U:Array.from({length:9},(_,l)=>[1+k+(l%3===1?.3:0)])}));
 const args={nx:2,ny:2,strength:.05,dt:.1},out=dampElements(elements,args),off=dampElements(elements,{...args,strength:0});
 for(const [i,e] of elements.entries()){
  const moment=u=>u.reduce((v,row,l)=>v+e.chi[l]*weights[l%3]*weights[Math.floor(l/3)]*row[0],0);
  near(moment(out[i].U),moment(e.U));vector(off[i].U,e.U);assert.ok(out[i].delta.some(x=>x>0));assert.notDeepEqual(out[i].U,e.U);
 }
});
test('SSPRK3 certifies three stages and matches its cubic stability polynomial',()=>{
 let stages=0;const [v]=ssprk3([1],.2,([x])=>[-x],a=>{stages++;return a;});assert.equal(stages,3);near(v,1-.2+.2**2/2-.2**3/6);
});
test('Cylindrical pressure source balances weighted radial flux at rest',()=>{
 const g=geometry('cylinder',2,3),zero=()=>Array.from({length:4},()=>[0,0,0,0]);
 const dg=[0,1].map(d=>({matrix:zero(),logVolume:d===0?.5:0,dTheta:[[0,0],[0,0]]}));dg[0].matrix[3][3]=4;
 vector(geometricSource([1,0,0,.7],g,5/3,dg,[1,0],0),[0,.7,0,0]);
});
test('Exact periodic wave and Michel critical branch, horizon and four-velocity',()=>{
 vector(wave(.12,.67,.03),wave(1.12,-.33,.03));
 for(const r of [1.5,1.99,2,4,7.9,8,8.1,11.5]){
  const m=michel(r),g=geometry('schwarzschild',r,1),u=[m.ut,m.ur,0,0];near(m.flux,1);near(m.bernoulli,m.referenceB);near(dot(u,g.metric.map(row=>dot(row,u))),-1);
  if(r===8){near(m.ur,-.25);near(fluid(m.P,4/3).cs**2,1/13);}
 }
});
for(const c of presets)test('Validated and advancing educational preset '+c.id,()=>{
 assert.ok(c.finalTime>0&&c.eos>1&&c.eos<=2&&c.cfl===.8&&c.polynomialDegree===2);
 if(c.geometryId==='kerr'){assert.ok(c.domain[0][0]<1+Math.sqrt(1-c.parameters.a**2));near(Math.hypot(...initialState(c,4,1).slice(1,3)),.5);}
 const run=simulation(c,c.id==='jet'?24:12,12),first=run.snapshot();run.step();const f=run.snapshot();
 assert.ok(f.t>0&&f.stats.maxV<1&&f.stats.margin>0&&f.stats.pMin>0);assert.ok(f.P.flat().every(Number.isFinite));
 if(c.id==='wave'){near(f.stats.mass,first.stats.mass);assert.ok(f.errors.every(x=>x>0));}
 if(c.id==='jet')assert.ok(f.P.some(p=>p[2]>.001));
});
test('Independent periodic Q2 benchmark agrees with printed Table 2 and converges',()=>{
 const fine=planarWaveDG({mesh:16}),coarse=planarWaveDG({mesh:8}),expected=[2.198e-4,2.809e-4,1e-3];
 fine.error.forEach((v,k)=>{assert.ok(Math.abs(v/expected[k]-1)<5e-4);assert.ok(Math.log2(coarse.error[k]/v)>2.7);});near(fine.massChange,0);
 const damped=planarWaveDG({mesh:16,sOE:.02});assert.ok(Math.abs(damped.error[0]/.0003728-1)<2e-4);
});

test('Curved FV source agrees with independent covariant stress divergence and Killing energy',()=>{
 const P=[.8,-.34,.17,.12],gamma=5/3,x=4,y=1.1,h=3e-5;
 for(const id of ['schwarzschild','kerr']){
  const geom=(r,angle)=>geometry(id,r,angle,1,.6),g=geom(x,y),dg=geometryDerivatives(geom,x,y,[h,h]),{T}=stressEnergy(P,gamma,g);
  const dA=[0,1].map(k=>dg[0].partialA[k]+dg[1].partialA[k]),dC=dg[0].partialC+dg[1].partialC;
  const computed=geometricSource(P,g,gamma,dg,dA,dC),divCov=[0,0,0,0],divLocal=[0,0,0,0];
  for(const d of [0,1]){
   for(const sign of [-1,1]){
    const z=geom(x+(d?0:sign*h),y+(d?sign*h:0)),{T,u}=stressEnergy(P,gamma,z),w=z.alpha*z.chi;
    const mixed=z.metric.map(row=>dot(row,T[d+1]));
    const conservedFlux=[P[0]*u[d+1],mixed[1],mixed[2],-mixed[0]].map(v=>w*v);
    const localFlux=fluid(P,gamma).U.map((v,k)=>z.w*(z.A[d].reduce((s,a,b)=>s+a*flux(P,gamma,b)[k],0)-z.C[d]*v));
    for(let k=0;k<4;k++){divCov[k]+=sign*conservedFlux[k]/(2*h);divLocal[k]+=sign*localFlux[k]/(2*h);}
   }
  }
  const covSource=[0,...dg.map(grad=>.5*g.alpha*g.chi*dot(T.flat(),grad.matrix.flat())),0];
  const [mass,s1,s2,e]=covSource.map((v,i)=>v-divCov[i]);
  const predicted=[mass,...g.theta.map(row=>dot(row,[s1,s2])),(e+dot(g.beta,[s1,s2]))/g.alpha];
  vector(computed.map((v,k)=>v-divLocal[k]),predicted,2e-9);
 }
});
