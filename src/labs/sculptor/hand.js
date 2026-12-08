import {createPalmZoom} from '../../hand/palmZoom.js';
import {createHandTracker} from '../../hand/handTracker.js';
import {createGestureRecognizer} from '../../hand/gestureRecognizer.js';

// Monocular relative range from the projected palm width. Recalibrate at each grab.
export function handInput(actions){
  const recognizer=createGestureRecognizer({reportPinchIntent:true});
  const palmZoom=createPalmZoom(actions.zoom);
  let twoHands=false;
  let grab=null,previous=null,aim=null,attempted=null;
  function release(){if(grab)actions.end();grab=null;attempted=null;}
  function clear(){palmZoom.reset();twoHands=false;release();previous=aim=null;actions.cursor(null);recognizer.reset();}
  function update(result,time,aspect){
    const count=result.landmarks?.length;
    if(actions.busy()||!count){clear();return;}
    if(count===2){
      release();previous=aim=null;actions.cursor(null);
      twoHands=true;
      palmZoom.update(recognizer.recognize(result,time,aspect),aspect);
      return;
    }
    // A remaining closed hand must open again before it can start a stroke.
    if(twoHands)clear();
    const [p]=recognizer.recognize(result,time,aspect);
    if(!p){release();previous=aim=null;actions.cursor(null);return;}
    actions.cursor(p);
    if(grab&&grab.id!==p.id)release();
    if(p.pinching){
      const h=result.landmarks[0],span=Math.hypot((h[5].x-h[17].x)*aspect,h[5].y-h[17].y);
      if(!grab){if(attempted===p.id)return;attempted=p.id;const anchor=aim?.id===p.id&&Math.hypot((aim.x-p.x)*aspect,aim.y-p.y)<.08?aim:p;
        if(actions.begin(anchor))grab={id:p.id,span,y:p.y,depth:0,last:time};}
      else {
        const raw=actions.screenDepth()?(grab.y-p.y)*5:3.2*Math.log(span/grab.span);
        const target=Math.abs(raw)<.035?0:raw-Math.sign(raw)*.035;
        grab.depth+=(1-Math.exp(-(time-grab.last)/85))*(target-grab.depth);grab.last=time;
        actions.move(grab.depth);
      }
      previous=null;return;
    }
    release();
    if(p.phase==='aim'&&!p.openPalm)aim=p;
    if(p.openPalm)aim=null;
    if(p.openPalm&&previous?.id===p.id)actions.orbit(p.palm.x-previous.palm.x,p.palm.y-previous.palm.y,aspect);
    previous=p.openPalm?p:null;
  }
  return {update,clear};
}
export function cameraInput(video,devices,actions,onStatus){
  const input=handInput(actions);let lease=null;
  const tracker=createHandTracker({video,onResults:input.update,onStatus:(code,msg)=>{input.clear();onStatus(code,msg);}});
  return {start(){if(!lease)lease=devices.acquire(()=>tracker.stop());return lease.start(()=>tracker.start());},
    stop(){lease?.release();lease=null;input.clear();},clear:input.clear};
}
