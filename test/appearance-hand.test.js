import test from 'node:test';
import assert from 'node:assert/strict';
import { appearanceGestures } from '../src/labs/appearance/handInput.js';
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
