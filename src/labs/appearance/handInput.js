import { createGestureRecognizer } from '../../hand/gestureRecognizer.js';
import { createHandTracker } from '../../hand/handTracker.js';
import { createViewZoom } from '../../scene/cameraGestures.js';

export function appearanceGestures({ orbit, zoom, cursor, target, select, scrub, moveLaunch }) {
  let previous=null, grab=null, pinched=new Set();
  function release() { previous=null; grab=null; pinched.clear(); zoom.reset(); cursor(null); }
  function update(pointers) {
    if(!pointers.length) { release(); return; }
    const palms=pointers.filter(p=>p.openPalm).sort((a,b)=>a.id-b.id);
    const pinching=pointers.filter(p=>p.pinching);
    const activePinches=new Set(pinching.map(p=>p.id));
    if(palms.length===2) {
      const [a,b]=palms, key=a.id+':'+b.id, span=Math.hypot(a.palm.x-b.palm.x,a.palm.y-b.palm.y);
      if(previous?.key!==key || previous.span<=.02) {
        previous={key,span}; zoom.handle({kind:'zoom',phase:'begin'});
      }else zoom.handle({kind:'zoom',phase:'move',ratio:span/previous.span});
      grab=null; pinched=activePinches; cursor(null); return;
    }
    zoom.reset();
    if(pinching.length) {
      const pointer=pinching.find(p=>p.id===grab?.id) ?? pinching[0];
      const hit=target(pointer);
      cursor(pointer,hit);
      if(!pinched.has(pointer.id)) {
        grab={id:pointer.id,kind:hit.kind};
        if(hit.kind==='object') select(hit.id);
      }
      if(grab?.id===pointer.id) {
        if(grab.kind==='timeline') scrub(hit.fraction);
        if(grab.kind==='launch') moveLaunch(hit.x,hit.y);
      }
      pinched=activePinches; previous=null; return;
    }
    grab=null;pinched=activePinches;
    if(palms.length===1) {
      const [{id,palm}]=palms;
      if(previous?.key===id) orbit((palm.x-previous.palm.x)*470,(palm.y-previous.palm.y)*320);
      previous={key:id,palm};cursor(null);return;
    }
    previous=null;
    cursor(pointers[0],target(pointers[0]));
  }
  return { update, release };
}

export function bindAppearanceHands({ root, canvas, science, devices, current, camera, refresh, inputBusy }, services) {
  const abort=new AbortController(), options={signal:abort.signal};
  const recognizer=createGestureRecognizer();
  const marker=root.querySelector('.bh-hand-cursor');
  const zoom=createViewZoom(()=>camera.field, field=>{
    camera.field=Math.max(17,Math.min(62,field));refresh();return camera.field;
  });
  let lease, disposed=false, previousStatus;
  const gestures=appearanceGestures({
    orbit(dx,dy){
      camera.azimuth-=.007*Math.max(-40,Math.min(40,dx));
      camera.inclination=Math.max(2,Math.min(86,camera.inclination+.22*Math.max(-40,Math.min(40,dy))));
      refresh();
    },
    zoom,
    target(pointer) {
      const plot=canvas.getBoundingClientRect(), bar=science.slider.getBoundingClientRect();
      const end=bar.height ? bar.bottom : plot.bottom;
      const x=plot.left+pointer.x*plot.width, y=plot.top+pointer.y*(end-plot.top);
      const id=y<=plot.bottom ? science.pick(x,y) : null;
      const fraction=bar.width ? Math.max(0,Math.min(1,(x-bar.left)/bar.width)) : 0;
      return { x,y, id, fraction, kind:id==='launch'?'launch':id?'object':
        bar.width && y>=bar.top-18 && x>=bar.left-14 && x<=bar.right+14 ? 'timeline':'empty' };
    },
    cursor(pointer,hit) {
      marker.hidden=!pointer;
      science.hover(hit?.id ?? null);
      if(pointer){marker.style.left=hit.x+'px'; marker.style.top=hit.y+'px'; marker.classList.toggle('bh-hand-target',hit.kind!=='empty');}
    },
    select:science.select, scrub:science.scrub, moveLaunch:science.moveLaunch
  });
  const report=(code,message)=>{
    if(code===previousStatus && !message)return;
    previousStatus=code;
    if(!disposed && current()) science.status(code,message);
  };
  const tracker=createHandTracker({
    video:root.querySelector('.bh-science video'),
    onStatus(code,message) { recognizer.reset();gestures.release();report(code,message); },
    onResults(result,time,aspect) {
      if(disposed || !current() || !lease || inputBusy()){
        recognizer.reset();gestures.release();return;
      }
      const pointers=recognizer.recognize(result,time,aspect);
      report(pointers.length?'active':'lost');
      gestures.update(pointers);
    }
  },services);
  function stop() {
    const previous=lease;lease=null;
    previous?.release();
    recognizer.reset();gestures.release();
  }
  function start() {
    if(disposed)return;
    if(lease){if(previousStatus==='error') lease.start(()=>tracker.start());return;}
    lease=devices.acquire(()=>tracker.stop());lease.start(()=>tracker.start());
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();},options);
  window.addEventListener('pagehide',stop,options);
  return {
    start,stop,
    suspend(){recognizer.reset();gestures.release();},
    dispose(){disposed=true;abort.abort();stop();}
  };
}
