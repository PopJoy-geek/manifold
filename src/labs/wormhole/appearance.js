import {renderDensity} from '../../shell/renderQuality.js';
import * as THREE from 'three';
import transferShader from './transfer.frag?raw';
import skyShader from './appearance.frag?raw';
import {axes,pastRay,sight,skyRay,skyDirection} from './optics.js';
const vertexShader='void main(){gl_Position=vec4(position.xy,0.,1.);}';
const uniform=value=>({value});
export function appearance(canvas){
  const renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias:false});
  if(!renderer.extensions.has('EXT_color_buffer_float')){renderer.dispose();renderer.forceContextLoss();throw Error('Floating point render target unavailable');}
  const columns=2048;
  const table=new THREE.WebGLRenderTarget(columns,1,{type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
  const params={observerL:uniform(0),alpha:uniform(0),columns:uniform(columns)};
  const uniforms={...params,transferMap:uniform(table.texture),aspect:uniform(1),field:uniform(1),yaw:uniform(0),pitch:uniform(0),
    viewport:uniform(new THREE.Vector2()),frame:uniform(new THREE.Matrix4()),spherical:uniform(new THREE.Matrix3()),
    beacon:uniform(new THREE.Vector3()),beaconGain:uniform(0)};
  const lut=new THREE.ShaderMaterial({uniforms:params,vertexShader,fragmentShader:transferShader});
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader:skyShader});
  const scene=new THREE.Scene(),camera=new THREE.Camera(),geom=new THREE.PlaneGeometry(2,2),mesh=new THREE.Mesh(geom,material);
  mesh.frustumCulled=false;scene.add(mesh);
  let last='',state,refine,dead=false;
  function render(moving=false){
    if(!state||dead)return;
    const {q,basis,s,image}=state,w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=Math.min(renderDensity(devicePixelRatio),Math.sqrt((moving?310000:1700000)/(w*h)),moving?.9:1.8);
    const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));
    if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
    params.observerL.value=q[1]/s.a;params.alpha.value=s.alpha;
    const key=[params.observerL.value,s.alpha].join('/');
    if(key!==last){
      mesh.material=lut;renderer.setRenderTarget(table);renderer.render(scene,camera);
      renderer.setRenderTarget(null);mesh.material=material;last=key;
    }
    uniforms.frame.value.fromArray(basis.flat());uniforms.spherical.value.fromArray(axes(q).flat());
    uniforms.viewport.value.set(W,H);uniforms.aspect.value=W/H;uniforms.field.value=s.field*Math.PI/180;
    uniforms.yaw.value=s.follow?s.yaw:q[1]<0?Math.PI:0;uniforms.pitch.value=s.follow?s.pitch:0;
    uniforms.beacon.value.fromArray(image?.direction??[0,0,0]);uniforms.beaconGain.value=image?Math.min(3,image.g**3):0;
    renderer.render(scene,camera);canvas.dataset.ready='true';
  }
  function update(next,moving=false){
    state=next;clearTimeout(refine);render(moving);if(moving)refine=setTimeout(()=>render(false),125);
  }
  const resize=new ResizeObserver(()=>render());resize.observe(canvas);
  return {update,diagnose(x,y){
    const {q,s,basis}=state,dir=sight(uniforms.yaw.value,uniforms.pitch.value,s.field*Math.PI/180,2*x-1,1-2*y,canvas.clientWidth/canvas.clientHeight);
    const {n,frequency}=pastRay(basis,dir),eta=Math.atan2(Math.hypot(...n.slice(1)),n[0]),l=q[1]/s.a;
    const ref=skyRay(l,eta,s.alpha),c=1/Math.hypot(1,l);
    let edge=Math.asin(Math.min(1,c*Math.exp(s.alpha*(c*c-1))));if(l>=0)edge=Math.PI-edge;
    const d=eta-edge,idx=THREE.MathUtils.clamp((1+Math.sign(d)*Math.sqrt(Math.abs(d)/(d<0?edge:Math.PI-edge)))*columns/2-.5,0,columns-1);
    const lo=Math.floor(idx),hi=Math.ceil(idx),buf=new Float32Array(8);
    renderer.readRenderTargetPixels(table,lo,0,1,1,buf.subarray(0,4));renderer.readRenderTargetPixels(table,hi,0,1,1,buf.subarray(4));
    const resolved=buf[3]>.5&&buf[7]>.5&&buf[1]===buf[5]&&Math.abs(buf[0]-buf[4])<=.16;
    const edgeCell=(2-1/columns)/columns;
    const radialWeight=Math.max(0,Math.min(1,eta/(edge*edgeCell),(Math.PI-eta)/((Math.PI-edge)*edgeCell)));
    return {status:resolved?'resolved':'unresolved',side:resolved?buf[1]:null,angle:resolved?THREE.MathUtils.lerp(buf[0],buf[4],idx-lo)*radialWeight:null,
      reference:ref.angle,b:ref.b*s.a,skyDirection:ref.angle!==undefined?skyDirection(q,n,ref.angle):null,g:1/(frequency*Math.exp(s.alpha*c*c))};
  },dispose(){dead=true;clearTimeout(refine);resize.disconnect();geom.dispose();material.dispose();lut.dispose();table.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
