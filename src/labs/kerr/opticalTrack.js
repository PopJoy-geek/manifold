import {fieldSpan} from './cameraPlane.js';
// Screen-space annotations of resolved light paths. Reprojecting normalized
// camera-plane directions for zoom/resize does not require another integration.
export function opticalTrack(pane,notify){
  const svg=pane.querySelector('svg'),trail=svg.querySelector('path'),dot=svg.querySelector('circle');
  const worker=new Worker(new URL('./imageTrack.worker.js',import.meta.url),{type:'module'});
  let path=null,pose='',id=0,images=new Map(),points=[],lastIndex=-1,dirty=true,geometry='';
  worker.onmessage=({data})=>{
    if(data.id!==id)return;
    for(const [index,image] of data.batch)images.set(index,image);
    dirty=true;notify();
  };
  worker.onerror=()=>{images.clear();for(let i=0;i<(path?.samples.length??0);i++)images.set(i,null);dirty=true;notify();};
  return {
    draw(next,s,index){
      const key=next?[s.m,s.chi,s.inclination,s.azimuth].join('/'):'';
      if(next!==path || pose!==key){
        const samples=next!==path?(next?.samples??[]):undefined;
        path=next;pose=key;images.clear();points=[];dirty=true;lastIndex=index;
        // A 90° reference field makes x,y independent of display zoom.
        worker.postMessage({samples,id:++id,index,camera:{m:s.m,chi:s.chi,inclination:s.inclination,azimuth:s.azimuth,field:90}});
      }else if(path && lastIndex!==index && !images.has(index)){
        worker.postMessage({index});
      }
      lastIndex=index;svg.hidden=!path;svg.style.display=path?'':'none';
      if(!path)return null;
      const w=pane.clientWidth,h=pane.clientHeight,f=fieldSpan(w,h,s.view)/(2*Math.tan(s.field*Math.PI/360));
      const size=[w,h,f].join('/');
      if(dirty || size!==geometry){
        dirty=false;geometry=size;points=[];
        let d='',previous=null;
        const stride=Math.ceil(path.samples.length/72);
        for(const i of [...images.keys()].sort((a,b)=>a-b)){
          const image=images.get(i);
          if(!image){previous=null;continue;}
          const p={x:w/2+image.x*f,y:h/2-image.y*f,i};
          const continuous=previous && i-previous.i<=stride && Math.hypot(p.x-previous.x,p.y-previous.y)<.38*f;
          d+=(continuous?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2);
          previous=p;points.push(p);
        }
        trail.setAttribute('d',d);
      }
      const image=images.get(index);
      const x=image?w/2+image.x*f:NaN,y=image?h/2-image.y*f:NaN;
      const visible=x>=0 && x<=w && y>=0 && y<=h;
      dot.style.display=visible?'':'none';
      if(visible){dot.setAttribute('cx',x);dot.setAttribute('cy',y);}
      return {state:!images.has(index)?'waiting':!image?'unresolved':visible?'received':'offscreen',arrival:image?.arrival};
    },
    pick(x,y){
      if(!path || svg.style.display==='none')return null;
      let best=null,distance=10;
      for(const p of points){const d=Math.hypot(p.x-x,p.y-y);if(d<distance){best=p.i;distance=d;}}
      return best;
    },
    dispose(){worker.terminate();}
  };
}
