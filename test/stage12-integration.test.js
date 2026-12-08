import test from 'node:test';
import assert from 'node:assert/strict';
import {inertialPair,rodEvents,twinJourney} from '../src/labs/spacetime/measurements.js';
import {minkowskiRuntime} from '../src/math/lorentzian/spacetimes/minkowski.js';
import {causalPair} from '../src/math/lorentzian/spacetimes/kruskalExperiments.js';
import {createLabHost} from '../src/shell/labHost.js';
import {handInput} from '../src/labs/sculptor/hand.js';
import {shapeFields} from '../src/labs/sculptor/model.js';
import {isco,boundaries} from '../src/math/lorentzian/spacetimes/kerr.js';
import {flrwRuntime,tensors} from '../src/math/lorentzian/spacetimes/flrw.js';
import {evolution,presets} from '../src/math/lorentzian/spacetimes/friedmann.js';
const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b);

for(const beta of [-.65,0,.8])test('Inertial rulers and event identity at beta '+beta,()=>{
  const A=[2,-3,4,.7],L=3.25,r=rodEvents(A,L,beta);
  close(r.movingPair.delta[0],0);close(r.movingPair.delta[1],L*Math.sqrt(1-beta*beta));
  close(r.labPair.delta[0],-beta*L/Math.sqrt(1-beta*beta));close(r.labPair.s2,L*L);
  close(inertialPair([1,3,2,-1],[3,3,5,3]).s2,21);
  assert.equal(inertialPair(A,[1,-3,4,.7]).order,-1);
  assert.equal(inertialPair(A,[3,-3,5,.7]).kind,'null');
});
for(const speed of [.6,-.72,0])test('Piecewise reunion integrates both signed legs at speed '+speed,()=>{
  const T=7,back=.41,initial=[-3,4,-2,1],rt=minkowskiRuntime().value;
  const trip=twinJourney(rt,{initial,speed,duration:T},back),t1=T*back/(Math.abs(speed)+back);
  close(trip.tau1,t1*Math.sqrt(1-speed**2));close(trip.tau2,(T-t1)*Math.sqrt(1-back**2));
  const end=trip.points.at(-1);close(end[0],initial[0]+T);for(let i=1;i<4;i++)close(end[i],initial[i]);
  if(speed)assert.ok(trip.tau1+trip.tau2<T);
});
test('Kruskal early-return paths reject undefined mass',()=>{
  for(const mass of [-1,0,Infinity,NaN])for(const b of [[0,0],[.1,.1]])assert.throws(()=>causalPair([0,0],b,mass),RangeError);
  assert.equal(causalPair([0,0],[.1,.1],2).interval,0);
});
test('Kerr horizon polynomial in mass units and the Schwarzschild limit',()=>{
  for(const m of [.7,3.4])for(const chi of [-.93,0,.76]){
    const {plus,minus,ergo}=boundaries(m,chi,Math.PI/2);
    for(const r of [plus,minus])close(r*r-2*m*r+(m*chi)**2,0);
    close(ergo,2*m);if(!chi)close(isco(m,chi),6*m);
  }
});
test('Curved Milne spatial slices in flat four-dimensional spacetime',()=>{
  const p={h0:65,...presets.milne},bg=evolution(p),rt=flrwRuntime(p);
  for(const a of [.87,1.12]){const snapshot=bg.at(a);assert.ok(snapshot.spatialR<0);
    const field=tensors(rt,[snapshot.t,.73,.95,.8]);for(const r of field.riemann.flat(Infinity))close(r,0,2e-5);}
});
test('Reflecting a graph preserves intrinsic curvature and reverses signed mean curvature',()=>{
  const j=[0,.25,-.5,2,-.75,1.1],up=shapeFields(j),down=shapeFields(j.map(x=>-x));
  close(up.K,down.K);close(up.H,-down.H);close(up.K,(2.2-.75**2)/(1+.25**2+.5**2)**2);
});
test('Missing a surface on grab requires release before another acquisition',()=>{
  let attempts=0,moves=0,hit=false;
  const h=handInput({begin:()=>{attempts++;return hit;},busy:()=>false,screenDepth:()=>true,move:()=>moves++,cursor(){},orbit(){},end(){}});
  function sample(t,ratio){const x=.5,y=.45,span=.16,l=Array.from({length:21},()=>({x,y:y+.12}));
    l[0]={x,y:y+.22};l[5]={x:x-span/2,y:y+.14};l[17]={x:x+span/2,y:y+.14};l[8]={x,y};l[6]={x,y:y+.1};l[4]={x:x+ratio*span,y};
    h.update({landmarks:[l]},t,1);}
  sample(0,.9);sample(150,.9);for(const t of [200,250,310])sample(t,.1);
  assert.equal(attempts,1);hit=true;for(const t of [360,410,460])sample(t,.1);
  assert.equal(attempts,1);assert.equal(moves,0);
  sample(510,.9);for(const t of [560,610,665,715])sample(t,.1);assert.equal(attempts,2);assert.ok(moves>0);
});
test('Graphics recovery remounts the current model with its existing session',async()=>{
  const sessions=[],guards=[];let disposed=0;
  const host=createLabHost({root:{replaceChildren(){}},context:{},showError:assert.fail,load:async()=>({createSession:()=>({value:1}),
    mount(_,{session,current}){sessions.push(session);guards.push(current);return {dispose(){disposed++;}};}})});
  await host.visit({lab:'geometry',model:'cylinder'});sessions[0].value=42;await host.retry();
  assert.equal(disposed,1);assert.equal(guards[0](),false);assert.equal(sessions[1],sessions[0]);host.dispose();
});

test('Stationary synthetic pointer suppresses alternating jitter without a grab',async()=>{
  const {createGestureRecognizer}=await import('../src/hand/gestureRecognizer.js');
  const recognizer=createGestureRecognizer();let sum=0,grabs=0;
  for(let i=0;i<64;i++){
    const x=.5+(i%2?.002:-.002),h=Array.from({length:21},()=>({x:.5,y:.6}));
    h[0]={x:.5,y:.75};h[5]={x:.41,y:.61};h[17]={x:.59,y:.61};h[8]={x,y:.42};h[6]={x:.5,y:.58};h[4]={x:.65,y:.43};
    const [p]=recognizer.recognize({landmarks:[h]},i*50,1);if(i>=4)sum+=(p.x-.5)**2;if(p.pinching)grabs++;
  }
  assert.equal(grabs,0);const rms=Math.sqrt(sum/60);
  assert.ok(rms<.001,'smoothed rms '+rms);console.log('Synthetic pointer RMS (normalized)',rms);
});
