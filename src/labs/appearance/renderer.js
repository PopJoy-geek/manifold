import * as THREE from 'three';
import { vertex, trace, glow, composite } from './shaders.js';
import { columns, rows, maxAngle, radii } from './optics.js';

function skyOrGas({w,h,bytes}) {
  const texture=new THREE.DataTexture(bytes,w,h);
  texture.wrapS=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}
function pass(fragmentShader,values) {
  const uniforms=Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{value}]));
  return new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader,glslVersion:THREE.GLSL3,
    uniforms,depthTest:false,depthWrite:false});
}
export function startRenderer(canvas,state,onStatus,onFrame) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  const world=new THREE.Scene(), camera=new THREE.Camera();
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2));
  mesh.material.dispose();
  mesh.frustumCulled=false; world.add(mesh);
  const target=()=>new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
  const frame=target(), horizontal=target(), blur=target();
  const optics=pass(trace,{paths:null,sky:null,gas:null,distanceM:state.distance,critical:radii.critical,
    sources:null,sourceCount:0,reception:0,angleLimit:maxAngle,resolution:new THREE.Vector2(),annulus:new THREE.Vector2(),inclination:0,azimuth:0,field:0,clockM:0,mode:0});
  const scatter=pass(glow,{source:null,delta:new THREE.Vector2(),extract:true});
  const finish=pass(composite,{source:frame.texture,bloom:blur.texture});
  const u=optics.uniforms;
  const worker=new Worker(new URL('./optics.worker.js',import.meta.url),{type:'module'});
  let atlas=null;
  const empty=new THREE.DataTexture(new Float32Array(4),1,1,THREE.RGBAFormat,THREE.FloatType);
  empty.needsUpdate=true;u.sources.value=empty;
  let busy=false, raf=0, stopped=false, previous=0, activeDistance=0, width=0,height=0;
  let layout=null;
  let dirty=true, reportedDistance=0,capacityExceeded=false;
  let inc=state.inclination, az=state.azimuth, field=state.field;
  function requestTable() {
    if(busy || state.distance===activeDistance) return;
    busy=true;
    worker.postMessage({distance:state.distance,initialize:!u.sky.value});
  }
  function stopWithError() { stopped=true; cancelAnimationFrame(raf); onStatus('error'); }
  worker.onerror=stopWithError;
  renderer.debug.onShaderError=(_gl,_prog,vs,fs)=>{
    console.error(_gl.getShaderInfoLog(vs),_gl.getShaderInfoLog(fs)); stopWithError();
  };
  worker.onmessage=({data})=>{
    if(stopped) return;
    busy=false;
    if(data.sky) { u.sky.value=skyOrGas(data.sky); u.gas.value=skyOrGas(data.disk); }
    u.paths.value?.dispose();
    const map=new THREE.DataTexture(data.table,columns,rows+1,THREE.RGBAFormat,THREE.FloatType);
    map.needsUpdate=true;
    u.paths.value=map; activeDistance=data.distance; dirty=true;
    u.distanceM.value=activeDistance;
    requestTable();
  };
  function draw(material,to) {
    mesh.material=material; renderer.setRenderTarget(to); renderer.render(world,camera);
  }
  function animate(now) {
    if(stopped) return;
    raf=requestAnimationFrame(animate);
    const dt=Math.min(.08,(now-previous)/1000); previous=now;
    requestTable();
    if(!u.paths.value || document.hidden) return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h) return;
    const split=state.motion.view==='compare';
    const orientation=split?(w<600?'stack':'side'):'single';
    if(width!==w || height!==h || layout!==orientation) {
      layout=orientation;canvas.parentElement.dataset.layout=layout;
      width=w; height=h; dirty=true;
      const scale=Math.min(window.devicePixelRatio||1,Math.sqrt(1150000/(w*h)),2);
      renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
      const rw=layout==='side'?Math.floor(canvas.width/2):canvas.width;
      const rh=layout==='stack'?Math.floor(canvas.height/2):canvas.height;
      frame.setSize(rw,rh); horizontal.setSize(Math.max(1,rw>>2),Math.max(1,rh>>2));
      blur.setSize(horizontal.width,horizontal.height); u.resolution.value.set(rw,rh);
    }
    if(state.freezePose){
      state.azimuth=az;state.inclination=inc;state.field=field;state.freezePose=false;
    }
    if(state.orbit && !state.paused) state.azimuth+=dt*.095;
    if(!state.paused) state.time+=dt*2.8;
    const ease=1-Math.exp(-dt*16);
    const moving=inc!==state.inclination || az!==state.azimuth || field!==state.field;
    const approach=(a,b)=>Math.abs(a-b)<.0001 ? b : a+(b-a)*ease;
    inc=approach(inc,state.inclination); az=approach(az,state.azimuth); field=approach(field,state.field);
    const paneWidth=layout==='side'?width/2:width,paneHeight=layout==='stack'?height/2:height;
    const fov=2*Math.atan(Math.tan(THREE.MathUtils.degToRad(field)/2)*Math.max(1,split?paneHeight/paneWidth:1));
    const coordinate=onFrame({distance:activeDistance,inclination:THREE.MathUtils.degToRad(inc),azimuth:az,
      field:fov,width:paneWidth,height:paneHeight,offsetX:layout==='side'?paneWidth:0,offsetY:layout==='stack'?paneHeight:0,diagnosticMode:state.mode,table:u.paths.value.image.data},dt,now);
    if(coordinate?.render && !split){
      if(atlas){if(u.sources.value!==empty)u.sources.value.dispose();u.sources.value=empty;atlas=null;u.sourceCount.value=0;}
      coordinate.render(renderer);dirty=true;
      if(activeDistance!==reportedDistance){canvas.dataset.ready='true';reportedDistance=activeDistance;onStatus('ready',activeDistance);}
      return;
    }
    const nextAtlas=coordinate?.atlas ?? null;
    if(nextAtlas!==atlas){
      if(u.sources.value!==empty)u.sources.value.dispose();
      atlas=nextAtlas;u.sources.value=empty;u.sourceCount.value=0;
      capacityExceeded=false;reportedDistance=0;
      if(atlas?.sources.length){
        if(atlas.height>renderer.capabilities.maxTextureSize || 3*atlas.sources.length+atlas.sources.reduce((sum,s)=>sum+2*s.track.length,0)>2**24){capacityExceeded=true;onStatus('capacity');return;}
        u.sources.value=new THREE.DataTexture(atlas.bytes,atlas.width,atlas.height,THREE.RGBAFormat,THREE.FloatType);
        u.sources.value.needsUpdate=true;u.sourceCount.value=atlas.sources.length;
      }
      dirty=true;
    }
    if(capacityExceeded)return;
    if(coordinate && coordinate.time!==u.reception.value){u.reception.value=coordinate.time;dirty=true;}
    if(!split && state.paused && !dirty && !moving && u.mode.value===state.mode &&
        u.annulus.value.x===state.inner && u.annulus.value.y===state.outer) return;
    dirty=false;
    u.inclination.value=THREE.MathUtils.degToRad(inc); u.azimuth.value=az;
    u.field.value=fov;
    u.annulus.value.set(state.inner,state.outer); u.clockM.value=state.time; u.mode.value=state.mode;
    draw(optics,frame);
    scatter.uniforms.source.value=frame.texture; scatter.uniforms.extract.value=true;
    scatter.uniforms.delta.value.set(2/horizontal.width,0); draw(scatter,horizontal);
    scatter.uniforms.source.value=horizontal.texture; scatter.uniforms.extract.value=false;
    scatter.uniforms.delta.value.set(0,2/blur.height); draw(scatter,blur);
    if(split){
      const w=canvas.width,h=canvas.height;
      const x=layout==='side'?frame.width:0,y=layout==='stack'?h-frame.height:0;
      renderer.setScissorTest(true);
      renderer.setViewport(0,y,frame.width,frame.height);renderer.setScissor(0,y,frame.width,frame.height);
      draw(finish,null);
      renderer.setViewport(x,0,w-x,h-y);renderer.setScissor(x,0,w-x,h-y);
      coordinate.render(renderer);
      renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
    }else draw(finish,null);
    if(!stopped && activeDistance!==reportedDistance){
      canvas.dataset.ready='true'; reportedDistance=activeDistance; onStatus('ready',activeDistance);
    }
  }
  const lose=e=>{e.preventDefault(); stopWithError();};
  canvas.addEventListener('webglcontextlost',lose);
  requestTable(); raf=requestAnimationFrame(animate);
  return ()=>{
    stopped=true; cancelAnimationFrame(raf); worker.terminate();
    canvas.removeEventListener('webglcontextlost',lose);
    for(const item of [u.paths.value,u.sky.value,u.gas.value,mesh.geometry,optics,scatter,finish,frame,horizontal,blur]) item?.dispose();
    if(u.sources.value!==empty)u.sources.value.dispose();empty.dispose();
    renderer.dispose(); renderer.forceContextLoss();
  };
}
