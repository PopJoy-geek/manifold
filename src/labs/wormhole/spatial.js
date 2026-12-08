import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {embedding} from '../../math/lorentzian/spacetimes/wormhole.js';
import {geometry as kruskal} from '../../math/lorentzian/spacetimes/kruskal.js';
export function spatial(canvas,onPick){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true}),scene=new THREE.Scene();
  scene.background=new THREE.Color(0x101b26);
  const camera=new THREE.PerspectiveCamera(40,1,.02,300);
  camera.up.set(0,0,1);camera.position.set(10,-13,7.2);
  const controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.minDistance=4;controls.maxDistance=60;controls.update();
  scene.add(new THREE.HemisphereLight(0xffffff,0x7990bc,1.65));
  const lamp=new THREE.DirectionalLight(0xffefdb,1.8);lamp.position.set(3,-6,9);scene.add(lamp);
  const group=new THREE.Group();scene.add(group);
  let surface,grid,line,marker,ring,probe,observer,lastKey='',runRef,state,extent;
  const labels=['','',''].map(()=>{const el=document.createElement('b');el.className='wm-geo-label';canvas.parentElement.append(el);return el;});
  function render(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;renderer.render(scene,camera);
    if(!state)return;
    const {s,en}=state,er=s.model==='er';
    for(const [i,h] of [extent,-extent,0].entries()){
      const label=labels[i],p=new THREE.Vector3(...embedding(s.model,h,1.2,1)).project(camera);
      label.textContent=i===0?(er?'I':'A'):(i===1?(er?'III':'B'):(en?'Throat':'喉部'));
      label.hidden=Math.abs(p.x)>.96||Math.abs(p.y)>.96||(!h&&!s.throat);
      label.style.left=(p.x+1)*50+'%';label.style.top=(1-p.y)*50+'%';
    }
  }
  function clean(obj){if(!obj)return;group.remove(obj);obj.geometry.dispose();obj.material.dispose();}
  function rebuild(){
    for(const obj of [surface,grid,ring])clean(obj);
    const {s,profile}=state,er=s.model==='er';
    extent=er?2:Math.max(4.7,...state.run.samples.map(v=>Math.min(12,Math.abs(v.q[1]/s.a))));
    const pts=[],colors=[],idx=[],lines=[],n=80,m=80;
    const color=new THREE.Color();
    function pos(h,phi){return embedding(s.model,h,phi,1);}
    for(let j=0;j<=n;j++){
      const h=extent*(2*j/n-1),base=h<0?0x4363a0:0x368886;
      color.set(base);
      if(s.coloring!=='sides'){
        let intensity;
        if(er){intensity=s.coloring==='curvature'?1/(1+h*h)**6:0;}
        else if(profile?.length){
          const at=Math.min(48,Math.max(0,Math.round(24+4*h)));
          const field=s.coloring==='curvature'?'R':'nec',peak=Math.max(...profile.map(v=>Math.abs(v[field])));
          intensity=peak?Math.abs(profile[at][field])/peak:0;
        }else intensity=0;
        color.lerp(new THREE.Color(0xf7a161),Math.min(1,intensity));
      }
      for(let i=0;i<=m;i++){
        const az=2*Math.PI*i/m,p=pos(h,az);pts.push(...p);colors.push(color.r,color.g,color.b);
        if(j<n&&i<m){const k=j*(m+1)+i;idx.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}
        if(i<m&&j%4===0)lines.push(...p,...pos(h,az+2*Math.PI/m));
        if(j<n&&i%4===0)lines.push(...p,...pos(h+2*extent/n,az));
      }
    }
    function geometry(vertices){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));return g;}
    const g=geometry(pts);g.setIndex(idx);g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    surface=new THREE.Mesh(g,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,transparent:true,opacity:.66,depthWrite:false}));
    grid=new THREE.LineSegments(geometry(lines),new THREE.LineBasicMaterial({color:0x9ac2cc,transparent:true,opacity:.39}));
    ring=new THREE.LineLoop(geometry(Array.from({length:128},(_,i)=>pos(0,2*Math.PI*i/128)).flat()),new THREE.LineBasicMaterial({color:0xffc37f}));
    group.add(surface,grid,ring);
  }
  function samplePosition(q){
    const {s}=state;
    if(s.model==='er'){
      if(Math.abs(q[0])>1e-10)return null;
      const {r}=kruskal(q[0],q[1],s.a/2);return embedding('er',Math.sign(q[1])*Math.sqrt(Math.max(0,r/s.a-1)),q[3],1);
    }
    return embedding('ellis',q[1]/s.a,q[3],1);
  }
  function update(next){
    state=next;const {s,run,sample,q}=state,key=[s.model,s.a,s.alpha,s.coloring,Boolean(state.profile)].join('/');
    if(lastKey!==key||run!==runRef){rebuild();lastKey=key;}
    if(runRef!==run){
      clean(line);clean(marker);clean(probe);clean(observer);runRef=run;
      const points=run.samples.map(v=>samplePosition(v.q)).filter(Boolean).map(p=>new THREE.Vector3(...p));
      line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:run.kind==='null'?0x94ebfc:0xffcb81,depthTest:false,transparent:true}));
      marker=new THREE.Mesh(new THREE.SphereGeometry(.095,14,12),new THREE.MeshBasicMaterial({color:0xffc37f,depthTest:false,transparent:true}));
      probe=new THREE.Mesh(new THREE.OctahedronGeometry(.12),new THREE.MeshBasicMaterial({color:0xdffaff,depthTest:false,transparent:true}));
      observer=new THREE.Mesh(new THREE.OctahedronGeometry(.11),new THREE.MeshBasicMaterial({color:0x90f0ff,transparent:true,depthTest:false,wireframe:true}));
      observer.renderOrder=5;group.add(line,marker,probe,observer);line.renderOrder=3;marker.renderOrder=probe.renderOrder=4;
    }
    const p=samplePosition(sample.q),at=samplePosition(q);
    marker.visible=!!p&&s.paths;if(p)marker.position.fromArray(p);
    probe.visible=state.probing&&!!at;if(at)probe.position.fromArray(at);
    observer.visible=s.model!=='er'&&!s.follow;
    if(observer.visible)observer.position.fromArray(embedding('ellis',s.observer,s.phi*Math.PI/180+s.azimuthOffset,1));
    surface.visible=s.surface;grid.visible=s.grid;line.visible=s.paths;ring.visible=s.throat;
    render();
  }
  const resize=new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render();});
  resize.observe(canvas);controls.addEventListener('change',render);
  const ray=new THREE.Raycaster();
  function pick(x,y){
    if(!surface||!state)return;
    ray.setFromCamera(new THREE.Vector2(2*x-1,1-2*y),camera);
    const hit=ray.intersectObject(surface)[0];if(!hit)return;
    const {s}=state,{x:px,y:py,z}=hit.point,az=Math.atan2(py,px);
    if(s.model==='er'){
      const h=z/2,ratio=1+h*h;onPick([0,Math.sign(h)*Math.sqrt((ratio-1)*Math.exp(ratio)),Math.PI/2,az]);
    }else onPick([state.sample.q[0],Math.sinh(z)*s.a,Math.PI/2,az]);
  }
  function orbit(dx,dy){
    const p=new THREE.Spherical().setFromCartesianCoords(camera.position.x,camera.position.z,-camera.position.y);
    p.theta+=dx*4;p.phi=THREE.MathUtils.clamp(p.phi+dy*4,.1,Math.PI-.1);
    const v=new THREE.Vector3().setFromSpherical(p);camera.position.set(v.x,-v.z,v.y);controls.update();
  }
  return {update,pick,orbit,zoom(r){camera.position.setLength(THREE.MathUtils.clamp(r,4,60));controls.update();},
    distance:()=>camera.position.length(),dispose(){labels.forEach(el=>el.remove());resize.disconnect();controls.dispose();for(const obj of [...group.children])clean(obj);renderer.dispose();renderer.forceContextLoss();}};
}
