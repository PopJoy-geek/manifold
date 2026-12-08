import {renderDensity} from '../../shell/renderQuality.js';
import {fieldSpan} from './cameraPlane.js';
import fragment from './optics.frag?raw';
import {isco} from '../../math/lorentzian/spacetimes/kerr.js';

const vertex='#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
export function opticalRenderer(canvas,settings,onReady,onError){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true});
  if(!gl)throw new Error('WebGL 2 unavailable');
  const program=gl.createProgram(),textures=[],shaders=[];
  const [maxWidth,maxHeight]=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  function compile(type,source){
    const shader=gl.createShader(type);shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  let frame=0,settle=0,worker,loaded=false;
  function dispose(){
    cancelAnimationFrame(frame);clearTimeout(settle);worker?.terminate();
    textures.forEach(t=>gl.deleteTexture(t));shaders.forEach(s=>gl.deleteShader(s));gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  try{
    compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=Object.fromEntries('resolution spin inclination azimuth field innerEdge outerEdge emissivity sense mode disk material stars'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
    function texture(unit,key,img){
      const tex=gl.createTexture();textures.push(tex);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,img.w,img.h,0,gl.RGBA,gl.UNSIGNED_BYTE,img.bytes);gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1i(loc[key],unit);
    }
    function draw(scale){
      if(canvas.hidden || !canvas.clientWidth || !canvas.clientHeight)return;
      const s=settings(),w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale));
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      gl.viewport(0,0,w,h);gl.uniform2f(loc.resolution,w,h);
      const innerEdge=isco(1,s.chi,s.retro)+s.offset;
      const vals={spin:s.chi,inclination:s.inclination*Math.PI/180,azimuth:s.azimuth,
        field:2*Math.atan(Math.tan(s.field*Math.PI/360)*h/fieldSpan(w,h,s.view)),
        innerEdge,outerEdge:s.outer,emissivity:s.emissivity,sense:(s.chi<0?-1:1)*(s.retro?-1:1)};
      for(const [key,value] of Object.entries(vals))gl.uniform1f(loc[key],value);
      gl.uniform1i(loc.mode,s.mode);gl.uniform1i(loc.disk,s.disk);
      gl.drawArrays(gl.TRIANGLES,0,3);onReady(w,h);
    }
    function update(){
      if(!loaded || canvas.hidden)return;
      cancelAnimationFrame(frame);clearTimeout(settle);
      frame=requestAnimationFrame(()=>{
        const w=canvas.clientWidth,h=canvas.clientHeight;
        if(!w || !h)return;
        // Trace close to CSS resolution during motion. Refine once at rest,
        // including Retina pixels, with a 4K pixel budget for large displays.
        const full=Math.min(renderDensity(Math.max(1.25,devicePixelRatio)),Math.sqrt(8294400/(w*h)),maxWidth/w,maxHeight/h);
        const moving=Math.min(.90,Math.sqrt(600000/(w*h)),full);
        draw(moving);
        settle=setTimeout(()=>{frame=requestAnimationFrame(()=>draw(full));},120);
      });
    }
    worker=new Worker(new URL('./assets.worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{texture(0,'stars',data.sky);texture(1,'material',data.disk);worker.terminate();loaded=true;update();};
    worker.onerror=event=>onError(event.message);
    return {update,dispose};
  }catch(error){dispose();throw error;}
}
