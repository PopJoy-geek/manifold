import * as THREE from 'three';
import { projector, scenePosition, velocityEndpoint } from './projection.js';

export function scienceLayer() {
  const scene=new THREE.Scene(), view=new THREE.PerspectiveCamera();
  scene.background=new THREE.Color(0x09121d);
  const ball=new THREE.SphereGeometry(1,64,32);
  const material=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
  const horizon=new THREE.Mesh(ball,material(0x020409));
  horizon.scale.setScalar(2);scene.add(horizon);
  const wire=new THREE.SphereGeometry(3,36,18);
  const shell=new THREE.LineSegments(new THREE.WireframeGeometry(wire),new THREE.LineBasicMaterial({color:0x395264}));
  wire.dispose();scene.add(shell);
  const grid=new THREE.PolarGridHelper(18,16,9,120,0x294350,0x1a313c);
  scene.add(grid);
  const handle=new THREE.Mesh(new THREE.OctahedronGeometry(.27),material(0xffdd88));
  handle.userData.id='launch';scene.add(handle);
  const velocity=new THREE.Mesh(new THREE.TorusGeometry(.29,.09,8,24),material(0x66eedb));
  velocity.userData.id='velocity';scene.add(velocity);
  const shaftGeometry=new THREE.BufferGeometry();
  shaftGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
  const shaft=new THREE.Line(shaftGeometry,new THREE.LineBasicMaterial({color:0x66eedb}));
  shaft.frustumCulled=false;scene.add(shaft);
  const content=new THREE.Group();scene.add(content);
  const entries=new Map(), ray=new THREE.Raycaster();
  ray.params.Line.threshold=.09;
  let extent=18, revision=-1, projection, camera, visible=false;
  function clear(){
    for(const item of content.children){if(item.geometry!==ball)item.geometry.dispose();item.material.dispose();}
    content.clear();entries.clear();
  }
  function build(objects){
    clear();extent=18;
    for(const {line,color,id} of objects){
      const body=new THREE.Mesh(line.role==='light'?new THREE.OctahedronGeometry(1):ball,material(color));
      body.userData.id=id;content.add(body);
      const trails=line.segments.map(segment=>{
        const points=segment.samples.map(s=>new THREE.Vector3(...scenePosition(s.event.q,line.runtime.parameters.m)));
        for(const point of points)extent=Math.max(extent,point.length());
        const trail=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color}));
        trail.userData.id=id;content.add(trail);return trail;
      });
      const arrow=new THREE.Mesh(new THREE.ConeGeometry(.10,.36,10),material(color));
      content.add(arrow);entries.set(id,{body,trails,arrow});
    }
  }
  return {
    show(on){visible=on;},
    draw(frame,state,objects,samples,draft,hovered){
      camera=frame;projection=projector(frame);
      if(revision!==state.revision){build(objects);revision=state.revision;}
      const {inclination:i,azimuth:a,distance:r}=frame;
      view.position.set(r*Math.sin(i)*Math.cos(a),r*Math.cos(i),r*Math.sin(i)*Math.sin(a));
      view.fov=frame.field*180/Math.PI;view.aspect=frame.width/frame.height;
      view.near=.05;view.far=r+extent+5;
      view.lookAt(0,0,0);view.updateProjectionMatrix();view.updateMatrixWorld();
      view.projectionMatrix.elements[0]*=-1;view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
      for(const {id,line} of objects){
        const {body,trails,arrow}=entries.get(id),sample=samples.get(id);
        body.visible=Boolean(sample && sample.event.q[1]>2*state.mass && !state.hidden.has(id));
        arrow.visible=false;
        trails.forEach(trail=>trail.visible=state.paths && !state.hidden.has(id));
        if(!body.visible)continue;
        body.position.fromArray(scenePosition(sample.event.q,state.mass));
        body.scale.setScalar(Math.min(id===state.selected || id===hovered ? .23:.18,body.position.length()-2));
        const next=scenePosition(sample.event.q.map((v,j)=>v+sample.u[j]*.001),state.mass);
        const dir=new THREE.Vector3(...next).sub(body.position);
        if(line.role!=='observer' && dir.lengthSq()>1e-14 && body.position.length()>2.5){
          dir.normalize();arrow.position.copy(body.position).addScaledVector(dir,.42);
          arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);arrow.visible=true;
        }
      }
      handle.visible=Boolean(draft);
      if(draft)handle.position.fromArray(scenePosition([0,draft.r,Math.PI/2,draft.phi],draft.m));
      velocity.visible=shaft.visible=Boolean(draft?.experiment==='particle' && Number.isFinite(draft.ur) && Number.isFinite(draft.uphi));
      if(velocity.visible){
        velocity.position.fromArray(velocityEndpoint(draft));velocity.quaternion.copy(view.quaternion);
        const points=shaftGeometry.attributes.position;
        points.setXYZ(0,...handle.position.toArray());points.setXYZ(1,...velocity.position.toArray());
        points.needsUpdate=true;
      }
      scene.updateMatrixWorld(true);
    },
    render(renderer){renderer.setRenderTarget(null);renderer.render(scene,view);},
    pick(x,y,pointerEditing){
      if(!visible || !camera)return null;
      ray.setFromCamera(new THREE.Vector2(2*x/camera.width-1,1-2*y/camera.height),view);
      const bodies=[horizon,handle,...Array.from(entries.values()).flatMap(entry=>[entry.body,...entry.trails])].filter(body=>body.visible);
      if(pointerEditing && velocity.visible)bodies.push(velocity);
      return ray.intersectObjects(bodies,false)[0]?.object.userData.id ?? null;
    },
    moveLaunch(x,y,m){return projection?.equator(x,y,m);},
    releaseTracks(){clear();revision=-1;},
    dispose(){clear();ball.dispose();for(const o of [horizon,shell,handle,velocity,shaft,grid]){o.material.dispose();if(o!==horizon)o.geometry.dispose();}}
  };
}
