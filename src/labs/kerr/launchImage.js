// Shoot a past-directed Kerr ray from the finite ZAMO camera to an emission
// event. Stationarity lets us solve the spatial boundary problem first and
// then determine reception time from the integrated Boyer–Lindquist time.
import {cameraRay,integrate,oblate} from '../../math/lorentzian/spacetimes/kerrGeodesics.js';

const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=v=>Math.hypot(...v);

export function imageOfEvent(camera,sample,previous){
  const [time,radius,theta,phi]=sample,r=radius/camera.m,a=camera.chi;
  const target=oblate(r,theta,phi,a),h=camera.inclination*Math.PI/180,az=camera.azimuth;
  const axis=[Math.sin(h)*Math.cos(az),Math.sin(h)*Math.sin(az),Math.cos(h)];
  const right=[-Math.sin(az),Math.cos(az),0],up=cross(axis,right);
  const eye=oblate(35,h,az,a),v=target.map((x,i)=>x-eye[i]);
  const depth=-dot(v,axis),lens=Math.tan(camera.field*Math.PI/360);
  // Trace the near-side image within the camera's forward hemisphere.
  if(depth<=.001)return null;
  const x=dot(v,right)/(depth*lens), y=dot(v,up)/(depth*lens);
  const angle=Math.atan2(norm(cross(eye,target)),dot(eye,target));
  const impact=norm(cross(eye,v))/Math.max(1e-9,norm(v));
  const flatTime=impact>.00001?angle/impact:Math.abs(1/r-1/35);
  const observer={...camera,m:1};
  function residual([sx,sy,duration]){
    if(!(duration>0 && duration<10 && Math.hypot(sx,sy)<50))return null;
    const ray=cameraRay(observer,sx,sy);
    const trace=integrate(ray,{step:.004,duration,maxSteps:3000});
    if(trace.reason!=='duration')return null;
    const last=trace.samples.at(-1);
    const delta=oblate(last[1],last[2],last[3],a).map((n,i)=>n-target[i]);
    return {delta,error:norm(delta),delay:-last[0]};
  }
  function solve(seed){
    let guess=seed,at=residual(guess);
    for(let n=0;at && n<16;n++){
      if(at.error<.00008 && at.delay>0)return {x:guess[0],y:guess[1],duration:guess[2],arrival:time+camera.m*at.delay};
      const columns=[];
      for(let j=0;j<3;j++){
        const d=.00004*Math.max(.1,Math.abs(guess[j])),probe=[...guess];probe[j]+=d;
        const other=residual(probe);if(!other)return null;
        columns.push(other.delta.map((v,i)=>(v-at.delta[i])/d));
      }
      const [u,v,w]=columns,det=dot(u,cross(v,w));
      if(Math.abs(det)<1e-10)return null;
      const step=[cross(v,w),cross(w,u),cross(u,v)].map(c=>dot(at.delta,c)/det);
      let better=false;
      for(let f=1;f>=1/32;f*=.5){
        const next=guess.map((g,i)=>g-f*step[i]),value=residual(next);
        if(value && value.error<at.error){guess=next;at=value;better=true;break;}
      }
      if(!better)return null;
    }
    return null;
  }
  if(previous){
    const found=solve([previous.x,previous.y,previous.duration]);if(found)return found;
  }
  // Bending moves the direct image outward from the straight sightline.
  for(const [scale,interval] of [[1,.85],[1.45,.70],[2,.55]]){
    const found=solve([x*scale,y*scale,flatTime*interval]);if(found)return found;
  }
  return null;
}
