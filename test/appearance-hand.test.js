import test from 'node:test';
import assert from 'node:assert/strict';
import { appearanceGestures } from '../src/labs/appearance/handInput.js';
import { createGestureRecognizer } from '../src/hand/gestureRecognizer.js';
import { createViewZoom } from '../src/scene/cameraGestures.js';

const point=(id,x,mode='point')=>({id,x,y:.5,palm:{x,y:.5},pinching:mode==='pinch',openPalm:mode==='palm'});
function harness(){
  let field=32, fieldUpdates=0;
  const selected=[], scrubbed=[], moved=[], orbited=[], cursor=[];
  const zoom=createViewZoom(()=>field,next=>{field=next;fieldUpdates++;return field;});
  const hand=appearanceGestures({zoom,orbit:(...args)=>orbited.push(args),
    cursor:(...args)=>cursor.push(args),target:p=>({kind:p.x<.4?'object':p.x<.6?'launch':'timeline',
      id:'clock-A',x:p.x,y:p.y,fraction:p.x}),select:id=>selected.push(id),scrub:x=>scrubbed.push(x),
    moveLaunch:(...args)=>moved.push(args)});
  return { hand,selected,scrubbed,moved,orbited,cursor,field:()=>field,fieldUpdates:()=>fieldUpdates };
}

test('index hover, pinching once until release, timeline and launch drag keep their original target',()=>{
  const h=harness(),handle=h.hand.update;
  handle([point(1,.2)]);
  assert.equal(h.cursor.at(-1)[1].id,'clock-A');
  assert.deepEqual(h.selected,[]);
  handle([point(1,.2,'pinch')]);handle([point(1,.25,'pinch')]);
  assert.deepEqual(h.selected,['clock-A']);
  handle([point(1,.8)]);handle([point(1,.8,'pinch')]);handle([point(1,.33,'pinch')]);
  assert.deepEqual(h.scrubbed,[.8,.33]);assert.deepEqual(h.selected,['clock-A']);
  handle([point(1,.55)]);handle([point(1,.55,'pinch')]);handle([point(1,.25,'pinch')]);
  assert.deepEqual(h.moved,[[.55,.5],[.25,.5]]);
  handle([]);assert.equal(h.cursor.at(-1)[0],null);
});

test('two palms zoom first, reacquire a fresh baseline, and yield to pinch before one-palm orbit',()=>{
  const h=harness(),handle=h.hand.update;
  handle([point(1,.3,'palm'),point(2,.7,'palm')]);
  handle([point(1,.2,'palm'),point(2,.8,'palm')]);
  assert.ok(h.field()<32);assert.deepEqual(h.orbited,[]);
  const updates=h.fieldUpdates();
  handle([]);handle([point(1,.43,'palm'),point(2,.57,'palm')]);
  assert.equal(h.fieldUpdates(),updates);
  handle([point(1,.4,'palm'),point(2,.3,'pinch')]);
  assert.deepEqual(h.selected,['clock-A']);assert.deepEqual(h.orbited,[]);
  handle([point(1,.42,'palm')]);handle([point(1,.44,'palm')]);
  assert.equal(h.orbited.length,1);
  handle([]);handle([point(3,.9,'palm')]);assert.equal(h.orbited.length,1);
});

test('closing a curled index retains the aimed object through confirmation and rearms only after release',()=>{
  const recognizer=createGestureRecognizer({reportPinchIntent:true});
  const selections=[],phases=[];
  const dispatcher=appearanceGestures({
    zoom:{reset(){}},target:p=>({x:1000*p.x,y:p.y,kind:p.x>=.497?'object':'empty',id:'clock',ray:{g:.9}}),
    cursor:(_p,_hit,phase)=>phases.push(phase),select:(id,ray)=>selections.push([id,ray.g])
  });
  function frame(t,closed){
    const hand=Array.from({length:21},()=>({x:.5,y:.55}));
    hand[0]={x:.5,y:.8};hand[5]={x:.4,y:.65};hand[17]={x:.6,y:.65};
    hand[6]={x:.5,y:.49};hand[8]={x:closed?.52:.5,y:closed?.49:.40};
    hand[4]={x:hand[8].x+(closed?.01:.12),y:hand[8].y};
    dispatcher.update(recognizer.recognize({landmarks:[hand]},t));
  }
  frame(0,true);frame(100,true);assert.equal(phases.at(-1),'unarmed');
  frame(150,false);frame(200,false);frame(250,false);frame(300,true);assert.equal(phases.at(-1),'closing');
  frame(350,true);frame(400,true);frame(450,true);
  assert.deepEqual(selections,[['clock',.9]]);assert.equal(phases.at(-1),'object');
  dispatcher.update(recognizer.recognize({landmarks:[]},500));
  frame(550,true);frame(650,true);assert.equal(selections.length,1);
});

test('a fist takes camera ownership, ends a drag and forces a fresh zoom baseline',()=>{
  const recognizer=createGestureRecognizer({reportPinchIntent:true});
  const hand=Array.from({length:21},()=>({x:.5,y:.5}));
  hand[0]={x:.5,y:.8};hand[5]={x:.41,y:.62};hand[17]={x:.62,y:.62};
  for(const i of [8,12,16,20]){hand[i]={x:.5,y:.70};hand[i-2]={x:.5,y:.54};}
  const fist=recognizer.recognize({landmarks:[hand]},0);
  assert.equal(fist[0].phase,'fist');
  const states=[],zoomCalls=[];
  let stops=0;
  const driver=appearanceGestures({zoom:{handle:e=>zoomCalls.push(e),reset(){}},cursor(){},onState:s=>states.push(s),freezeCamera:()=>stops++});
  driver.update([point(1,.2,'palm'),point(2,.7,'palm')]);
  driver.update(fist);driver.update([]);
  driver.update([point(3,.35,'palm'),point(4,.60,'palm')]);
  assert.deepEqual(states,['CameraZoom','CameraPaused','TrackingLost','CameraZoom']);
  assert.deepEqual(zoomCalls.map(e=>e.phase),['begin','begin']);assert.equal(stops,1);
});
