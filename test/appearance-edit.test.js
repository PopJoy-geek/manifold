import test from 'node:test';
import assert from 'node:assert/strict';
import {velocityEndpoint,velocityFromEndpoint} from '../src/labs/appearance/projection.js';
import {motionSession,runMotion,orbitalDefaults} from '../src/labs/appearance/motion.js';

test('equatorial velocity handle round-trips inward, tangential and zero rates for different masses',()=>{
  for(const m of [.7,3])for(const phi of [-2.1,1.42])for(const [ur,uphi] of [[-.35,.07],[0,-.3],[0,0]]){
    const spec={r:7*m,phi,m,ur,uphi};
    const [x,,z]=velocityEndpoint(spec);
    const value=velocityFromEndpoint(spec,{r:m*Math.hypot(x,z),phi:Math.atan2(z,x)});
    assert.ok(Math.abs(value.ur-ur)<1e-12 && Math.abs(value.uphi-uphi)<1e-12);
  }
});
test('confirmed edits recompute a normalized worldline, invalid edits retain it and original launch is recoverable',()=>{
  const state=motionSession(),first=runMotion(state,orbitalDefaults('particle')),id=first.id;
  const other=runMotion(state,orbitalDefaults('light'),{add:true});
  const update=spec=>runMotion(state,spec,{replace:id});
  const changed=update({...first.spec,r:9,ur:-.25,uphi:.06});
  const firstSample=changed.lines[0].segments[0].samples[0];
  assert.equal(firstSample.causal.kind,'timelike');assert.ok(Math.abs(firstSample.causal.normSquared+1)<1e-8);
  assert.equal(firstSample.causal.orientation,'future');
  assert.notEqual(changed.lines[0].first.L,first.lines[0].first.L);
  assert.notEqual(changed.lines[0].segments[0].samples.at(-1).event.q[1],first.lines[0].segments[0].samples.at(-1).event.q[1]);
  const revision=state.revision;
  assert.throws(()=>update({...changed.spec,r:1}));
  assert.equal(state.revision,revision);assert.equal(state.groups[0],changed);
  assert.deepEqual(update(changed.baseline).lines[0].first,first.lines[0].first);
  assert.equal(state.groups[1],other);
});
