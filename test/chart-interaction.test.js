import test from 'node:test';
import assert from 'node:assert/strict';
import { bindChartView, splitStereographicPath } from '../src/ui/chartView.js';
import { createStore } from '../src/app/store.js';
import { createModelSelector } from '../src/app/model.js';
import { createCoordinateSelector } from '../src/app/coordinateModel.js';
import { createGestureController } from '../src/hand/gestureController.js';

const near = (a, b) => assert.ok(Math.abs(a-b) < 1e-9, `${a} != ${b}`);
// Synthetic browser boundary only: all coordinates, Jacobians, controller,
// central state and RK4 calculations are production implementations.
function harness(t) {
  const frames = new Map(); let nextFrame = 0;
  const restores=[];
  const install=(name,value)=>{
    const hadOwn=Object.hasOwn(globalThis,name), previous=globalThis[name];
    globalThis[name]=value;
    restores.push(()=>{if(hadOwn)globalThis[name]=previous;else delete globalThis[name];});
  };
  install('requestAnimationFrame', cb => { frames.set(++nextFrame, cb); return nextFrame; });
  install('cancelAnimationFrame', id => frames.delete(id));
  install('devicePixelRatio', 1);
  install('ResizeObserver', class {
    constructor(callback) { this.callback=callback; }
    observe() { this.callback(); }
    disconnect() {}
  });
  class Canvas extends EventTarget {
    captures = new Set();
    getBoundingClientRect() { return { left:0, top:0, width:800, height:600 }; }
    getContext() { return new Proxy({}, { get: () => () => {} }); }
    setPointerCapture(id) { this.captures.add(id); }
    hasPointerCapture(id) { return this.captures.has(id); }
    releasePointerCapture(id) { this.captures.delete(id); }
  }
  const canvas = new Canvas(), fit = new EventTarget(), note = { textContent:'' };
  const panel = { hidden:false, querySelector: s => s==='canvas' ? canvas : note };
  const root = { querySelector: s => s==='[data-chart-panel]' ? panel : fit };
  const store=createStore(), model=createModelSelector(), coordinates=createCoordinateSelector(model);
  store.dispatch({type:'coordinates/view',view:'chart'});
  store.dispatch({type:'hand/status',status:'tracking',message:'Synthetic commands; no camera'});
  const dispose=bindChartView(root,store,coordinates,model);
  t.after(()=>{dispose();restores.reverse().forEach(restore=>restore());});
  const controller=createGestureController(store);
  const hand=(phase,x=.625,y=.4,kind)=>store.dispatch({type:'hand/frame',pointers:[],action:{phase,x,y,kind},gesture:'Synthetic',detectedHands:1});
  const pointer=(type,x,y)=>canvas.dispatchEvent(Object.assign(new Event(type),{pointerId:1,button:0,clientX:x,clientY:y}));
  const flush=()=>{const callbacks=[...frames.values()];frames.clear();callbacks.forEach(cb=>cb());};
  return {store,model,coordinates,controller,hand,pointer,flush,frames,canvas};
}

for (const chart of ['spherical','stereographic']) {
  test(`2D pinch/drag edits the shared physical point and vector in ${chart} mode`, t => {
    const h=harness(t); h.store.dispatch({type:'coordinates/chart',chart});
    h.hand('begin');
    let c=h.coordinates(h.store.getState()); near(c.uv[0],1.2); near(c.uv[1],.72);
    h.hand('move',.65,.45); h.hand('end');
    c=h.coordinates(h.store.getState()); near(c.uv[0],1.44); near(c.uv[1],.36);
    h.store.dispatch({type:'interaction/mode',mode:'vector'});
    const p=h.store.getState().point;
    h.hand('begin',.6625,.44); h.hand('end');
    c=h.coordinates(h.store.getState()); near(c.vector[0],.2); near(c.vector[1],.12);
    assert.equal(h.store.getState().point,p);
    assert.ok(Object.values(c.checks).every(check=>check.pass));
    const before=h.model(h.store.getState());
    h.store.dispatch({type:'coordinates/chart',chart:chart==='spherical'?'stereographic':'spherical'});
    h.hand('move',.7,.3); assert.equal(h.model(h.store.getState()),before);
    h.store.dispatch({type:'coordinates/view',view:'split'});
    h.hand('begin',.7,.3); assert.equal(h.model(h.store.getState()),before,'2D receiver must yield to 3D in split view');
  });
  test(`two-hand camera zoom and palm panning preserve chart semantics in ${chart} mode`, t => {
    const h=harness(t); h.store.dispatch({type:'coordinates/chart',chart}); h.hand('begin'); h.hand('end');
    const initial=h.model(h.store.getState()), point=h.store.getState().point, geometry=h.store.getState().geometry;
    const pair=distance=>[{id:1,x:.5-distance/2,y:.5,pinching:true},{id:2,x:.5+distance/2,y:.5,pinching:true}];
    h.controller.update(pair(.3)); h.controller.update(pair(.6));
    assert.equal(h.store.getState().geometry,geometry); assert.equal(h.store.getState().point,point);
    assert.equal(h.store.getState().hand.action.kind,'zoom');
    assert.equal(h.model(h.store.getState()),initial);
    h.controller.update([{id:1,x:.3,y:.3,pinching:true}]); assert.equal(h.model(h.store.getState()),initial);
    h.controller.update([]); // Both pinches must release before another grab.
    const palm=x=>[{id:1,x,y:.4,pinching:false,openPalm:true,palm:{x,y:.4}}];
    h.controller.update(palm(.4)); h.controller.update(palm(.5)); h.controller.update([]);
    assert.equal(h.model(h.store.getState()),initial,'panning changes only the chart viewport');
    assert.ok(Object.values(h.coordinates(h.store.getState()).checks).every(check=>check.pass));
  });
}

test('2D mouse priority, frame coalescing, release and invalid-pole feedback', t => {
  const h=harness(t);h.hand('begin');
  h.store.dispatch({type:'interaction/mode',mode:'point'});
  h.pointer('pointerdown',500,240);
  const before=h.store.getState().point;
  h.hand('move',.8,.2);assert.equal(h.store.getState().point,before);
  h.pointer('pointermove',510,250);h.pointer('pointermove',520,260);
  assert.equal(h.store.getState().point,before,'pointer moves are coalesced until the animation frame');
  h.flush();const moved=h.store.getState().point;assert.notEqual(moved,before);
  h.pointer('pointercancel',520,260);h.hand('move',.8,.2);assert.equal(h.store.getState().point,moved);
  h.hand('begin',.7,.3);assert.notEqual(h.store.getState().point,moved);
  const valid=h.model(h.store.getState());h.hand('move',.5,.5);
  assert.equal(h.model(h.store.getState()),valid);assert.match(h.store.getState().interaction.message,/pole/);
  h.store.dispatch({type:'geometry/radius',radius:1.5});
  const scaled=h.model(h.store.getState());h.hand('move',.8,.2);assert.equal(h.model(h.store.getState()),scaled);
  h.store.dispatch({type:'lab/reset'});assert.equal(h.model(h.store.getState()),null);
});

test('2D Transport mode edits the shared initial parallel direction without changing P or the path tangent', t => {
  const h=harness(t);h.hand('begin');h.hand('end');
  h.store.dispatch({type:'interaction/mode',mode:'transport'});
  const point=h.store.getState().point,vector=h.store.getState().vector,path=h.model(h.store.getState());
  h.hand('begin',.66,.46);h.hand('move',.68,.44);h.hand('end');
  assert.equal(h.store.getState().point,point);
  assert.equal(h.store.getState().vector,vector);
  assert.notEqual(h.store.getState().parallel.angle,Math.PI/2);
  const changed=h.model(h.store.getState());
  assert.equal(changed.trajectory,path.trajectory);
  assert.deepEqual(changed.trajectory.samples.at(-1).position,path.trajectory.samples.at(-1).position);
});

test('2D pointer Draw Path stores actual sphere positions and does not duplicate the starting sample', t => {
  const h=harness(t);
  h.store.dispatch({type:'interaction/mode',mode:'draw'});
  h.pointer('pointerdown',500,240);
  h.pointer('pointermove',520,250);
  h.flush();
  h.pointer('pointerup',535,260);
  const state=h.store.getState();
  assert.ok(state.drawnPath.points.length>=2);
  assert.equal(state.drawnPath.status,'captured');
  state.drawnPath.points.forEach(position=>{
    assert.ok(Math.abs(Math.hypot(...position)-state.geometry.radius)<1e-9);
  });
  h.store.dispatch({type:'path/close'});
  assert.equal(h.store.getState().parallel.path,'drawn');
  assert.equal(h.store.getState().drawnPath.closed,true);
  assert.ok(h.model(h.store.getState()).parallelTransport.closed);
});

test('2D stereographic renderer splits paths at the north-pole chart singularity', () => {
  const theta=0.1;
  const positions=[
    [Math.sin(theta),0,Math.cos(theta)],
    [0,0,1],
    [-Math.sin(theta),0,Math.cos(theta)],
  ];
  const runs=splitStereographicPath(positions,1);
  assert.equal(runs.length,2);
  assert.equal(runs[0].length,1);
  assert.equal(runs[1].length,1);
  assert.ok(runs[0][0][0]>0);
  assert.ok(runs[1][0][0]<0);
});

test('switching manifolds releases a chart pointer and cancels its pending edit', t => {
  const h = harness(t);
  h.store.dispatch({ type: 'interaction/mode', mode: 'point' });
  h.pointer('pointerdown', 500, 240);
  h.pointer('pointermove', 510, 250);
  assert.ok(h.canvas.hasPointerCapture(1));
  h.store.dispatch({ type: 'manifold/select', id: 'cylinder' });
  assert.equal(h.canvas.hasPointerCapture(1), false);
  h.flush();
  assert.equal(h.store.getState().point, null);
});

for (const mode of ['point', 'vector', 'transport']) {
  test(`2D zoom in ${mode} mode resizes the chart without editing the model`, t => {
    const h = harness(t);
    h.hand('begin'); h.hand('end');
    h.store.dispatch({ type: 'interaction/mode', mode });
    const initial = h.model(h.store.getState());
    const commands = [];
    const off = h.store.subscribe((_, command) => commands.push(command.type));
    const pair = distance => [1, -1].map((sign, id) => ({ id, x: 0.5 + sign * distance / 2, y: 0.5 }));
    h.controller.update(pair(0.3));
    h.controller.update(pair(0.6));
    h.controller.update([]);
    off();
    assert.deepEqual(commands, ['hand/frame', 'hand/frame', 'hand/frame']);
    assert.equal(h.model(h.store.getState()), initial);
    assert.equal(h.store.getState().hand.status, 'tracking');

    // The same screen position now picks a point nearer the chart center.
    const before = h.coordinates(h.store.getState()).uv;
    h.store.dispatch({ type: 'interaction/mode', mode: 'point' });
    h.hand('begin'); h.hand('end');
    const after = h.coordinates(h.store.getState()).uv;
    assert.ok(Math.hypot(...after) < Math.hypot(...before));
  });
}

test('resetting a generic view cannot invalidate the next sphere chart zoom', t => {
  const h = harness(t);
  h.store.dispatch({ type: 'manifold/select', id: 'plane' });
  h.store.dispatch({ type: 'view/reset' });
  h.store.dispatch({ type: 'manifold/select', id: 'sphere' });
  h.store.dispatch({ type: 'coordinates/view', view: 'chart' });
  const pair = x => [{ id: 1, x: 0.1, y: 0.5 }, { id: 2, x, y: 0.5 }];
  h.controller.update(pair(0.5)); h.controller.update(pair(0.7)); h.controller.update([]);
  h.hand('begin'); h.hand('end');
  assert.ok(h.store.getState().point);
  assert.ok(h.coordinates(h.store.getState()).uv.every(Number.isFinite));
});
