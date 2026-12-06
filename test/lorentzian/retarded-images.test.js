import test from 'node:test';
import assert from 'node:assert/strict';
import {transferTable} from '../../src/labs/appearance/optics.js';
import {sourceAtlas,centerArrival,receivePixel,apparentCenter} from '../../src/labs/appearance/emitters.js';
import {motionSession,runMotion,orbitalDefaults,motionObjects,circularParticleLaunch} from '../../src/labs/appearance/motion.js';
const table=transferTable(42,true), cam={distance:42,azimuth:.24,inclination:1.37,field:.69,width:1110,height:765};
function scene(kind,spec={}){const st=motionSession();runMotion(st,{...orbitalDefaults(kind),...spec});return sourceAtlas(motionObjects(st));}
test('static clock has separately delayed winding images and analytic frequency ratio',()=>{
  const atlas=scene('clocks'),s=atlas.sources[0],row=s.track[32];let last=0;
  for(const branch of [0,1,2]){
    const c=centerArrival(table,cam,s,row,branch), hit=receivePixel(atlas,table,cam,c.arrival,c.x,c.y);
    assert.ok(c.delay>last);last=c.delay;
    assert.equal(hit.id,s.object.id);assert.ok(Math.abs(hit.emit-row[0])<1e-5);
    assert.ok(Math.abs(hit.g-Math.sqrt((1-2/6)/(1-2/42)))<1e-5);
    assert.ok(Math.abs(hit.tau-row[3])<1e-5);
    assert.equal(receivePixel(atlas,table,cam,-200,c.x,c.y),null);
  }
});
test('radial fall and circular emitters move across the received image and satisfy the arrival-rate frequency shift',()=>{
  for(const config of [{uphi:0},circularParticleLaunch(1)]){
    const atlas=scene('particle',config),s=atlas.sources[0],i=Math.floor(s.track.length*.35);
    const center=j=>centerArrival(table,cam,s,s.track[j],0);
    const a=center(i-2),b=center(i+2),c=center(i);
    const hit=receivePixel(atlas,table,cam,c.arrival,c.x,c.y);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>.001);
    const inverseArrivalRate=(s.track[i+2][3]-s.track[i-2][3])/((b.arrival-a.arrival)*Math.sqrt(1-2/cam.distance));
    assert.ok(Math.abs(hit.g-inverseArrivalRate)<.015,`${hit.g} vs ${inverseArrivalRate}`);
    const image=apparentCenter(s,table,cam,c.arrival,0);assert.ok(Math.abs(image.x-c.x)<.02);
  }
});
test('horizon-crossing tracks emit only in the exterior and null test lines have no emissivity',()=>{
  const atlas=scene('horizon'),s=atlas.sources[0];
  assert.ok(s.track.every(row=>row[1]>2));
  const early=s.track[8],late=s.track.find(row=>row[1]<2.3);
  const obs=row=>{const c=centerArrival(table,cam,s,row);return receivePixel(atlas,table,cam,c.arrival,c.x,c.y);};
  assert.ok(obs(late).g<obs(early).g);assert.ok(obs(late).delay>obs(early).delay);
  assert.equal(scene('light').sources.length,0);assert.equal(scene('photon').sources.length,0);
});
test('weak-field travel time and launch angle tend to the flat-space retarded solution',()=>{
  const R=20000,r=4000,table=transferTable(R,true),camera={...cam,distance:R},s={theta:Math.PI/2};
  const row=[12,r,1.1],hit=centerArrival(table,camera,s,row);
  const cosine=Math.sin(cam.inclination)*Math.cos(row[2]-cam.azimuth);
  const distance=Math.sqrt(R*R+r*r-2*R*r*cosine);
  assert.ok(Math.abs(hit.arrival-(12+distance))/distance<.001);
  assert.ok(Math.abs(hit.b/r-Math.sqrt(1-cosine*cosine)*R/distance)<.003);
});

test('an aligned exterior clock is visible on the radial ray at its exact tortoise delay',()=>{
  const atlas=scene('clocks',{theta:cam.inclination,phi:cam.azimuth}),s=atlas.sources[0],row=s.track[45];
  const delay=cam.distance-row[1]+2*Math.log((cam.distance-2)/(row[1]-2));
  const arrival=centerArrival(table,cam,s,row);
  assert.ok(Math.abs(arrival.delay-delay)<1e-9);
  const hit=receivePixel(atlas,table,cam,row[0]+delay,cam.width/2,cam.height/2);
  assert.equal(hit.id,s.object.id);assert.ok(Math.abs(hit.emit-row[0])<1e-6);
  assert.ok(Math.abs(hit.g-Math.sqrt((1-2/row[1])/(1-2/cam.distance)))<1e-8);
});
