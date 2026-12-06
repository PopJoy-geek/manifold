import test from 'node:test';
import assert from 'node:assert/strict';
import { motionSession, experiments, orbitalDefaults, circularParticleLaunch, runMotion, motionObjects, motionSample,
  reading, seekMotion, tickMotion, removeMotion, emitMotion } from '../../src/labs/appearance/motion.js';
import { scenePosition, projector } from '../../src/labs/appearance/projection.js';

const close = (a,b,tol=1e-7) => assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const run = (experiment, spec={}) => {
  const state=motionSession();
  runMotion(state,{...orbitalDefaults(experiment),...spec});
  return state;
};
const first = state => motionObjects(state)[0];
const eventAt = (state,time) => motionSample(first(state),time,state.timeAxis);

test('appearance discovers every Stage 4 and Stage 5 experiment and consumes accepted solver output',()=>{
  assert.deepEqual(experiments.map(x=>x.id),['clocks','light','particle','horizon','radial-ef','photon','bending']);
  for(const {id} of experiments){
    const state=run(id);
    assert.ok(motionObjects(state).length>=(id==='clocks'?2:1));
    const sample=eventAt(state,(state.start+state.end)/2);
    assert.ok(sample);
    assert.ok(sample.event.q.every(Number.isFinite));
  }
});

test('3D coordinates keep areal radius, physical mass normalization and camera picking round-trip',()=>{
  const p=scenePosition([0,16,Math.PI/2,.62],2);
  close(Math.hypot(...p),8);close(p[1],0);
  const camera=projector({distance:42,inclination:1.2,azimuth:.3,field:.76,width:1150,height:730});
  const projected=camera.point(p);
  const draft=camera.equator(...projected.slice(0,2),2);
  close(draft.r,16);close(draft.phi,.62);
});

test('exterior clocks and a light ray sample one shared t, while clock readings accumulate distinct proper times',()=>{
  const state=run('clocks');
  runMotion(state,{...orbitalDefaults('light'),direction:1},{add:true});
  state.playing=true;tickMotion(state,.5);
  assert.ok(state.time>0);
  seekMotion(state,1.15);assert.equal(state.timeAxis,'t');
  const [a,b,ray]=motionObjects(state).map(o=>motionSample(o,state.time,state.timeAxis));
  [a,b,ray].forEach(sample=>close(sample.event.q[0],1.15));
  close(a.properTime,1.15*Math.sqrt(1-2/6));
  close(b.properTime,1.15*Math.sqrt(1-2/10));
  assert.ok(ray.event.q[1]>6);
  assert.equal(reading(motionObjects(state)[2],ray).elapsed,null);
});

test('radial, orbiting, horizon-crossing and bending trajectories retain accepted motion and domains',()=>{
  const radial=run('particle',{uphi:0}), orbit=run('particle',{uphi:.055});
  close(eventAt(radial,radial.end).event.q[3],Math.PI/2);
  assert.ok(eventAt(orbit,orbit.end).event.q[3]>Math.PI/2);
  assert.ok(first(orbit).line.momentumDrift<1e-6);
  const through=run('horizon');
  assert.equal(through.timeAxis,'T');
  const last=eventAt(through,through.end);
  assert.equal(last.event.chartId,'ingoing-ef');
  assert.ok(last.event.q[1]<2);
  const data=reading(first(through),last);
  assert.equal(data.outside,null);assert.equal(data.localSpeed,null);
  assert.ok(data.elapsed>0 && data.constants.E>.999);
  const impact=run('bending',{impact:4});
  assert.ok(eventAt(impact,impact.end).event.q[1]<2);
  const deflected=run('bending',{impact:6});
  assert.equal(first(deflected).line.outcome,'outbound');
  const photon=run('photon');close(eventAt(photon,photon.end).event.q[1],3);
});

test('invalid recalculation preserves accepted trajectories and emission adds two EF rays from the selected event',()=>{
  const state=run('horizon'), original=state.groups[0];
  assert.throws(()=>runMotion(state,{...orbitalDefaults('radial-ef'),r:.1},{add:true}));
  assert.equal(state.groups[0],original);
  assert.throws(()=>runMotion(state,orbitalDefaults('clocks',2),{add:true}),/mass-conflict/);
  const object=first(state);
  const sample=eventAt(state,state.start+.15);
  emitMotion(state,object,sample);
  const rays=state.groups[1];
  assert.equal(rays.objects.length,2);
  for(const ray of rays.objects) assert.deepEqual(motionSample(ray,state.time,'T').event.q,sample.event.q);
  removeMotion(state,rays.id);
  assert.equal(state.groups[0],original);
  runMotion(state,orbitalDefaults('horizon',2));
  assert.equal(state.mass,2);
});

test('timelike circular preset follows a full orbit at 8M with the existing integrator',()=>{
  const state=run('particle',circularParticleLaunch(1));
  const line=first(state).line;
  assert.equal(line.integrationStatus,'completed');
  for(const {event} of line.segments[0].samples) close(event.q[1],8,1e-6);
  close(eventAt(state,state.end).event.q[3],Math.PI/2+2*Math.PI,1e-6);
});
