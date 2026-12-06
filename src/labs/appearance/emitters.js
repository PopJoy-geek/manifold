// Small emitting patches are carried by the accepted timelike solutions.
// Time and radii in the GPU table are in M. Null test lines have no emissivity.
import {starRadius,rayAt,frequencyShift} from './lightTransfer.js';
import {maxAngle,maxImpact,radii} from './optics.js';

export const halfWidth=.075;
export const exteriorLimit=2.0001;
export function sourceAtlas(objects, hidden=new Set()){
  const sources=[];
  for(const object of objects){
    const {line}=object;
    if(line.role==='light' || hidden.has(object.id))continue;
    const m=line.runtime.parameters.m, track=[];
    function record(sample,tau){
      const [native,radius,theta,phi]=sample.event.q, r=radius/m;
      if(r<exteriorLimit)return;
      const u=line.U ?? sample.u, ef=sample.event.chartId==='ingoing-ef';
      const t=native/m-(ef?starRadius(r):0);
      if(track.length && t<=track.at(-1)[0])return;
      track.push([t,r,phi,tau/m,u[0]-(ef?u[1]/(1-2/r):0),u[1],u[2]*m,u[3]*m]);
    }
    for(const seg of line.segments){
      for(const [i,s] of seg.samples.entries()){
        record(s,s.properTime);
        const next=seg.samples[i+1];
        if(next && seg.dense[i]){
          const mid=seg.dense[i].at((s.lambda+next.lambda)/2);
          record(mid,(s.properTime+next.properTime)/2);
          if(s.event.q[1]/m>exteriorLimit && next.event.q[1]/m<exteriorLimit){
            let lo=mid.event.q[1]/m>=exteriorLimit?.5:0,hi=lo===0?.5:1;
            for(let j=0;j<24;j++){
              const f=(lo+hi)/2, point=seg.dense[i].at(s.lambda+f*(next.lambda-s.lambda));
              if(point.event.q[1]/m>=exteriorLimit){record(point,s.properTime+f*(next.properTime-s.properTime));lo=f;}
              else hi=f;
            }
          }
        }
      }
    }
    if(track.length<2)continue;
    const radii=track.map(row=>row[1]);
    sources.push({object,track,theta:line.segments[0].samples[0].event.q[2],
      min:radii.reduce((a,b)=>Math.min(a,b),Infinity)*(1-halfWidth),
      max:radii.reduce((a,b)=>Math.max(a,b),0)*(1+halfWidth)});
  }
  const texels=3*sources.length+sources.reduce((n,s)=>n+2*s.track.length,0);
  const width=Math.min(1024,Math.max(1,texels)),height=Math.max(1,Math.ceil(texels/width));
  const bytes=new Float32Array(width*height*4);
  let offset=3*sources.length;
  for(const [i,s] of sources.entries()){
    const rgb=parseInt(s.object.color.slice(1),16);
    bytes.set([offset,s.track.length,s.theta,s.min,s.max,(rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255,
      s.track[0][0],s.track.at(-1)[0],0,0],i*12);
    for(const row of s.track){bytes.set(row,offset*4);offset+=2;}
  }
  return {sources,bytes,width,height};
}
export function interpolateEmission(track,t){
  if(t<track[0][0] || t>track.at(-1)[0])return null;
  let a=0,b=track.length-1;
  while(b-a>1){const mid=(a+b)>>1;if(track[mid][0]<=t)a=mid;else b=mid;}
  const f=(t-track[a][0])/(track[b][0]-track[a][0]);
  return track[a].map((v,k)=>v+f*(track[b][k]-v));
}
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
function basis(camera){
  const {azimuth:a,inclination:i}=camera;
  return {eye:[Math.sin(i)*Math.cos(a),Math.cos(i),Math.sin(i)*Math.sin(a)],
    right:[-Math.sin(a),0,Math.cos(a)],up:[-Math.cos(i)*Math.cos(a),Math.sin(i),-Math.cos(i)*Math.sin(a)]};
}
// Near the radial axis the angular table undersamples the first path segment.
// Integrate in inverse radius instead. There is no turning point for b <= 0.1.
// D = sqrt(1 - b²u²f). The finite time integrand after subtracting |dr*|
// is b²/[D(1+D)]. Two-point Gaussian quadrature includes the exact b=0 limit.
export const axialImpact=.1;
function axialRay(R,r,b){
  const span=1/r-1/R, mid=(1/r+1/R)/2;
  let psi=0,extra=0;
  for(const sign of [-1,1]){
    const u=mid+sign*span/(2*Math.sqrt(3));
    const d=Math.sqrt(1-b*b*u*u*(1-2*u));
    psi+=b/d;extra+=b*b/(d*(1+d));
  }
  return {psi:psi*span/2,delay:starRadius(R)-starRadius(r)+extra*span/2};
}
function axialEmission(atlas,camera,time,b,eye,tangent){
  let best=null;
  for(const s of atlas.sources){
    const arrival=row=>row[0]+axialRay(camera.distance,row[1],b).delay;
    const rows=s.track;
    if(time<arrival(rows[0]) || time>arrival(rows.at(-1)))continue;
    let lo=0,hi=rows.length-1;
    while(hi-lo>1){const mid=(hi+lo)>>1;if(arrival(rows[mid])<=time)lo=mid;else hi=mid;}
    let left=rows[lo][0],right=rows[hi][0];
    for(let i=0;i<22;i++){
      const mid=(left+right)/2;
      if(arrival(interpolateEmission(rows,mid))<=time)left=mid;else right=mid;
    }
    const row=interpolateEmission(rows,(left+right)/2),[emit,r,phi,tau]=row;
    if(r>=camera.distance || (best && r<=best.r))continue;
    const ray=axialRay(camera.distance,r,b),c=Math.cos(ray.psi),v=Math.sin(ray.psi);
    const n=eye.map((x,i)=>c*x+v*tangent[i]),dir=eye.map((x,i)=>-v*x+c*tangent[i]);
    const th=Math.acos(Math.max(-1,Math.min(1,n[1]))),ph=Math.atan2(n[2],n[0]);
    const dp=Math.atan2(Math.sin(ph-phi),Math.cos(ph-phi)),st=Math.sin(th);
    if((th-s.theta)**2+(st*dp)**2>=halfWidth**2)continue;
    const f=1-2/r,u=row.slice(4);
    const norm=f*u[0]**2-u[1]**2/f-r*r*(u[2]**2+(st*u[3])**2);
    if(norm<=0)continue;
    const et=[Math.cos(th)*Math.cos(ph),-st,Math.cos(th)*Math.sin(ph)];
    const ep=[-Math.sin(ph),0,Math.cos(ph)];
    const energy=(u[0]-Math.sqrt(1-b*b*f/(r*r))*u[1]/f+
      b*(dot(dir,et)*u[2]+st*dot(dir,ep)*u[3]))/Math.sqrt(norm);
    if(energy>0)best={id:s.object.id,emit,arrival:time,tau,g:1/(Math.sqrt(1-2/camera.distance)*energy),delay:ray.delay,r,psi:ray.psi};
  }
  return best;
}
// Used for clock range and validating image centres, not for drawing them.
export function centerArrival(table,camera,source,row,branch=0){
  const {eye,right,up}=basis(camera),theta=source.theta,phi=row[2],R=camera.distance;
  const dir=[Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
  const gamma=Math.acos(Math.max(-1,Math.min(1,dot(eye,dir))));
  const psi=branch%2 ? (branch+1)*Math.PI-gamma : branch*Math.PI+gamma;
  if(psi>=maxAngle)return null;
  let low=0,high=maxImpact(R);
  if(branch===0 && row[1]<R && gamma<=axialRay(R,row[1],axialImpact).psi){
    high=axialImpact;
    for(let i=0;i<32;i++){const mid=(low+high)/2;if(axialRay(R,row[1],mid).psi<gamma)low=mid;else high=mid;}
    const b=(high+low)/2,delay=axialRay(R,row[1],b).delay;
    const scale=Math.tan(Math.asin(b/maxImpact(R)))*camera.height/(2*Math.tan(camera.field/2)*Math.max(1e-14,Math.sin(gamma)));
    return {arrival:row[0]+delay,delay,b,psi:gamma,x:camera.width/2+scale*dot(dir,right),y:camera.height/2-scale*dot(dir,up)};
  }
  for(let k=0;k<38;k++){
    const b=(low+high)/2, ray=rayAt(table,R,b,psi);
    const u=ray?1/ray.r:(b<radii.critical?.5:0);
    if(u>1/row[1])low=b;else high=b;
  }
  const b=(low+high)/2,ray=rayAt(table,R,b,psi);
  if(!ray || Math.abs(ray.r-row[1])>.003*row[1])return null;
  const angle=Math.asin(b/maxImpact(R)), sign=branch%2?-1:1;
  const scale=sign*Math.tan(angle)/Math.max(1e-12,Math.sin(gamma))*camera.height/(2*Math.tan(camera.field/2));
  return {arrival:row[0]+ray.delay,delay:ray.delay,b,psi,x:camera.width/2+scale*dot(dir,right),y:camera.height/2-scale*dot(dir,up)};
}
// CPU counterpart of the ray/swept-patch intersection for picking and inspection.
export function receivePixel(atlas,table,camera,time,x,y){
  const {eye,right,up}=basis(camera), R=camera.distance;
  const scale=2*Math.tan(camera.field/2)/camera.height;
  const hx=(x-camera.width/2)*scale,hy=(camera.height/2-y)*scale,h=Math.hypot(hx,hy);
  const tangent=h===0?right:right.map((v,i)=>(v*hx+up[i]*hy)/h);
  const b=maxImpact(R)*h/Math.sqrt(1+h*h);
  if(b<=axialImpact)return axialEmission(atlas,camera,time,b,eye,tangent);
  let best=null;
  for(const s of atlas.sources){
    const amplitude=Math.hypot(eye[1],tangent[1]),phase=Math.atan2(tangent[1],eye[1]);
    for(const slice of [-1,0,1]){
      const theta=s.theta+slice*halfWidth*.65;
      if(theta<=0 || theta>=Math.PI || Math.abs(Math.cos(theta))>amplitude)continue;
      const delta=Math.acos(Math.cos(theta)/amplitude);
      for(const sign of [-1,1]){
        let psi=(phase+sign*delta+2*Math.PI)%(2*Math.PI);
        for(;psi<maxAngle && (!best || psi<best.psi);psi+=2*Math.PI){
          const ray=rayAt(table,R,b,psi);
          if(!ray || ray.r<s.min || ray.r>s.max)continue;
          const emit=time-ray.delay, row=interpolateEmission(s.track,emit);
          if(!row)continue;
          const n=eye.map((v,i)=>v*Math.cos(psi)+tangent[i]*Math.sin(psi));
          const phi=Math.atan2(n[2],n[0]), dphi=Math.atan2(Math.sin(phi-row[2]),Math.cos(phi-row[2]));
          const shape=((ray.r/row[1]-1)/halfWidth)**2+(Math.sin(theta)*dphi/halfWidth)**2+(slice*.65)**2;
          if(shape>=1)continue;
          const angleDir=eye.map((v,i)=>-v*Math.sin(psi)+tangent[i]*Math.cos(psi));
          const et=[Math.cos(theta)*Math.cos(phi),-Math.sin(theta),Math.cos(theta)*Math.sin(phi)];
          const ep=[-Math.sin(phi),0,Math.cos(phi)];
          const u=row.slice(4), f=1-2/ray.r;
          u[1]*=ray.r/row[1];
          const norm=f*u[0]**2-u[1]**2/f-ray.r**2*(u[2]**2+Math.sin(theta)**2*u[3]**2);
          if(norm<=0)continue;
          const g=frequencyShift(R,ray.r,b,ray.p,u.map(v=>v/Math.sqrt(norm)),dot(angleDir,et),dot(angleDir,ep),theta);
          if(g>0)best={id:s.object.id,emit,arrival:time,tau:row[3],g,delay:ray.delay,r:ray.r,psi};
        }
      }
    }
  }
  return best;
}

// Range suggestions use actual endpoint arrivals. The observer clock also
// accepts arbitrary finite reception times outside this playback window.
export function arrivalWindow(atlas,table,camera){
  const times=[], direct=[];
  for(const s of atlas.sources){
    for(const branch of [0,1,2,3,4])for(const row of [s.track[0],s.track.at(-1)]){
      const hit=centerArrival(table,camera,s,row,branch);
      if(hit){times.push(hit.arrival);if(branch===0)direct.push(hit.arrival);}
    }
  }
  if(!times.length)return {start:0,end:1,time:0};
  const start=Math.min(...times)-.5,end=Math.max(...times)+.5;
  return {start,end,time:direct.length>=2?(direct[0]+direct[1])/2:times[0]};
}
export function apparentCenter(s,table,camera,time,branch){
  let a=s.track[0][0], b=s.track.at(-1)[0], hit;
  for(let i=0;i<22;i++){
    const middle=(a+b)/2;
    hit=centerArrival(table,camera,s,interpolateEmission(s.track,middle),branch);
    if(!hit)return null;
    if(hit.arrival<time)a=middle;else b=middle;
  }
  return Math.abs(hit.arrival-time)<.003 ? hit : null;
}
