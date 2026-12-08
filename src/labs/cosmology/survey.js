import {renderDensity} from '../../shell/renderQuality.js';
import * as T from 'three';
import {received} from '../../math/lorentzian/spacetimes/cosmicOptics.js';
const vertex=`
attribute vec3 centre; attribute float seed; attribute float light; attribute float angularSize;
uniform float epoch,skyMode,height;varying vec2 uvGalaxy;varying float style,flux;
void main(){
  uvGalaxy=position.xy;style=seed;flux=skyMode>.5?log(1.+130.*max(light,0.))/log(16.):light;
  vec4 view=modelViewMatrix*vec4(centre*epoch,1.);
  vec4 clip=projectionMatrix*view;
  float size=skyMode>.5?angularSize:(5.+8.*seed)*clamp(4./max(.2,-view.z),.45,2.);
  clip.xy+=position.xy*size*2./height*clip.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.);
  gl_Position=light<0.?vec4(3.,3.,3.,1.):clip;
}`;
const galaxy=`
precision highp float;varying vec2 uvGalaxy;varying float style,flux;
void main(){
  float angle=style*41.;vec2 p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*uvGalaxy;
  p.y/=mix(.26,.9,fract(style*7.1));
  float r=length(p),theta=atan(p.y,p.x),type=fract(style*23.7);
  float phase=(type>.73?3.:2.)*theta-(3.8+3.*style)*log(.16+r)+style*12.;
  float ridge=pow(.5+.5*cos(phase),3.);
  float knot=.5+.5*sin(29.*theta+52.*r+19.*style)*sin(61.*r-style);
  float fall=exp(-4.8*r)*(1.-smoothstep(.58,1.,r));
  vec3 old=vec3(1.,.77,.55),young=mix(vec3(.34,.60,.98),vec3(.80,.79,1.),style);
  vec3 c;
  if(type<.23)c=old*(1.35*exp(-9.*r)+.32*fall);
  else{
    float bar=type>.62?exp(-16.*abs(p.y)-5.*abs(p.x))*.26:0.;
    c=mix(vec3(.66,.43,.30),young,ridge)*fall*(.4+1.5*ridge)+young*fall*ridge*knot*.56;
    c+=old*(.65*exp(-12.*r)+bar);
  }
  c+=vec3(1.,.91,.76)*exp(-24.*r);
  gl_FragColor=vec4(c*min(1.8,.5+.8*flux),1.);
}`;
const backdrop=`
varying vec2 coord;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float cloud(vec2 p){return .52*noise2(p)+.28*noise2(p*2.05)+.14*noise2(p*4.15)+.06*noise2(p*8.3);}
uniform vec2 offset;uniform float aspect;
void main(){
  vec2 xy=coord*vec2(aspect,1.)+.12*offset,p=xy*3.;
  float f=cloud(p+5.),band=exp(-4.*abs(xy.y+.36*xy.x+.28*sin(2.1*xy.x)+.75*(f-.5)));
  vec3 c=vec3(.018,.028,.055)+band*vec3(.035,.075,.12)*(.3+2.*f)+pow(f,3.)*band*vec3(.13,.055,.11);
  for(int i=0;i<2;i++){vec2 tile=xy*(i==0?100.:185.);float n=hash(floor(tile));vec2 d=fract(tile)-vec2(hash(floor(tile)+1.),hash(floor(tile)+2.));c+=vec3(.74,.82,.96)*step(.962,n)*exp(-dot(d,d)*90.)*(.2+.45*n);}
  gl_FragColor=vec4(c,1.);
}`;
export function skyCanvas(canvas,onSelect,onMotion){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false}),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.01,700);
  const back=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,depthTest:false,
    uniforms:{offset:{value:new T.Vector2()},aspect:{value:1}},vertexShader:'varying vec2 coord;void main(){coord=position.xy;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:backdrop}));back.frustumCulled=false;back.renderOrder=-10;scene.add(back);
  const meshGeo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:galaxy,uniforms:{epoch:{value:1},skyMode:{value:0},height:{value:600}},depthWrite:false,transparent:true,blending:T.AdditiveBlending});
  const mesh=new T.Mesh(meshGeo,mat);mesh.frustumCulled=false;scene.add(mesh);
  const grid=new T.GridHelper(10,20,0x385867,0x263d4c);grid.material.transparent=true;grid.material.opacity=.38;scene.add(grid);
  const line=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),new T.LineBasicMaterial({color:0xf0bf86}));
  scene.add(line);line.frustumCulled=false;
  const pulse=new T.Mesh(new T.SphereGeometry(.026,12,10),new T.MeshBasicMaterial({color:0xffdda1}));scene.add(pulse);
  const hoop=new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({length:150},(_,i)=>new T.Vector3(Math.cos(i*2*Math.PI/150),0,Math.sin(i*2*Math.PI/150)))),new T.LineBasicMaterial({color:0x6dada9,transparent:true,opacity:.5}));
  scene.add(hoop);
  const label=canvas.parentNode.querySelector('[data-target]'),vec=new T.Vector3();
  let state,rows,lights,centres,angular,lastEpoch,sky,yaw=0,pitch=.26,range=3.3,drag=null,pinch=0;
  const pointers=new Map(),controller=new AbortController(),opts={signal:controller.signal};
  function orbit(dx,dy){yaw-=dx*4;pitch=Math.max(-1.48,Math.min(1.48,pitch+dy*3));onMotion();}
  function zoom(ratio){range=Math.max(.45,Math.min(12,range*ratio));onMotion();}
  function populate(next){
    rows=next;
    if(!centres){
      centres=new Float32Array(3*rows.length);lights=new Float32Array(rows.length);angular=new Float32Array(rows.length);
      meshGeo.setAttribute('centre',new T.InstancedBufferAttribute(centres,3));
      meshGeo.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from(rows,g=>g.seed),1));
      meshGeo.setAttribute('light',new T.InstancedBufferAttribute(lights,1));
      meshGeo.setAttribute('angularSize',new T.InstancedBufferAttribute(angular,1));
      meshGeo.instanceCount=rows.length;
    }
    lastEpoch=null;
  }
  function resized(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=Math.min(renderDensity(window.devicePixelRatio||1),1.55);
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);}
    camera.aspect=w/h;mat.uniforms.height.value=h;back.material.uniforms.aspect.value=w/h;
  }
  function draw(next){
    state=next;const {bg,a,view,target,observer,signalPosition}=state;const optical=view==='observer';
    if(rows!==state.rows)populate(state.rows);
    if(sky!==optical){sky=optical;lastEpoch=null;if(sky){const dir=rows[target].bearing;yaw=Math.atan2(dir[0],dir[2]);pitch=Math.asin(dir[1]);}else{pitch=.26;yaw=0;}}
    resized();
    const look=vec.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    if(sky){camera.position.set(0,0,0);camera.lookAt(look);camera.fov=Math.min(105,Math.max(20,range*19));}
    else{camera.position.copy(look).multiplyScalar(range);camera.lookAt(0,0,0);camera.fov=54;}
    camera.updateProjectionMatrix();camera.updateMatrixWorld();back.material.uniforms.offset.value.set(yaw,pitch);
    if(lastEpoch===null||sky&&lastEpoch!==a){
      const eta=bg.at(a).eta;
      for(let i=0;i<rows.length;i++){
        const g=rows[i],d=sky?8:g.chi;
        for(let j=0;j<3;j++)centres[3*i+j]=g.bearing[j]*d;
        if(i===observer){lights[i]=sky?-1:1.6;continue;}
        if(!sky){lights[i]=.9;continue;}
        const ae=bg.atEta(eta-g.chi);
        if(ae===null){lights[i]=-1;continue;}
        const dm=state.transverse[i],dl=a*a/ae*dm;
        lights[i]=Math.min(2.8,(.3+g.seed)/(.16+dl*dl));
        angular[i]=Math.max(2,Math.min(48,(5+6*g.seed)/Math.max(.02,ae*dm)));
      }
      meshGeo.attributes.centre.needsUpdate=meshGeo.attributes.light.needsUpdate=meshGeo.attributes.angularSize.needsUpdate=true;
    }
    lastEpoch=a;mat.uniforms.epoch.value=sky?1:a;mat.uniforms.skyMode.value=Number(sky);
    grid.visible=!sky&&state.grid;grid.scale.setScalar(a);
    hoop.visible=!sky&&state.horizon;hoop.scale.setScalar(state.horizons.hubble);
    const g=rows[target],end=g.bearing.map(x=>x*g.chi*a);
    line.visible=!sky;line.geometry.attributes.position.setXYZ(1,...end);line.geometry.attributes.position.needsUpdate=true;
    pulse.visible=!sky&&signalPosition!==null;
    if(pulse.visible)pulse.position.fromArray(g.bearing).multiplyScalar(signalPosition*a);
    renderer.render(scene,camera);
    const projected=project(target);label.hidden=!projected||sky&&lights[target]<0;
    if(!label.hidden){label.textContent=g.name+' · '+(sky?'z '+received(bg,a,g.chi).z?.toFixed(2):(g.chi*a*state.lengthUnit).toFixed(2)+' Gpc');
      label.style.left=projected[0]*100+'%';label.style.top=projected[1]*100+'%';}
    canvas.dataset.ready='true';
  }
  function project(i){const g=rows[i],d=sky?8:g.chi*state.a;
    vec.fromArray(g.bearing).multiplyScalar(d).project(camera);
    return Math.abs(vec.x)<1&&Math.abs(vec.y)<1&&vec.z> -1&&vec.z<1?[(vec.x+1)/2,(1-vec.y)/2]:null;}
  function select(x,y){
    if(!state)return;const w=canvas.clientWidth,h=canvas.clientHeight;
    if(pulse.visible){vec.copy(pulse.position).project(camera);if(Math.hypot((x-(vec.x+1)/2)*w,(y-(1-vec.y)/2)*h)<13){onSelect('signal');return;}}
    let best=null,min=19;rows.forEach((g,i)=>{if(lights[i]<0||i===state.observer)return;
      const p=project(i);if(p){const d=Math.hypot((p[0]-x)*w,(p[1]-y)*h);if(d<min){min=d;best=i;}}});if(best!==null)onSelect(best);
  }
  const span=()=>{const [a,b]=[...pointers.values()];return a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):0;};
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);drag=pointers.size===1?[e.clientX,e.clientY]:null;pinch=span();},opts);
  canvas.addEventListener('pointermove',e=>{const prev=pointers.get(e.pointerId);if(!prev)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);const d=span();
    if(d&&pinch)zoom(pinch/d);else orbit((e.clientX-prev[0])/canvas.clientWidth,(e.clientY-prev[1])/canvas.clientHeight);
    pinch=d;if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>4)drag=null;},opts);
  function release(e){pointers.delete(e.pointerId);pinch=span();drag=null;}
  canvas.addEventListener('pointerup',e=>{if(drag){const b=canvas.getBoundingClientRect();select((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height);}release(e);},opts);
  canvas.addEventListener('pointercancel',release,opts);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001));},{...opts,passive:false});
  return {draw,orbit,select,busy:()=>pointers.size>0,dispose(){controller.abort();label.hidden=true;
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});renderer.dispose();renderer.forceContextLoss();}};
}
