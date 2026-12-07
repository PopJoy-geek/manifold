import {createHandTracker,loadLandmarker} from '../../hand/handTracker.js';
import {createGestureRecognizer} from '../../hand/gestureRecognizer.js';

export function bindHands({video,devices,busy,orbit,aim,select,status}){
  const recognizer=createGestureRecognizer({reportPinchIntent:true});
  let lease,prior,anchor,held=false;
  function clear(){prior=anchor=null;held=false;aim(null);recognizer.reset();}
  const tracker=createHandTracker({video,onStatus(code,message){clear();status(code,message);},
    onResults(result,time,aspect){
      if(busy() || !lease){clear();return;}
      const [p]=recognizer.recognize(result,time,aspect);
      if(!p){prior=anchor=null;held=false;aim(null);return;}
      if(p.openPalm){
        if(prior?.id===p.id)orbit(p.palm.x-prior.palm.x,p.palm.y-prior.palm.y,p.palm,prior.palm);
        prior=p;anchor=null;held=false;aim(null);return;
      }
      prior=null;
      if(p.phase==='pointing' || (!p.pinching && !['closing','unarmed'].includes(p.phase)))anchor=p;
      const target=anchor?.id===p.id && Math.hypot(anchor.x-p.x,anchor.y-p.y)<.08?anchor:p;
      aim(target);
      if(p.pinching && !held)select(target.x,target.y);
      held=p.pinching;
    }},{loadLandmarker:()=>loadLandmarker(1)});
  return {
    start(){if(!lease)lease=devices.acquire(()=>tracker.stop());lease.start(()=>tracker.start());},
    stop(){const old=lease;lease=null;old?.release();clear();},clear
  };
}
