import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {inks} from './diagram.js';
import {projectionCache,radialImage} from './cinematicModel.js';
import fragmentShader from './cinematic.frag?raw';

const ns='http://www.w3.org/2000/svg';
function svgNode(parent,name,attributes){
  const node=document.createElementNS(ns,name);
  for(const [key,v] of Object.entries(attributes))node.setAttribute(key,v);
  parent.append(node);
  return node;
}
const home=[2.1,-4.55,1.7];
const vertexShader='void main(){gl_Position=vec4(position.xy,0.,1.);}';

// One sky per laboratory visit. Only the active view owns a GPU texture.
export function createSky(){
  let sky=null,worker;
  function cancel(){worker?.terminate();worker=null;}
  return {
    load(ready,fail){
      if(sky){ready(sky);return;}
      worker=new Worker(new URL('./sky.worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{sky=data;cancel();ready(sky);};
      worker.onerror=e=>{cancel();fail(e.message);};
    },cancel,dispose(){cancel();sky=null;}
  };
}

export function cinematic(pane,{sky,select,selectTarget,settings,translate,error}){
  const canvas=document.createElement('canvas');
  const svg=pane.querySelector('svg'), caption=pane.querySelector('[data-cinema-caption]');
  pane.prepend(canvas);
  const abort=new AbortController(), opts={signal:abort.signal};
  const camera=new THREE.PerspectiveCamera(38,1,.02,100);
  camera.up.set(0,0,1);
  camera.position.fromArray(settings.position??home);
  const controls=new OrbitControls(camera,svg);
  controls.enableDamping=false;controls.enablePan=false;
  controls.minDistance=2.5;controls.maxDistance=18;
  controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;controls.update();
  const scene=new THREE.Scene(), screenCamera=new THREE.Camera(), world=new THREE.Vector3();
  const cached=projectionCache(), layers=new Map(), pointHits=[];
  const boundary=svgNode(svg,'circle',{class:'wh-horizon-circle',fill:'none','stroke-dasharray':'4 6'});
  const horizonLabel=svgNode(svg,'text',{class:'wh-shell-label','text-anchor':'middle'});
  horizonLabel.textContent='r = 2M';
  const uniforms={viewport:{value:new THREE.Vector2()},cameraBasis:{value:new THREE.Matrix3()},eye:{value:camera.position},
    tanFov:{value:Math.tan(camera.fov*Math.PI/360)},activeRadius:{value:1},previousRadius:{value:1},
    flow:{value:0},hasTrack:{value:0},sky:{value:null},skyReady:{value:0}};
  let renderer,mesh,texture,state,tracksRef,width=0,height=0,pathsDirty=true,disposed=false;
  const project=xyz=>{
    world.fromArray(xyz).project(camera);
    return {x:(world.x+1)*width/2,y:(1-world.y)*height/2,visible:world.z>=-1 && world.z<=1};
  };
  function makeLayer(key,color){
    const path=svgNode(svg,'path',{stroke:color,fill:'none','stroke-width':1.6,'stroke-linecap':'round'});
    const tail=svgNode(svg,'path',{stroke:color,fill:'none','stroke-width':3,'stroke-linecap':'round',opacity:.8});
    const marker=svgNode(svg,'g',{'data-object':key});
    svgNode(marker,'circle',{r:10,fill:color,opacity:.17});
    svgNode(marker,'circle',{r:4.3,fill:color,stroke:'#fff','stroke-width':1.1});
    const name=svgNode(marker,'text',{x:10,y:-10,class:'wh-cinema-name'});
    const layer={path,tail,marker,name,picks:[]};layers.set(key,layer);return layer;
  }
  function rebuild(){
    for(const l of layers.values()){l.path.remove();l.tail.remove();l.marker.remove();}
    layers.clear();
    for(const track of state.tracks)makeLayer(track.key,inks[track.ink??track.key]);
    for(const event of state.events)makeLayer(event.key,event.color);
    // Keep all live markers above trajectory lines.
    for(const layer of layers.values())svg.append(layer.marker);
    pathsDirty=true;
  }
  function draw(){
    if(disposed||!state||width<=0||height<=0)return;
    const {m,tracks,events,selected,overlay,focus,mode,captionText}=state;
    camera.updateMatrixWorld();
    uniforms.cameraBasis.value.setFromMatrix4(camera.matrixWorld);
    const focal=height/(2*uniforms.tanFov.value),dist=camera.position.length();
    boundary.setAttribute('cx',width/2);boundary.setAttribute('cy',height/2);
    const apparent=focal/Math.sqrt(dist*dist-1);
    boundary.setAttribute('r',apparent);boundary.style.display=overlay?'':'none';
    horizonLabel.setAttribute('x',width/2);horizonLabel.setAttribute('y',height/2+apparent+13);
    horizonLabel.style.display=overlay?'':'none';
    const active=tracks.find(t=>t.key===selected);
    const following=active && focus===active.current.q;
    const highlighted=following?cached(active.current,m):radialImage(focus,m);
    uniforms.activeRadius.value=highlighted.radius;
    uniforms.previousRadius.value=following?cached(active.samples[Math.max(0,active.index-7)],m).radius:highlighted.radius;
    uniforms.flow.value=highlighted.speed;uniforms.hasTrack.value=following?1:0;
    renderer?.render(scene,screenCamera);
    pointHits.length=0;
    function marker(key,image,name,index,hot){
      const layer=layers.get(key),p=project(image.position),g=layer.marker;
      const onScreen=p.visible && p.x>=8 && p.x<=width-8 && p.y>=8 && p.y<=height-8;
      if(!onScreen && hot){
        // An arbitrary diagram event can be beyond the camera framing.
        const dx=(p.x-width/2)*(p.visible?1:-1),dy=(p.y-height/2)*(p.visible?1:-1);
        const factor=Math.min((width/2-10)/Math.max(1,Math.abs(dx)),(height/2-10)/Math.max(1,Math.abs(dy)));
        p.x=width/2+dx*factor;p.y=height/2+dy*factor;
      }
      g.style.display=onScreen||hot?'':'none';
      g.setAttribute('transform','translate('+p.x+' '+p.y+')');
      g.dataset.radius=image.r;g.dataset.index=index??'';g.dataset.sampleRegion=image.region;
      layer.name.setAttribute('text-anchor',p.x>width*.7?'end':'start');
      layer.name.setAttribute('x',p.x>width*.7?-9:9);
      layer.name.textContent=overlay&&hot?(onScreen?name:translate('outsideFrame')+' · '+name):'';
      if(p.visible)pointHits.push({key,index,...p,hot});
    }
    for(const t of tracks){
      const l=layers.get(t.key);
      if(pathsDirty){
        l.picks=t.samples.map(sample=>project(cached(sample,m).position));
        let visible=false;
        const d=l.picks.map(p=>{
          if(!p.visible){visible=false;return '';}
          const cmd=visible?'L':'M';visible=true;
          return cmd+p.x.toFixed(2)+' '+p.y.toFixed(2);
        }).join(' ');
        l.path.setAttribute('d',d);
      }
      l.path.style.display=overlay?'':'none';
      l.path.setAttribute('opacity',t.key===selected ? .75 : .40);
      const head=l.picks[t.index],past=l.picks[Math.max(0,t.index-Math.max(1,Math.round(t.samples.length*.055)))];
      l.tail.style.display=head.visible&&past.visible?'':'none';
      l.tail.setAttribute('d','M'+past.x+' '+past.y+' L'+head.x+' '+head.y);
      marker(t.key,cached(t.current,m),translate(t.key),t.index,following&&selected===t.key);
    }
    for(const e of events)marker(e.key,radialImage(e.point,m),e.label,undefined,e.hot);
    caption.textContent=captionText;
    pane.dataset.experiment=mode;pane.dataset.focus=focus.slice(0,2).join(',');
    pane.dataset.radius=highlighted.r;pane.dataset.focusRegion=highlighted.region;
    pathsDirty=false;
  }
  function resize(){
    width=pane.clientWidth;height=pane.clientHeight;
    if(!width||!height)return;
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const pixelRatio=Math.min(devicePixelRatio,1.6,Math.sqrt(1200000/(width*height)));
    const w=Math.max(1,Math.round(width*pixelRatio)),h=Math.max(1,Math.round(height*pixelRatio));
    renderer?.setSize(w,h,false);uniforms.viewport.value.set(w,h);
    svg.setAttribute('viewBox','0 0 '+width+' '+height);pathsDirty=true;draw();
  }
  try{
    renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'default'});
    mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false}));
    mesh.frustumCulled=false;scene.add(mesh);
    sky.load(img=>{
      if(disposed)return;
      texture=new THREE.DataTexture(img.bytes,img.w,img.h,THREE.RGBAFormat);
      texture.wrapS=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;
      texture.minFilter=THREE.LinearMipMapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
      uniforms.sky.value=texture;uniforms.skyReady.value=1;draw();
    },error);
  }catch(e){error(e.message);}
  function cameraChanged(){settings.position=camera.position.toArray();pathsDirty=true;draw();}
  controls.addEventListener('change',cameraChanged);
  const observer=new ResizeObserver(resize);observer.observe(pane);
  const pointers=new Set();let tap=null;
  svg.addEventListener('pointerdown',e=>{
    pointers.add(e.pointerId);tap=pointers.size===1?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  },opts);
  svg.addEventListener('pointermove',e=>{
    if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>4)tap=null;
  },opts);
  svg.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);tap=null;},opts);
  svg.addEventListener('pointerup',e=>{
    pointers.delete(e.pointerId);
    if(tap?.id!==e.pointerId)return;
    tap=null;
    const box=svg.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    const distance=p=>Math.hypot(p.x-x,p.y-y);
    const hit=pointHits.filter(p=>distance(p)<14).sort((a,b)=>distance(a)-distance(b)||Number(b.hot)-Number(a.hot))[0];
    if(hit){
      if(hit.index!==undefined)select({key:hit.key,index:hit.index});
      else if(state.mode==='causal')selectTarget(hit.key);
      return;
    }
    if(!state.overlay)return;
    let best=null,limit=8;
    for(const t of state.tracks)layers.get(t.key).picks.forEach((p,index)=>{
      const d=distance(p);if(p.visible&&d<limit){limit=d;best={key:t.key,index};}
    });
    if(best)select(best);
  },opts);
  resize();
  return {
    update(next){
      const changed=tracksRef!==next.source || !state || next.events.map(e=>e.key).join()!==state.events.map(e=>e.key).join();
      state=next;tracksRef=next.source;if(changed)rebuild();draw();
    },
    zoom(factor){
      const d=THREE.MathUtils.clamp(camera.position.length()/factor,controls.minDistance,controls.maxDistance);
      camera.position.setLength(d);controls.update();
    },
    reset(){camera.position.fromArray(home);controls.update();},
    dispose(){
      disposed=true;observer.disconnect();abort.abort();controls.removeEventListener('change',cameraChanged);
      for(const id of pointers)if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
      controls.dispose();sky.cancel();texture?.dispose();mesh?.geometry.dispose();mesh?.material.dispose();
      renderer?.dispose();renderer?.forceContextLoss();canvas.remove();svg.replaceChildren();caption.textContent='';
      for(const k of ['focus','radius','focusRegion','experiment'])delete pane.dataset[k];
    }
  };
}
