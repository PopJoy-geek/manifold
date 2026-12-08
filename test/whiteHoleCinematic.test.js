import test from 'node:test';
import assert from 'node:assert/strict';
import {radialImage,projectionCache,viewPanes} from '../src/labs/whitehole/cinematicModel.js';
import {kruskalRuntime} from '../src/math/lorentzian/spacetimes/kruskal.js';
import {comparison} from '../src/math/lorentzian/spacetimes/kruskalExperiments.js';
import {resolveRoute} from '../src/shell/router.js';

test('The established white hole route exposes all mathematical and cinematic combinations',()=>{
  assert.equal(resolveRoute('#/spacetime/white-hole').lab,'whitehole');
  assert.deepEqual(Object.values(viewPanes),[['penrose'],['kruskal'],['penrose','kruskal'],['cinematic'],['penrose','cinematic'],['kruskal','cinematic']]);
});
test('The horizon and independent areal radii project at their true normalized radius',()=>{
  for(const m of [.5,2])for(const x of [.2,1,1.4,2]){
    const s=(x-1)*Math.exp(x);
    const q=[s<0?-Math.sqrt(-s):0,s>0?Math.sqrt(s):0,.9,.2];
    const sample=radialImage(q,m);
    assert.ok(Math.abs(sample.r-2*m*x)<1e-12);
    assert.ok(Math.abs(Math.hypot(...sample.position)-x)<1e-12);
  }
});
test('Accepted comparison samples retain the direction of radial motion through both horizons',()=>{
  const cache=projectionCache();
  for(const [key,run] of Object.entries(comparison(kruskalRuntime(1)))){
    const sign=key==='white'?1:-1;
    const regions=new Set();
    for(const v of run.value.samples){
      const sample={q:v.event.q,u:v.u},image=cache(sample,1);regions.add(image.region);
      assert.ok(sign*image.speed>0);assert.equal(image,cache(sample,1));
      assert.ok(Math.abs(image.speed*2-sign*Math.sqrt(2/image.r))<2e-7);
    }
    assert.deepEqual([...regions],sign===1?['IV','I']:['I','II']);
  }
  const s={q:[0,.8],u:[1,0]};
  assert.equal(cache(s,2).r,2*cache(s,1).r);
});
