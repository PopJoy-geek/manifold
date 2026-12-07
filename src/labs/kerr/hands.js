import {createHandTracker,loadLandmarker} from '../../hand/handTracker.js';
import {createGestureRecognizer} from '../../hand/gestureRecognizer.js';

export function bindHands({video,devices,busy,orbit,zoom,aim,select,status}){
  const recognizer=createGestureRecognizer({reportPinchIntent:true});
  let lease,prior,anchor,pair,held=false;
  function clear(){pair=prior=anchor=null;zoom.reset();held=false;aim(null);recognizer.reset();}
  const tracker=createHandTracker({video,onStatus(code,message){clear();status(code,message);},
    onResults(result,time,aspect){
      if(busy() || !lease){clear();return;}
      const pointers=recognizer.recognize(result,time,aspect);
      if(result.landmarks?.length===2){
        // A pinch already held when the other hand leaves must not select.
        prior=anchor=null;held=true;aim(null);
        const palms=pointers.filter(p=>p.openPalm).sort((a,b)=>a.id-b.id);
        if(palms.length!==2){pair=null;zoom.reset();return;}
        const [a,b]=palms,ids=a.id+':'+b.id;
        const span=Math.hypot((a.palm.x-b.palm.x)*aspect,a.palm.y-b.palm.y);
        if(span<.04){pair=null;zoom.reset();return;}
        if(pair?.ids!==ids){
          pair={ids,span};zoom.handle({kind:'zoom',phase:'begin'});
        }else zoom.handle({kind:'zoom',phase:'move',ratio:span/pair.span});
        return;
      }
      pair=null;zoom.reset();
      const [p]=pointers;
      if(!p){prior=anchor=null;held=false;aim(null);return;}
      if(p.openPalm){
        if(prior?.id===p.id){
          const dx=p.palm.x-prior.palm.x,dy=p.palm.y-prior.palm.y;
          if(Math.hypot(dx*aspect,dy)<.002)return;
          orbit(dx,dy,p.palm,prior.palm);
        }
        prior=p;anchor=null;held=false;aim(null);return;
      }
      prior=null;
      if(p.phase==='pointing' || (!p.pinching && !['closing','unarmed'].includes(p.phase)))anchor=p;
      const target=anchor?.id===p.id && Math.hypot(anchor.x-p.x,anchor.y-p.y)<.08?anchor:p;
      aim(target);
      if(p.pinching && !held)select(target.x,target.y);
      held=p.pinching;
    }},{loadLandmarker:()=>loadLandmarker(2)});
  return {
    start(){if(!lease)lease=devices.acquire(()=>tracker.stop());lease.start(()=>tracker.start());},
    stop(){const old=lease;lease=null;old?.release();clear();},clear
  };
}
