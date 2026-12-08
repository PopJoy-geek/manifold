import {renderDensity} from '../../shell/renderQuality.js';
import * as T from 'three';
import {Line2} from 'three/addons/lines/Line2.js';
import {LineGeometry} from 'three/addons/lines/LineGeometry.js';
import {LineMaterial} from 'three/addons/lines/LineMaterial.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createCoordinateAxes} from '../../scene/coordinateAxes.js';
import {createCameraGestureController} from '../../scene/cameraGestures.js';
import {rotateHandOrbit} from '../../scene/handOrbit.js';
import {jet,gaussian,extent} from './model.js';

const vertex=`
attribute vec2 curvature;
varying vec2 patchUV;
varying vec2 fields;
varying vec3 nrm;
void main(){patchUV=position.xy;fields=curvature;nrm=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`;
const fragment=`
uniform int mode;
varying vec2 patchUV;
varying vec2 fields;
varying vec3 nrm;
float grid(vec2 uv){vec2 dist=abs(fract(uv-0.5)-0.5)/max(fwidth(uv),vec2(0.0001));return 1.0-min(min(dist.x,dist.y),1.0);}
void main(){
 vec3 n=normalize(nrm);
 float diffuse=0.42+0.58*abs(dot(n,normalize(vec3(-0.45,0.25,1.0))));
 vec3 surface=mix(vec3(.026,.085,.15),vec3(.07,.34,.40),diffuse);
 float f=mode==1?fields.x:fields.y;
 if(mode==1||mode==2){surface=mix(vec3(.12,.20,.25),f>=0.0?vec3(.98,.53,.21):vec3(.28,.38,.89),abs(f)/(.10+abs(f)));}
 float g=grid(patchUV*4.0),major=grid(patchUV);
 vec3 color=surface*diffuse+vec3(.11,.39,.45)*g*.72+vec3(.12,.38,.36)*major;
 float edge=smoothstep(2.97,2.995,max(abs(patchUV.x),abs(patchUV.y)));
 gl_FragColor=vec4(mix(color,vec3(.51,.92,.84),edge),1.);
}`;
const vec=a=>new T.Vector3(...a);
function line(points,color,dashed=false){
  const geom=new T.BufferGeometry().setFromPoints(points.map(vec));
  const mat=dashed?new T.LineDashedMaterial({color,dashSize:.09,gapSize:.055}):new T.LineBasicMaterial({color});
  mat.depthTest=false;const l=new T.Line(geom,mat);if(dashed)l.computeLineDistances();l.renderOrder=3;return l;
}
function trail(points,color){
  if(points.length<2)return line(points,color);
  const geometry=new LineGeometry();geometry.setPositions(points.flat());
  const material=new LineMaterial({color,linewidth:2.8,depthTest:false});
  const curve=new Line2(geometry,material);curve.renderOrder=3;return curve;
}
function dispose(group){group.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});}
export function surfaceScene(canvas,request){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x081322);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,100);camera.up.set(0,0,1);camera.position.set(6,-8.8,7.6);
  const controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.minDistance=3.1;controls.maxDistance=22;controls.maxPolarAngle=Math.PI*.88;
  controls.addEventListener('change',request);controls.update();scene.add(createCoordinateAxes(2.05));
  const steps=72,geometry=new T.PlaneGeometry(2*extent,2*extent,steps,steps);
  const pos=geometry.attributes.position,norm=geometry.attributes.normal,fields=new T.BufferAttribute(new Float32Array(pos.count*2),2);
  geometry.setAttribute('curvature',fields);for(const attr of [pos,norm,fields])attr.setUsage(T.DynamicDrawUsage);
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{mode:{value:0}},side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,mat);scene.add(mesh);
  let displayedShape;
  const ray=new T.Raycaster(),uv=new T.Vector2(),cache=new Float64Array(pos.count*6),j=new Float64Array(6);let cachedBase='',cachedPoints=[];
  function update(shape,target=-1){
    displayedShape=shape;
    const index=target<0?shape.points.length-1:target,active=shape.points[index],stable=shape.points.filter((_,i)=>i!==index);
    const changed=cachedBase!==shape.base||stable.length!==cachedPoints.length||stable.some((p,i)=>p!==cachedPoints[i]);
    if(changed){const base={base:shape.base,points:stable};
      for(let i=0;i<pos.count;i++){jet(base,pos.getX(i),pos.getY(i),j);cache.set(j,6*i);}
      cachedBase=shape.base;cachedPoints=stable;
    }
    for(let i=0;i<pos.count;i++){
      for(let k=0;k<6;k++)j[k]=cache[i*6+k];
      if(active)gaussian(pos.getX(i),pos.getY(i),active,j);
      const [h,a,b,c,d,e]=j,det=1+a*a+b*b,w=Math.sqrt(det);pos.setZ(i,h);norm.setXYZ(i,-a/w,-b/w,1/w);
      fields.setXY(i,(c*e-d*d)/(det*det),((1+b*b)*c-2*a*b*d+(1+a*a)*e)/(2*det*w));
    }
    pos.needsUpdate=norm.needsUpdate=fields.needsUpdate=true;geometry.computeBoundingSphere();geometry.computeBoundingBox();
  }
  const mark=new T.Mesh(new T.SphereGeometry(.065,18,12),new T.MeshBasicMaterial({color:0xffd492,depthTest:false}));
  const brush=line(Array.from({length:65},()=>[0,0,0]),0xf0be79);
  const tangent=new T.Mesh(new T.PlaneGeometry(.94,.94),new T.MeshBasicMaterial({color:0xffc877,transparent:true,opacity:.23,side:T.DoubleSide,depthWrite:false}));
  const arrows=[0xf5a252,0xb0eeae,0xf9eab5].map(c=>new T.ArrowHelper(new T.Vector3(0,0,1),new T.Vector3(),.7,c,.11,.055));
  const moving=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),.8,0xffc765,.13,.07);
  const initial=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),.72,0x98eeeb,.13,.07);
  const other=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),.65,0xff946e,.12,.06);other.visible=false;
  mark.renderOrder=5;scene.add(mark,brush,tangent,...arrows,moving,initial,other);let trails=new T.Group();scene.add(trails);
  const connector=line([[0,0,0],[0,0,0]],0xffffff);scene.add(connector);moving.visible=initial.visible=other.visible=connector.visible=false;
  function selection(shape,q,radius,mode){
    const v=jet(shape,...q),p=vec([...q,v[0]]),n=vec([-v[1],-v[2],1]).normalize();
    mark.position.copy(p);tangent.position.copy(p).addScaledVector(n,.008);tangent.quaternion.setFromUnitVectors(vec([0,0,1]),n);
    tangent.visible=['tangent','transport'].includes(mode);
    const dirs=[vec([1,0,v[1]]).normalize(),vec([0,1,v[2]]).normalize(),n];
    arrows.forEach((a,i)=>{a.position.copy(p);a.setDirection(dirs[i]);a.visible=mode==='tangent'||(i===2&&mode==='shape');});
    const attr=brush.geometry.attributes.position;brush.visible=['shape','K','H','tangent'].includes(mode);
    for(let i=0;i<=64;i++){const angle=i*Math.PI/32;
      const x=T.MathUtils.clamp(q[0]+radius*Math.cos(angle),-extent,extent),y=T.MathUtils.clamp(q[1]+radius*Math.sin(angle),-extent,extent);
      attr.setXYZ(i,x,y,jet(shape,x,y,j)[0]+.012);}
    attr.needsUpdate=true;brush.frustumCulled=false;mat.uniforms.mode.value=mode==='K'?1:mode==='H'?2:0;
  }
  function paths(exp){
    scene.remove(trails);dispose(trails);trails=new T.Group();scene.add(trails);moving.visible=initial.visible=other.visible=connector.visible=false;
    if(!exp)return;
    exp.runs.forEach((r,i)=>{trails.add(trail(r.samples.map(s=>s.position),exp.kind==='transport'?0xffedc9:i?0xff946e:0x79efec));});
    const s=exp.runs[0].samples;
    if(exp.kind==='geodesic'||exp.kind==='deviation')trails.add(line([s[0].position,s.at(-1).position],0xffcc83,true));
    if(exp.kind==='transport'){initial.visible=true;initial.position.copy(vec(s[0].position));initial.setDirection(vec(s[0].ambientVelocity).normalize());}
  }
  function progress(exp,i){
    const s=exp.runs[0].samples[i];moving.visible=true;moving.position.copy(vec(s.position));moving.setDirection(vec(s.ambientVelocity).normalize());
    if(exp.kind==='transport'){
      const v=jet(displayedShape,...s.coordinates),n=vec([-v[1],-v[2],1]).normalize();
      tangent.position.copy(vec(s.position)).addScaledVector(n,.008);tangent.quaternion.setFromUnitVectors(vec([0,0,1]),n);
    }
    other.visible=connector.visible=exp.runs.length>1;
    if(connector.visible){const b=exp.runs[1].samples[i],p=connector.geometry.attributes.position;
      other.position.copy(vec(b.position));other.setDirection(vec(b.ambientVelocity).normalize());
      p.setXYZ(0,...s.position);p.setXYZ(1,...b.position);p.needsUpdate=true;connector.frustumCulled=false;}
  }
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const d=Math.min(renderDensity(devicePixelRatio),1.7,Math.sqrt(1500000/(w*h)));
    if(canvas.width!==Math.floor(w*d)||canvas.height!==Math.floor(h*d)){renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function pick(x,y){camera.updateMatrixWorld();ray.setFromCamera(uv.set(2*x-1,1-2*y),camera);
    const hit=ray.intersectObject(mesh,false)[0];return hit?[hit.point.x,hit.point.y].map(a=>T.MathUtils.clamp(a,-extent,extent)):null;}
  return {update,selection,paths,progress,draw,pick,controls,zoom:createCameraGestureController(camera,controls),orbit:(dx,dy,aspect)=>rotateHandOrbit(camera,controls,dx,dy,aspect),
    dispose(){controls.removeEventListener('change',request);controls.dispose();dispose(scene);renderer.dispose();renderer.forceContextLoss();}};
}
