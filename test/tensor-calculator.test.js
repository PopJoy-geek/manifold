import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,derivativeTrace,valueAt} from '../src/labs/tensorCalculator/derivation.js';
import {initial,models} from '../src/labs/tensorCalculator/models.js';
import {dependencies} from '../src/labs/tensorCalculator/stages.js';
const max=v=>Math.max(...v.flat(Infinity).map(Math.abs));
const near=(x,y,tol)=>assert.ok(Math.abs(x-y)<=tol,x+' differs from '+y+' by more than '+tol);
for(const id of Object.keys(models))test('Tensor pipeline, inverse, metric compatibility and first Bianchi: '+id,()=>{
 const data=calculate(initial(id));assert.ok(data.riemann.flat(3).every(Number.isFinite));
 near(data.checks.inverse,0,2e-12);near(data.checks.compatibility,0,1e-7);
 near(data.checks.bianchi,0,2e-10);near(data.checks.symmetryResidual,0,8e-5);
 for(const r of data.refs)near(r.actual,r.expected,2e-6*Math.max(1,Math.abs(r.expected)));
});
test('Flat spacetime in spherical coordinates has a connection even when curvature vanishes',()=>{
 const cart=calculate(initial('cartesian')),polar=calculate(initial('polar'));assert.equal(max(cart.gamma),0);assert.equal(max(cart.riemann),0);
 assert.ok(max(polar.gamma)>1);near(max(polar.riemann),0,2e-6);
});
test('Intrinsic spherical radius scaling and cylinder in two dimensions',()=>{
 for(const id of ['sphere','cylinder']){
  const c=initial(id);c.params.radius=1.7;const d=calculate(c);
  near(d.scalar,id==='sphere'?2/1.7**2:0,1e-8);near(max(d.einstein),0,2e-8);
 }
});
test('Both Kerr charts reduce to their corresponding Schwarzschild metrics at zero spin',()=>{
 for(const [a,b] of [['kerr','static'],['kerrKS','ks']]){
  const c=initial(a);c.params.chi=0;const x=calculate(c),y=calculate(initial(b));
  x.g.flat().forEach((v,i)=>near(v,y.g.flat()[i],1e-12));near(x.refs.at(-1).actual,48/6**6,1e-9);
 }
});
test('Riemann inspector dependencies reproduce a nonzero curvature component',()=>{
 const d=calculate(initial('sphere')),idx=[0,1,0,1];const rows=dependencies('riemann',idx,2).map(row=>row.map(({k,v})=>valueAt(d[k],v)));
 const sum=rows.slice(1).reduce((s,[a,b,c,e])=>s+a*b-c*e,rows[0][0]-rows[0][1]);
 near(sum,valueAt(d.riemann,idx),1e-13);assert.ok(sum>.1);
 const config=initial('sphere');config.h=.01;
 const trace=derivativeTrace(config,'dGamma',[0,0,1,1]),expected=-Math.cos(2*config.q[0]);
 assert.ok(Math.abs(trace.rows[1].d-expected)<.27*Math.abs(trace.rows[0].d-expected));
 near(trace.richardson,expected,1e-8);
});
test('A non-diagonal custom 3-metric and input rejection',()=>{
 const c={...initial('custom'),axes:['x','y','z'],q:[1,2,3],expressions:[['1','.2','0'],['.2','1','0'],['0','0','1']]};
 const d=calculate(c);near(d.inverse[0][1],-.2/.96,1e-12);assert.equal(d.stress,null);
 for(const expr of ['Math.random()','unknown','0/0','sqrt(-1)']){const v=initial('custom');v.expressions[0][0]=expr;assert.throws(()=>calculate(v));}
 for(const a of [[['1','1'],['0','1']],[['0','0'],['0','0']]])assert.throws(()=>calculate({...initial('custom'),expressions:a}));
 assert.throws(()=>calculate({...initial('polar'),q:[0,0,1,0]}));
});
