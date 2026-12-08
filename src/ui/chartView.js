import { createViewZoom } from '../scene/cameraGestures.js';
import { VECTOR_DISPLAY_SCALE } from '../scene/tangentView.js';
import { forwardJacobian, inverseJacobian, sphericalToStereographic, stereographicToSpherical } from '../math/coordinates.js';
import { spherePosition, tangentComponents, tangentVelocity } from '../math/sphere.js';
import { transformVector } from '../math/tensor.js';

export function splitStereographicPath(positions, radius, { singularMargin = 1e-6, maxJump = 20 * radius } = {}) {
  const runs = [];
  let current = [];
  const flush = () => {
    if (current.length) runs.push(current);
    current = [];
  };
  for (const position of positions) {
    const theta = Math.acos(Math.max(-1, Math.min(1, position[2] / radius)));
    if (!Number.isFinite(theta) || theta <= singularMargin || theta >= Math.PI - singularMargin) {
      flush();
      continue;
    }
    const phi = Math.atan2(position[1], position[0]);
    const coordinates = sphericalToStereographic(radius, theta, phi);
    if (!coordinates.every(Number.isFinite)) {
      flush();
      continue;
    }
    if (current.length && Math.hypot(
      coordinates[0] - current.at(-1)[0],
      coordinates[1] - current.at(-1)[1],
    ) > maxJump) flush();
    current.push(coordinates);
  }
  flush();
  return runs;
}

// Canvas is only a view of the shared mathematical samples. Edits return to
// central state through inverse coordinates/Jacobians in the store.
export function bindChartView(root,store,getCoordinates,getModel=null) {
  const panel=root.querySelector('[data-chart-panel]'),canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d');
  const note=panel.querySelector('[data-chart-note]');
  let width=0,height=0,frame=0,halfSpan=3*store.getState().geometry.radius,center=[0,0],drag=null,handDrag=null;
  let lastCoordinates, lastDisplay, lastView, lastRadius;
  let pointerFrame=0, pendingPointer=null;
  const abort=new AbortController(), options={signal:abort.signal};
  function dimensions(){return {scale:Math.max(1,Math.min(width,height)-100)/(2*halfSpan),cx:width/2,cy:height/2};}
  function screen([u,v]){const {scale,cx,cy}=dimensions();return [cx+(u-center[0])*scale,cy-(v-center[1])*scale];}
  function world(x,y){const {scale,cx,cy}=dimensions();return [center[0]+(x-cx)/scale,center[1]-(y-cy)/scale];}
  const number=x=>Math.abs(x)>=1e4||Math.abs(x)>0&&Math.abs(x)<.001?x.toExponential(1):String(Number(x.toPrecision(3)));
  function invalidate(){if(!frame)frame=requestAnimationFrame(draw);}
  function draw(){
    frame=0;if(panel.hidden||!width||!height||!ctx)return;
    const state=store.getState(),c=getCoordinates(state),model=getModel?.(state);
    ctx.clearRect(0,0,width,height);ctx.fillStyle='#0c1825';ctx.fillRect(0,0,width,height);
    const raw=halfSpan/3, power=10**Math.floor(Math.log10(raw)), step=[1,2,5,10].find(x=>x*power>=raw)*power;
    const xmin=world(0,0)[0],xmax=world(width,0)[0],ymin=world(0,height)[1],ymax=world(0,0)[1];
    ctx.font='11px system-ui';ctx.lineWidth=1;
    if(state.display.grid)for(const axis of [0,1]){
      const low=axis===0?xmin:ymin, high=axis===0?xmax:ymax;
      for(let i=Math.ceil(low/step);i<=Math.floor(high/step)&&i-Math.ceil(low/step)<100;i++){
        const value=i*step,p=axis===0?screen([value,0])[0]:screen([0,value])[1];
        ctx.strokeStyle=i===0?'#6b9da9':'#233e50';ctx.beginPath();
        if(axis===0){ctx.moveTo(p,0);ctx.lineTo(p,height);}else{ctx.moveTo(0,p);ctx.lineTo(width,p);}ctx.stroke();
        ctx.fillStyle='#9cb4c6';if(axis===0)ctx.fillText(number(value),p+3,height-45);else ctx.fillText(number(value),5,p-3);
      }
    }
    if(state.display.axes){
      const origin=screen([0,0]);
      ctx.strokeStyle='#6b9da9';ctx.beginPath();ctx.moveTo(origin[0],0);ctx.lineTo(origin[0],height);ctx.moveTo(0,origin[1]);ctx.lineTo(width,origin[1]);ctx.stroke();
      ctx.fillStyle='#c4e8af';ctx.fillText('u',width-20,Math.max(48,Math.min(height-50,origin[1]-6)));ctx.fillText('v',Math.max(8,Math.min(width-20,origin[0]+8)),48);
    }
    if(c){
      let splitPath = false;
      if(state.display.geodesic&&c.samples.length>1){ctx.strokeStyle='#a3f2b9';ctx.lineWidth=2;ctx.beginPath();c.samples.forEach((sample,i)=>{const p=screen(sample.coordinates);if(i)ctx.lineTo(...p);else ctx.moveTo(...p);});ctx.stroke();}
      const p=screen(c.uv);
      if(state.display.tangentVector){
        const end=screen(c.uv.map((x,i)=>x+VECTOR_DISPLAY_SCALE*c.vector[i]));
        ctx.strokeStyle='#ffa75b';ctx.fillStyle='#ffa75b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...end);ctx.stroke();
        if(Math.hypot(...end.map((x,i)=>x-p[i]))>1){const a=Math.atan2(end[1]-p[1],end[0]-p[0]);ctx.beginPath();ctx.moveTo(...end);ctx.lineTo(end[0]-10*Math.cos(a-.4),end[1]-10*Math.sin(a-.4));ctx.lineTo(end[0]-10*Math.cos(a+.4),end[1]-10*Math.sin(a+.4));ctx.fill();}
        ctx.beginPath();ctx.arc(...end,5,0,2*Math.PI);ctx.fill();
      }
      if(model?.parallelTransport&&state.display.parallel){
        const field=model.parallelTransport.samples,stride=Math.max(1,Math.ceil(field.length/36));
        const transportRuns=splitStereographicPath(field.map(sample=>sample.position),state.geometry.radius);
        splitPath ||= transportRuns.length>1;
        ctx.strokeStyle='#d3a6ff';ctx.fillStyle='#f0c8ff';ctx.lineWidth=1.5;
        field.forEach((sample,index)=>{
          if(index!==0&&index!==field.length-1&&index%stride!==0)return;
          const theta=Math.acos(Math.max(-1,Math.min(1,sample.position[2]/state.geometry.radius)));
          if(theta<=1e-6||theta>=Math.PI-1e-6)return;
          const phi=Math.atan2(sample.position[1],sample.position[0]);
          const coordinates=sphericalToStereographic(state.geometry.radius,theta,phi);
          const sphericalVector=tangentComponents(state.geometry.radius,theta,phi,sample.vector);
          const local=transformVector(forwardJacobian(state.geometry.radius,theta,phi),sphericalVector);
          const origin=screen(coordinates);
          const end=screen(coordinates.map((value,i)=>value+VECTOR_DISPLAY_SCALE*local[i]));
          ctx.beginPath();ctx.moveTo(...origin);ctx.lineTo(...end);ctx.stroke();
          ctx.beginPath();ctx.arc(...end,2.5,0,2*Math.PI);ctx.fill();
        });
        for(const run of transportRuns.filter(run=>run.length>1)){
          ctx.strokeStyle='#b88be7';ctx.globalAlpha=.48;ctx.lineWidth=1.5;ctx.beginPath();
          run.forEach((coordinates,index)=>{const point=screen(coordinates);if(index)ctx.lineTo(...point);else ctx.moveTo(...point);});
          ctx.stroke();ctx.globalAlpha=1;
        }
      }
      if(state.display.drawnPath&&state.drawnPath.points.length>1){
        const runs=splitStereographicPath(state.drawnPath.points,state.geometry.radius);
        splitPath ||= runs.length>1;
        ctx.strokeStyle='#ffd37a';ctx.lineWidth=2;
        for(const run of runs.filter(run=>run.length>1)){
          ctx.beginPath();
          run.forEach((coordinates,index)=>{const point=screen(coordinates);if(index)ctx.lineTo(...point);else ctx.moveTo(...point);});
          ctx.stroke();
        }
      }
      ctx.fillStyle='#ffce80';ctx.beginPath();ctx.arc(...p,6,0,2*Math.PI);ctx.fill();ctx.fillText('P',p[0]+10,p[1]-10);
      const outside=p[0]<0||p[0]>width||p[1]<0||p[1]>height;
      note.textContent=`${outside?'P is outside this window — use Fit chart. ':''}${splitPath?'Chart segments crossing the north-pole singularity are split; no false connecting line is drawn. ':''}Same accepted curve · u,v units · arrow = 0.6 V′. Wheel: zoom; drag background: pan.`;
    }else note.textContent='Select P on either view. North pole is at infinity. No physical hole in the sphere.';
  }
  function fit(){const c=getCoordinates(store.getState()),r=store.getState().geometry.radius;center=[0,0];halfSpan=c?Math.max(r*1.5,...c.samples.map(p=>Math.max(...p.coordinates.map(Math.abs))*1.15)):3*r;invalidate();}
  function apply(kind,x,y,source='pointer'){const uv=world(x,y),state=store.getState();if(kind==='vector'){
    const c=getCoordinates(state);if(c)store.dispatch({type:'vector/stereographic',source,uDot:(uv[0]-c.uv[0])/VECTOR_DISPLAY_SCALE,vDot:(uv[1]-c.uv[1])/VECTOR_DISPLAY_SCALE});
  }else if(kind==='transport'){
    const c=getCoordinates(state),model=getModel?.(state);if(!c||!model||model.speed<1e-12)return;
    const chartVector=[(uv[0]-c.uv[0])/VECTOR_DISPLAY_SCALE,(uv[1]-c.uv[1])/VECTOR_DISPLAY_SCALE];
    if(Math.hypot(...chartVector)<1e-10)return;
    const sphericalComponents=transformVector(inverseJacobian(state.geometry.radius,...c.uv),chartVector);
    const candidate=tangentVelocity(state.geometry.radius,state.point.theta,state.point.phi,...sphericalComponents);
    const normal=model.point.position.map(value=>value/state.geometry.radius);
    const pathSpeed=Math.hypot(...model.parallelTransport.initialPathTangent);
    const tangent=model.parallelTransport.initialPathTangent.map(value=>value/pathSpeed);
    const binormal=[normal[1]*tangent[2]-normal[2]*tangent[1],normal[2]*tangent[0]-normal[0]*tangent[2],normal[0]*tangent[1]-normal[1]*tangent[0]];
    const angle=Math.atan2(candidate.reduce((s,v,i)=>s+v*binormal[i],0),candidate.reduce((s,v,i)=>s+v*tangent[i],0));
    store.dispatch({type:'parallel/set',source,angle});
  }else if(kind==='draw'){
    const {theta,phi}=stereographicToSpherical(state.geometry.radius,...uv);
    const position=spherePosition(state.geometry.radius,theta,phi);
    if(state.drawnPath.status!=='drawing'){
      store.dispatch({type:'point/set',source,theta,phi});
      store.dispatch({type:'path/begin',source,position});
    }else store.dispatch({type:'path/append',source,position});
  }else store.dispatch({type:'point/stereographic',source,u:uv[0],v:uv[1]});}
  function pick(x,y){const state=store.getState(),c=getCoordinates(state);if(state.interaction.mode==='draw')return 'draw';if(c&&state.interaction.mode==='transport')return 'transport';if(c&&state.interaction.mode==='vector')return 'vector';
    if(c){const p=screen(c.uv),end=screen(c.uv.map((a,i)=>a+VECTOR_DISPLAY_SCALE*c.vector[i]));if(Math.hypot(x-p[0],y-p[1])<14)return 'point';if(state.display.tangentVector&&Math.hypot(x-end[0],y-end[1])<14)return 'vector';}
    return state.interaction.mode==='point'?'point':'pan';}
  const eventPoint=e=>{const rect=canvas.getBoundingClientRect();return [e.clientX-rect.left,e.clientY-rect.top];};
  function move(record,x,y){if(record.kind==='pan'){const {scale}=dimensions();center[0]-=(x-record.x)/scale;center[1]+=(y-record.y)/scale;invalidate();}else apply(record.kind,x,y,record.source);record.x=x;record.y=y;}
  function flushPointer(){pointerFrame=0;if(drag&&pendingPointer)move(drag,...pendingPointer);pendingPointer=null;}
  function cancelPointer(){cancelAnimationFrame(pointerFrame);pointerFrame=0;pendingPointer=null;}
  canvas.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;handDrag=null;const [x,y]=eventPoint(e);drag={id:e.pointerId,x,y,startX:x,startY:y,kind:pick(x,y),moved:false};canvas.setPointerCapture(e.pointerId);if(drag.kind!=='pan')apply(drag.kind,x,y);},options);
  canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const[x,y]=eventPoint(e);if(Math.hypot(x-drag.startX,y-drag.startY)>4)drag.moved=true;pendingPointer=[x,y];if(!pointerFrame)pointerFrame=requestAnimationFrame(flushPointer);},options);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(!drag||drag.id!==e.pointerId)return;cancelPointer();if(type==='pointerup'){if(!drag.moved&&drag.kind==='pan')apply('point',...eventPoint(e));else move(drag,...eventPoint(e));}if(drag.kind==='draw')store.dispatch({type:'path/end',source:drag.source});const id=drag.id;drag=null;if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);},options);
  function setHalfSpan(span) {
    const radius = store.getState().geometry.radius;
    halfSpan = Math.min(radius * 1e8, Math.max(radius * 0.02, span));
    invalidate();
    return halfSpan;
  }
  const zoom = createViewZoom(() => halfSpan, setHalfSpan);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    setHalfSpan(halfSpan * Math.exp(Math.sign(e.deltaY) * 0.12));
  }, { ...options, passive: false });
  root.querySelector('[data-chart-fit]').addEventListener('click',fit,options);
  function release(){
    zoom.reset();
    handDrag=null;cancelPointer();
    if(store.getState().drawnPath.status==='drawing')store.dispatch({type:'path/end',source:'release'});
    const id=drag?.id;drag=null;if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  function update(state,command={}){
    if(['manifold/select','coordinates/chart','coordinates/view','interaction/mode','view/reset','lab/reset','point/clear','hand/status','camera/preset','parallel/path'].includes(command.type)||(command.type==='geometry/radius'&&command.source!=='hand'))release();
    if (state.manifoldId === 'sphere' && ['manifold/select', 'view/reset', 'lab/reset'].includes(command.type)) {
      center = [0, 0];
      halfSpan = 3 * state.geometry.radius;
    }
    if(command.type==='hand/frame'&&state.coordinates.view==='chart'){
      const action=state.hand.action;
      if (!drag) zoom.handle(action);
      if (!action || action.kind === 'zoom' || action.phase === 'end' ||
          (action.kind === 'orbit' && state.interaction.mode !== 'orbit')) {
        if (handDrag?.kind === 'draw') store.dispatch({ type: 'path/end', source: 'hand' });
        handDrag = null;
      } else if (!drag && width && height) {
        const x=action.x*width,y=action.y*height;
        if(action.phase==='begin'){
          const picked=pick(x,y);
          handDrag={x,y,source:'hand',kind:action.kind==='orbit'?'pan':picked==='vector'||picked==='transport'?picked:'point'};
        }
        if(handDrag)move(handDrag,x,y);
      }
    }
    const c=getCoordinates(state);
    if(c!==lastCoordinates||state.display!==lastDisplay||state.coordinates!==lastView||state.geometry.radius!==lastRadius||['view/reset','lab/reset','parallel/set','parallel/path','path/begin','path/append','path/end','path/finish','path/close','path/clear'].includes(command.type))invalidate();
    lastCoordinates=c;lastDisplay=state.display;lastView=state.coordinates;lastRadius=state.geometry.radius;
  }
  const observer=new ResizeObserver(()=>{const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx?.setTransform(dpr,0,0,dpr,0,0);invalidate();});observer.observe(canvas);
  const off=store.subscribe(update);update(store.getState());
  return()=>{off();abort.abort();observer.disconnect();cancelAnimationFrame(frame);release();};
}
