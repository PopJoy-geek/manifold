import { createGestureRecognizer } from '../../hand/gestureRecognizer.js';
import { createHandTracker } from '../../hand/handTracker.js';
import { createViewZoom } from '../../scene/cameraGestures.js';

export function appearanceGestures({ orbit, zoom, cursor, target, select, scrub, moveLaunch, togglePlay, activate, freezeCamera, onState }) {
  let previous=null, grab=null, aim=null, closing=null, pinched=new Set();
  let state='Idle';
  function transition(next){
    if(state===next)return;
    state=next;onState?.(next);
  }
  function release(next='Idle') { transition(next); previous=null; grab=null; aim=null; closing=null; pinched.clear(); zoom.reset(); cursor(null); }
  function update(pointers,hasHand=pointers.length>0) {
    if(!pointers.length) { release(hasHand?'Idle':'TrackingLost'); return; }
    const palms=pointers.filter(p=>p.openPalm).sort((a,b)=>a.id-b.id);
    const pinching=pointers.filter(p=>p.pinching);
    const activePinches=new Set(pinching.map(p=>p.id));
    if(pointers.some(p=>p.phase==='fist')){
      release('CameraPaused');freezeCamera?.();return;
    }
    if(palms.length===2) {
      transition('CameraZoom');
      const [a,b]=palms, key=a.id+':'+b.id, span=Math.hypot(a.palm.x-b.palm.x,a.palm.y-b.palm.y);
      if(previous?.key!==key || previous.span<=.02) {
        previous={key,span}; zoom.handle({kind:'zoom',phase:'begin'});
      }else zoom.handle({kind:'zoom',phase:'move',ratio:span/previous.span});
      grab=null; aim=null; closing=null; pinched=activePinches; cursor(null); return;
    }
    zoom.reset();
    if(pinching.length) {
      const pointer=pinching.find(p=>p.id===grab?.id) ?? pinching[0];
      const hit=target(pointer);
      if(!pinched.has(pointer.id)) {
        const anchored=closing?.id===pointer.id && closing.hit.kind!=='empty' && Math.hypot(closing.hit.x-hit.x,closing.hit.y-hit.y)<=32;
        const start=anchored ? closing.hit : hit;
        grab={id:pointer.id,kind:start.kind,object:start.id};
        if(start.kind==='object') select(start.id,start.ray);
        if(start.kind==='play')togglePlay();
        if(start.kind==='control')activate(start.id);
      }
      if(grab?.id===pointer.id) {
        if(grab.kind==='timeline') scrub(hit.fraction);
        if(grab.kind==='launch')moveLaunch(hit.x,hit.y);
        if(grab.kind==='velocity')moveLaunch(hit.x,hit.y,'velocity');
      }
      transition(({timeline:'TimelineScrub',launch:'EditPosition',velocity:'EditVelocity',control:'ControlPressed',play:'ControlPressed',object:'ObjectSelected'})[grab?.kind] ?? 'Pinch');
      cursor(pointer,hit,grab?.kind ?? 'empty',grab?.object);
      aim=null;closing=null;
      pinched=activePinches; previous=null; return;
    }
    grab=null;pinched=activePinches;
    if(palms.length===1) {
      transition('CameraOrbit');
      const [{id,palm}]=palms;
      if(previous?.key===id) orbit((palm.x-previous.palm.x)*470,(palm.y-previous.palm.y)*320);
      previous={key:id,palm};aim=null;closing=null;cursor(null);return;
    }
    previous=null;
    const pointer=pointers[0],hit=target(pointer);
    transition(hit.kind==='object'?'HoverObject':'Pointing');
    if(pointer.phase==='closing'){
      if(closing?.id!==pointer.id){
        // Closing bends the index finger away from a small object during dwell.
        // Latch the immediately preceding aim for this hand, within fingertip jitter.
        const nearby=aim?.id===pointer.id && Math.hypot(aim.hit.x-hit.x,aim.hit.y-hit.y)<=32;
        closing={id:pointer.id,hit:nearby && aim.hit.kind!=='empty'?aim.hit:hit};
      }
      cursor(pointer,hit,'closing',closing.hit.id);
    }else{
      closing=null;aim=pointer.phase==='unarmed'?null:{id:pointer.id,hit};
      cursor(pointer,hit,pointer.phase==='unarmed'?'unarmed':'aim');
    }
  }
  return { update, release, get state(){return state;} };
}

export function bindAppearanceHands({ root, canvas, science, devices, current, camera, refresh, inputBusy }, services) {
  const abort=new AbortController(), options={signal:abort.signal};
  const recognizer=createGestureRecognizer({reportPinchIntent:true});
  const marker=root.querySelector('.bh-hand-cursor');
  const zoom=createViewZoom(()=>camera.field, field=>{
    camera.field=Math.max(17,Math.min(62,field));refresh();return camera.field;
  });
  let lease, disposed=false, previousStatus;
  const play=root.querySelector('[data-science-action=play]');
  const reach=fraction=>Math.min(1,Math.max(0,(fraction-.06)/.88));
  const gestures=appearanceGestures({
    onState:science.gestureState,
    activate:science.gestureCommand,
    freezeCamera(){camera.freezePose=true;if(camera.orbit){camera.orbit=false;refresh();}},
    orbit(dx,dy){
      camera.azimuth-=.007*Math.max(-40,Math.min(40,dx));
      camera.inclination=Math.max(2,Math.min(86,camera.inclination+.22*Math.max(-40,Math.min(40,dy))));
      refresh();
    },
    zoom,
    target(pointer) {
      const plot=canvas.getBoundingClientRect(), bar=science.slider.getBoundingClientRect();
      const button=play.getBoundingClientRect();
      const bottom=Math.max(plot.bottom,bar.bottom,button.bottom);
      const x=plot.left+reach(pointer.x)*plot.width, y=plot.top+reach(pointer.y)*(bottom-plot.top);
      const control=document.elementFromPoint(x,y)?.closest('[data-hand-command]');
      if(control && root.contains(control))return {x,y,fraction:bar.width?Math.max(0,Math.min(1,(x-bar.left)/bar.width)):0,
        kind:control.disabled?'empty':'control',id:control.dataset.handCommand};
      const overPlay=!play.disabled && x>=button.left-3 && x<=button.right+3 && y>=button.top-3 && y<=button.bottom+3;
      const overBar=!science.slider.disabled && bar.width && Math.abs(y-(bar.top+bar.height/2))<=18+bar.height/2 && x>=bar.left-14 && x<=bar.right+14;
      const fraction=bar.width ? Math.max(0,Math.min(1,(x-bar.left)/bar.width)) : 0;
      const picked=y<=plot.bottom && !overPlay && !overBar ? science.handPick(x,y) : null;
      const kind=overPlay?'play':overBar?'timeline':['launch','velocity'].includes(picked?.id)?picked.id:picked?'object':'empty';
      return {x,y,fraction,kind,...picked};
    },
    cursor(pointer,hit,phase,object) {
      marker.hidden=!pointer;
      science.hover(object ?? hit?.id ?? null);
      if(!pointer){science.handFeedback(null);return;}
      marker.style.left=hit.x+'px';marker.style.top=hit.y+'px';
      marker.classList.toggle('bh-hand-target',hit.kind!=='empty');
      marker.classList.toggle('bh-pinched',pointer.pinching);
      science.handFeedback(phase==='aim'?'aim-'+hit.kind:phase,object ?? hit.id);
    },
    togglePlay:()=>play.click(),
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
      report(result.landmarks?.length?'active':'lost');
      gestures.update(pointers,Boolean(result.landmarks?.length));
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
