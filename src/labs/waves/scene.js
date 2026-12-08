import {renderDensity} from '../../shell/renderQuality.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createCameraGestureController} from '../../scene/cameraGestures.js';
import {basis} from '../../math/lorentzian/spacetimes/wave.js';
const aqua=0x88e6e0,amber=0xffc57e,blue=0xa0b6ff;
const V=()=>new T.Vector3();
function lines(points,color,opacity=1){
  const g=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
  return new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));
}
function ball(r,color){return new T.Mesh(new T.SphereGeometry(r,32,20),new T.MeshStandardMaterial({color,roughness:.37,metalness:.25}));}
function box(x,y,z,color){return new T.Mesh(new T.BoxGeometry(x,y,z),new T.MeshStandardMaterial({color,metalness:.6,roughness:.28}));}
function halo(){
  const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [pos,col] of [[0,'#00000000'],[.36,'#00000000'],[.40,'#fff0ceec'],[.45,'#ffc58dae'],[.55,'#ef966820'],[1,'#ef966800']])g.addColorStop(pos,col);
  c.fillStyle=g;c.fillRect(0,0,128,128);return new T.CanvasTexture(cv);
}
function stars(){
  const g=new T.BufferGeometry(),v=[],colors=[];let seed=21014;
  const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<2600;i++){const z=2*rand()-1,p=2*Math.PI*rand(),r=30+12*rand(),s=Math.sqrt(1-z*z);
    v.push(r*s*Math.cos(p),r*s*Math.sin(p),r*z);const c=.3+.7*rand();colors.push(c*.8,c*.89,c);}
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return new T.Points(g,new T.PointsMaterial({size:.048,vertexColors:true,sizeAttenuation:true}));
}
export function stage(canvas,onPick,invalidate){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x07111f);const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.02,100);
  camera.up.set(0,0,1);camera.position.set(4.8,-7.6,5);
  const controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.minDistance=3;controls.maxDistance=17;
  controls.addEventListener('change',invalidate);controls.update();
  const field=new T.Group(),source=new T.Group(),det=new T.Group();scene.add(stars(),field,source,det,new T.HemisphereLight(0xdeecff,0x182137,2.5));
  const key=new T.DirectionalLight(0xf7e5bc,2.6);key.position.set(-3,-4,8);scene.add(key);
  const point=ball(.055,0xffffff),particles=new T.InstancedMesh(point.geometry,point.material,196);particles.instanceMatrix.setUsage(T.DynamicDrawUsage);field.add(particles);
  const grid=lines(Array.from({length:1700},()=>[0,0,0]),0x74bfcf,.68);grid.frustumCulled=false;field.add(grid);
  const arrow=new T.ArrowHelper(new T.Vector3(0,0,1),V(),1,aqua,.19,.12);field.add(arrow);
  const centres=[ball(.32,0x070914),ball(.25,0x080b15)],texture=halo(),rings=[];
  centres.forEach((o,i)=>{const r=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));rings.push(r);source.add(o,r);o.userData.id='mass'+(i+1);});
  const com=ball(.045,aqua);com.userData.id='com';source.add(com);
  const paths=[lines(Array.from({length:400},()=>[0,0,0]),0xae9bcf,.48),lines(Array.from({length:400},()=>[0,0,0]),0x76caca,.48)];source.add(...paths);
  const platform=box(3.9,3.9,.07,0x172737);platform.position.set(.45,.45,-.14);det.add(platform);
  const splitter=box(.20,.20,.24,0xb5dbe3);splitter.rotation.z=Math.PI/4;splitter.userData.id='splitter';det.add(splitter);
  const laser=box(.47,.27,.24,0x9c7463);laser.position.x=-.9;laser.userData.id='laserSource';det.add(laser);
  const input=lines([[-.9,0,.03],[0,0,.03],[0,0,.03],[0,-.77,.03]],amber);det.add(input);
  const mirrors=[box(.13,.46,.40,0xc1d9dd),box(.46,.13,.40,0xc1d9dd)];
  const beams=mirrors.map((m,i)=>{m.userData.id=i?'armV':'armU';det.add(m);const beam=lines([[0,0,0],[0,0,0],[0,0,0],[0,0,0]],i?blue:aqua);det.add(beam);return beam;});
  const port=ball(.12,amber);port.position.y=-.78;port.userData.id='port';det.add(port);
  const direction=new T.ArrowHelper(new T.Vector3(0,0,-1),V(),1.05,blue,.15,.1);scene.add(direction);
  const dummy=new T.Object3D(),ray=new T.Raycaster();let current=null,points=[],shapeKey='',pathsKey=null;
  const pointers=new Map(),ctl=new AbortController(),opts={signal:ctl.signal};
  const base=V(),P=V(),Q=V(),N=V(),v=V(),display=V(),pl=V(),ql=V();
  const neutral=new T.Color(0xb3cfde),stretch=new T.Color(aqua),compress=new T.Color(0xffaf55),tint=new T.Color();
  function prepareField(s){
    const {model:m,view,shape,gain,event,frame}=s,prop=view==='propagation',basis0=basis({...m.p,psi:0});
    P.fromArray(m.b.p);Q.fromArray(m.b.q);N.fromArray(m.b.n);pl.fromArray(basis0.p);ql.fromArray(basis0.q);
    const k=prop?'layers':shape;
    if(k!==shapeKey){shapeKey=k;points=[];
      if(k==='ring')for(let i=0;i<48;i++)points.push([1.45*Math.cos(i*Math.PI/24),1.45*Math.sin(i*Math.PI/24),0]);
      else {const layers=prop?7:k==='cube'?4:1,size=prop?5:k==='cube'?4:8;
        for(let z=0;z<layers;z++)for(let j=0;j<size;j++)for(let i=0;i<size;i++)
          points.push([(i/(size-1)-.5)*2.25,(j/(size-1)-.5)*2.25,layers===1?0:(z/(layers-1)-.5)*(prop?4:2.25)]);
      }}
    const cache=new Map(),tides=new Map(),fref=m.bin?m.bin.f0:m.p.frequency;
    function move(x,y,z){
      let shift=cache.get(z);
      if(!shift){const time=event.u-z/fref;
        const w=prop?(m.bin?m.bin.strain(time):m.sample(time)):event.wave;
        tides.set(z,[w?.plus[2]??0,w?.cross[2]??0]);
        shift=prop?[.5*(w?.plus[0]??0),.5*(w?.cross[0]??0)]:event.wave&&frame==='local'?event.dev:[0,0];cache.set(z,shift);}
      base.copy(pl).multiplyScalar(x).addScaledVector(ql,y);const px=base.dot(P),qy=base.dot(Q);
      return display.copy(base).addScaledVector(N,z).addScaledVector(P,gain*(shift[0]*px+shift[1]*qy)).addScaledVector(Q,gain*(shift[1]*px-shift[0]*qy));
    }
    particles.count=points.length;
    points.forEach(([x,y,z],i)=>{dummy.position.copy(move(x,y,z));
      const px=base.dot(P),qy=base.dot(Q),[ap,ac]=tides.get(z),norm=x*x+y*y;
      const radial=norm?(ap*(px*px-qy*qy)+2*ac*px*qy)/norm:0;
      const strength=m.peak?Math.min(1,Math.abs(radial)/(m.peak*(2*Math.PI*m.maxF)**2)):0;
      particles.setColorAt(i,tint.copy(neutral).lerp(radial>=0?stretch:compress,strength));
      dummy.scale.setScalar(prop?.52:1);dummy.updateMatrix();particles.setMatrixAt(i,dummy.matrix);});
    particles.instanceColor.needsUpdate=true;particles.instanceMatrix.needsUpdate=true;particles.computeBoundingSphere();
    const attr=grid.geometry.attributes.position;let n=0;
    const add=(x,y,z)=>{const p=move(x,y,z);attr.setXYZ(n++,p.x,p.y,p.z);};
    if(prop||k!=='ring'){const layers=prop?7:k==='cube'?4:1;
      for(let iz=0;iz<layers;iz++){const z=layers===1?0:(iz/(layers-1)-.5)*(prop?4:2.25);
        for(let j=0;j<=8;j++){const x=2.25*(j/8-.5);add(x,-1.125,z);add(x,1.125,z);add(-1.125,x,z);add(1.125,x,z);}}}
    else for(let i=0;i<48;i++){const a=points[i],b=points[(i+1)%48];add(...a);add(...b);}
    grid.geometry.setDrawRange(0,n);attr.needsUpdate=true;
    arrow.position.copy(pl).multiplyScalar(-1.65).addScaledVector(N,-.75);arrow.setDirection(N);
  }
  function prepareSource(s){
    const m=s.model.bin,o=s.event.orbit;if(!m||!o){source.visible=false;return;}
    const factors=[s.model.p.m2/(s.model.p.m1+s.model.p.m2),-s.model.p.m1/(s.model.p.m1+s.model.p.m2)];
    const {p,q,n}=s.model.b,inc=s.model.p.inclination;
    const coords=(o,f)=>p.map((axis,i)=>3*f*o.R/m.R0*(-Math.sin(o.phase)*axis+Math.cos(o.phase)*(Math.cos(inc)*q[i]+Math.sin(inc)*n[i])));
    centres.forEach((obj,i)=>{obj.position.fromArray(coords(o,factors[i]));const size=.22+.26*Math.abs(factors[1-i]);
      obj.scale.setScalar(size/(i?.25:.32));obj.material.color.setHex(s.model.p.system==='bns'?0x97adcf:0x050812);
      rings[i].position.copy(obj.position);rings[i].scale.setScalar(size*4.6);});
    if(pathsKey!==m){pathsKey=m;
      paths.forEach((path,i)=>{const attr=path.geometry.attributes.position;let n=0;
        // A finite initial orbital arc gives a length reference, while the bodies inspiral.
        const interval=Math.min(m.duration,2*Math.PI/m.orbit(0).omega);
        for(let j=0;j<200;j++)for(const v of [j,j+1])attr.setXYZ(n++,...coords(m.orbit(interval*v/200),factors[i]));
        attr.needsUpdate=true;path.frustumCulled=false;});}
  }
  function prepareDetector(s){
    const d=s.event.det,valid=d?.status==='valid';
    det.rotation.z=s.model.p.angle;const scale=s.gain;
    mirrors.forEach((obj,i)=>{const L=1.85*(1+(valid?scale*(i?d.dv:d.du)/s.model.p.length:0));obj.position.set(i?0:L,i?L:0,.08);
      const attr=beams[i].geometry.attributes.position;for(let j=0;j<4;j++){const a=j%2?L:0,offset=j<2?-.028:.028;attr.setXYZ(j,i?offset:a,i?a:offset,.07);}
      attr.needsUpdate=true;beams[i].frustumCulled=false;});
    port.material.emissive.setHex(0xffc386);port.material.emissiveIntensity=valid?Math.min(1,Math.abs(d.phase)*s.gain*s.model.p.laser*1e-9/(4*Math.PI*s.model.p.length)):0;
    direction.setDirection(v.fromArray(s.model.b.n));direction.position.fromArray(s.model.b.n).multiplyScalar(-1.45);
  }
  function render(s){
    current=s;canvas.dataset.cameraDistance=camera.position.distanceTo(controls.target).toFixed(4);const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=Math.min(renderDensity(devicePixelRatio),1.7,Math.sqrt(1500000/(w*h)));if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);}
    const parts=s.view==='split'?['binary','detector']:[s.view];renderer.setScissorTest(true);
    parts.forEach((mode,i)=>{field.visible=mode==='propagation'||mode==='polarization';source.visible=mode==='binary';det.visible=direction.visible=mode==='detector';
      if(field.visible)prepareField(s);if(source.visible)prepareSource(s);if(det.visible)prepareDetector(s);
      const left=Math.floor(i*w/parts.length),width=Math.floor((i+1)*w/parts.length)-left;renderer.setViewport(left,0,width,h);renderer.setScissor(left,0,width,h);
      camera.aspect=width/h;camera.updateProjectionMatrix();renderer.render(scene,camera);});renderer.setScissorTest(false);canvas.dataset.ready='true';
  }
  function select(x,y){if(!current)return;const split=current.view==='split',mode=split?(x<.5?'binary':'detector'):current.view;
    camera.aspect=canvas.clientWidth/(split?2:1)/canvas.clientHeight;camera.updateProjectionMatrix();
    ray.setFromCamera({x:2*(split?x*2%1:x)-1,y:1-2*y},camera);
    const candidates=mode==='binary'?[...centres,com]:mode==='detector'?[splitter,laser,...mirrors,port]:[particles];
    const hit=ray.intersectObjects(candidates,false)[0];if(hit)onPick(hit.object===particles?'particle:'+hit.instanceId:hit.object.userData.id);}
  canvas.addEventListener('pointerdown',e=>pointers.set(e.pointerId,[e.clientX,e.clientY,pointers.size===0]),opts);
  canvas.addEventListener('pointermove',e=>{const p=pointers.get(e.pointerId);if(p&&Math.hypot(p[0]-e.clientX,p[1]-e.clientY)>4)p[2]=false;
    if(pointers.size>1)for(const p of pointers.values())p[2]=false;},opts);
  canvas.addEventListener('pointerup',e=>{const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);if(p?.[2]){const r=canvas.getBoundingClientRect();select((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);}},opts);
  canvas.addEventListener('pointercancel',e=>pointers.delete(e.pointerId),opts);
  return {render,select,zoom:createCameraGestureController(camera,controls),point:i=>points[i],busy:()=>pointers.size>0,orbit(dx,dy){const s=new T.Spherical().setFromVector3(v.set(camera.position.x,camera.position.z,-camera.position.y));s.theta-=4*dx;s.phi-=3*dy;s.makeSafe();v.setFromSpherical(s);camera.position.set(v.x,-v.z,v.y);controls.update();},reset(){controls.reset();invalidate();},
    dispose(){ctl.abort();controls.removeEventListener('change',invalidate);controls.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});particles.dispose();texture.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
