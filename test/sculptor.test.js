import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,validateShape,jet,shapeFields,surfaceRuntime,sculpt} from '../src/labs/sculptor/model.js';
import {workspace,library} from '../src/labs/sculptor/state.js';
import {geodesic,transport,neighboring,separation} from '../src/labs/sculptor/experiments.js';
const close=(x,y,t=1e-9)=>assert.ok(Math.abs(x-y)<=t, x+' vs '+y+' ± '+t);
for(const name of ['flat','hill','well','ridge','saddle','multi'])test('Sculptor differential geometry: '+name,()=>{
  const shape=preset(name),rt=surfaceRuntime(shape),q=[.38,-.27],p=rt.inspect(q),j=jet(shape,...q),h=1e-4;
  const height=(x,y)=>jet(shape,x,y)[0],[x,y]=q;
  close((height(x+h,y)-height(x-h,y))/(2*h),j[1],1e-7);
  close((height(x,y+h)-height(x,y-h))/(2*h),j[2],1e-7);
  close((height(x+h,y)+height(x-h,y)-2*j[0])/h**2,j[3],2e-7);
  close((height(x+h,y+h)-height(x+h,y-h)-height(x-h,y+h)+height(x-h,y-h))/(4*h*h),j[4],2e-7);
  close((height(x,y+h)+height(x,y-h)-2*j[0])/h**2,j[5],2e-7);
  for(let i=0;i<2;i++)for(let k=0;k<2;k++){close(p.g[i][k],p.basis[i].reduce((v,a,m)=>v+a*p.basis[k][m],0));
    close(p.g[i][0]*p.inverse[0][k]+p.g[i][1]*p.inverse[1][k],+(k===i));}
  close(p.normal.reduce((s,a,i)=>s+a*p.basis[0][i],0),0);
  close(p.det,p.g[0][0]*p.g[1][1]-p.g[0][1]**2);assert.ok(p.det>=1);
  close(p.gamma[0][1][1],j[1]*j[5]/p.det);
  close(p.K,p.gaussianCurvature);close(p.scalar,2*p.K);close(p.ricci[0][1],p.K*p.g[0][1]);
  close(p.lowered[0][1][0][1],p.K*p.det);close(p.principal[0]*p.principal[1],p.K);close((p.principal[0]+p.principal[1])/2,p.H);
});
test('Intrinsic and extrinsic references: plane, cylindrical extrusion, spherical cap jet, saddle and bump inflection',()=>{
  const local=(name,u=0)=>shapeFields(jet(preset(name),u,0));
  close(local('flat').H,0);close(local('flat').K,0);close(local('ridge').K,0);close(local('ridge').H,-.625);
  close(local('saddle').K,-(.38**2));assert.ok(local('hill').K>0&&local('hill',1.4).K<0);
  close(local('hill').K,local('well').K);close(local('hill').H,-local('well').H);
  // Exact jet at the pole of z=sqrt(R²-u²-v²); a cylindrical graph has only one nonzero Hessian eigenvalue.
  close(shapeFields([2,0,0,-.5,0,-.5]).K,.25);close(shapeFields([2,0,0,-.5,0,0]).H,-.25);
});
test('Affine spatial geodesics, boundary, conserved speed and RK4 convergence',()=>{
  const flat=surfaceRuntime(preset('flat')),s=geodesic(flat,[0,0],.2,2).samples.at(-1);
  close(s.coordinates[0],2*Math.cos(.2));close(s.coordinates[1],2*Math.sin(.2));
  assert.equal(geodesic(flat,[2.9,0],0).status,'domain-boundary');
  const rt=surfaceRuntime(preset('hill')),run=h=>geodesic(rt,[-.7,.2],.4,1.4,h);
  const ref=run(.003125).samples.at(-1).position;
  const err=h=>Math.hypot(...run(h).samples.at(-1).position.map((x,i)=>x-ref[i]));
  assert.ok(err(.2)/err(.1)>10);assert.ok(run(.025).diagnostics.maxAbsoluteSpeedSquaredDrift<1e-7);
});
test('Parallel transport: flat loops, curved holonomy, preserved norm and open arc',()=>{
  const flat=surfaceRuntime(preset('flat')),hill=surfaceRuntime(preset('hill'));
  close(transport(flat,[-.6,0],.4).angleClosed,0);
  const r=transport(hill,[-.65,0],.4,'circle',.65),end=r.samples.at(-1);
  close(end.normSquared,1,2e-7);assert.ok(Math.abs(r.angleClosed)>.1);
  // Surface of revolution: integral K dA for centered disk = 2π(1−1/sqrt(1+f'(r)^2)); loop is clockwise.
  const slope=jet(preset('hill'),.65,0)[1];close(r.angleClosed,-2*Math.PI*(1-1/Math.sqrt(1+slope*slope)),2e-6);
  assert.notEqual(transport(hill,[-.65,0],.4,'ellipse').angleClosed,r.angleClosed);
  assert.equal(transport(hill,[0,0],0,'arc').angleClosed,null);
});
test('Nearby ray separation: Euclidean reference, signed Jacobi focusing and numerical refinement',()=>{
  const flat=surfaceRuntime(preset('flat')),[a,b]=neighboring(flat,[0,0],0,.1,.05,.6);
  close(separation(flat,a.samples.at(-1),b.samples.at(-1)).length,Math.hypot(.6*(Math.cos(.05)-1),.1+.6*Math.sin(.05)));
  // Rays from the origin with a small angular opening: J(s)=s−K(0)s³/6+O(s⁴).
  // Embedded endpoint separation is coordinate-independent to first order in the opening.
  for(const name of ['hill','saddle']){
    const rt=surfaceRuntime(preset(name)),angle=1e-4,s=.08;
    const estimate=h=>{const pair=neighboring(rt,[0,0],0,0,angle,s,h);
      const [a,b]=pair.map(r=>r.samples.at(-1).position);
      return (s-Math.hypot(...a.map((x,i)=>x-b[i]))/angle)*6/s**3;};
    const K=rt.inspect([0,0]).K;close(estimate(.005),K,.09);assert.ok(Math.abs(estimate(.005)-estimate(.0025))<Math.abs(estimate(.04)-estimate(.0025)));
  }
});
test('Grouped strokes, smooth edits, history, schema limits and mathematical library roundtrip',()=>{
  const w=workspace();w.begin([.3,.2]);w.move(.1);w.move(1);w.end();assert.equal(w.shape.points.length,1);
  w.undo();assert.equal(w.shape.points.length,0);w.redo();close(jet(w.shape,.3,.2)[0],1);
  assert.ok(jet(sculpt(w.shape,[.3,.2],1,{...w.shape.brush,mode:'smooth'}),.3,.2)[0]<1);
  assert.throws(()=>validateShape({...w.shape,points:Array(49).fill(w.shape.points[0])}));assert.throws(()=>validateShape({...w.shape,domain:[-9,9,-9,9]}));
  const mem=new Map(),lib=library({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)}),id=lib.save('surface',w.shape);
  assert.deepEqual(lib.load(id),w.shape);lib.rename(id,'example');const copy=lib.duplicate(id);lib.delete(id);assert.deepEqual(lib.load(copy),w.shape);
});
test('Static 2+1 slice shares spatial geodesics, preserves null and timelike norms',async()=>{
  const {worldline}=await import('../src/labs/sculptor/spacetime.js');
  for(const kind of ['timelike','null']){
    const rt=surfaceRuntime(preset('hill')),q=[-.4,-.15],r=worldline(rt,q,.3,kind);
    assert.equal(r.status,'completed');assert.equal(r.causal,kind);
    const last=r.samples.at(-1),ref=geodesic(rt,q,.3,2.3,.00625).samples.at(-1);
    close(last.w,0);close(last.signed,kind==='null'?0:-1,2e-8);close(last.t,2.3*(kind==='null'?1:Math.SQRT2),1e-8);
    close(last.position[0],ref.position[0],2e-7);
  }
});
test('Adjusting one existing control preserves its center and the other preset controls',()=>{
  const w=workspace(preset('multi')),before=w.shape;w.begin([2,2],1);w.move(-.3);w.move(-.4);w.end();
  assert.equal(w.shape.points.length,3);close(w.shape.points[1].A,before.points[1].A-.4);
  assert.equal(w.shape.points[0],before.points[0]);assert.equal(w.shape.points[2],before.points[2]);w.undo();assert.deepEqual(w.shape,before);
});
test('Pinch dwell, calibrated depth, hysteresis, fixed anchor, release and reacquisition',async()=>{
  const {handInput}=await import('../src/labs/sculptor/hand.js');
  const events=[],amounts=[];let screen=false;
  const input=handInput({begin:p=>{events.push(['begin',p.x,p.y]);return true;},move:x=>amounts.push(x),
    end:()=>events.push(['end']),busy:()=>false,cursor(){},orbit(){},screenDepth:()=>screen});
  function send(time,ratio,span=.16,y=.5){
    const x=.5,h=Array.from({length:21},()=>({x,y:y+.12}));h[0]={x,y:y+.22};h[5]={x:x-span/2,y:y+.14};h[17]={x:x+span/2,y:y+.14};
    h[8]={x,y};h[6]={x,y:y+.1};h[4]={x:x+ratio*span,y};
    input.update({landmarks:[h]},time,1);
  }
  send(0,.1);send(100,.1);assert.equal(events.length,0);
  send(150,.9);send(200,.1);send(250,.1);assert.equal(events.length,0);send(300,.1);
  send(350,.35);close(amounts.at(-1),0);
  send(400,.1,.23);assert.ok(amounts.at(-1)>0);send(455,.1,.11);send(520,.1,.11);assert.ok(amounts.at(-1)<0);
  send(570,.7);assert.deepEqual(events.map(e=>e[0]),['begin','end']);
  input.clear();send(1000,.1);send(1100,.1);assert.equal(events.length,2);
  screen=true;send(1150,.9);send(1200,.1);send(1300,.1);send(1350,.1,.16,.4);assert.ok(amounts.at(-1)>0);input.clear();
});
