import { projector, scenePosition } from './projection.js';

const svg = (tag, parent, attributes = {}) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key,value] of Object.entries(attributes)) el.setAttribute(key,value);
  parent.append(el);
  return el;
};

function paths(object, project) {
  const mass = object.line.runtime.parameters.m;
  const result = ['', ''];
  for (const {samples} of object.line.segments) {
    let previous, previousRegion;
    const stride = Math.max(1, Math.floor(samples.length / 360));
    for (let i = 0; i < samples.length; i++) {
      const q = samples[i].event.q, inside = Number(q[1] <= 2*mass);
      if (i % stride && i < samples.length - 1 && inside === previousRegion) continue;
      const point = project.point(scenePosition(q, mass));
      if (!point) { previous = null; continue; }
      const coordinates = point.slice(0,2).map(x => x.toFixed(1)).join(',');
      if (previous && inside !== previousRegion) result[inside] += 'M' + previous;
      result[inside] += (previous ? 'L' : 'M') + coordinates;
      previous = coordinates;
      previousRegion = inside;
    }
  }
  return result;
}

export function scienceLayer(container) {
  const layer = svg('svg', container, {'class':'bh-scene-science','aria-hidden':'true'});
  const tracks = svg('g',layer), glyphs = svg('g',layer);
  const handle = svg('circle',layer,{r:9,class:'bh-launch-handle',visibility:'hidden'});
  const entries = new Map();
  let projection, cameraKey, revision, visible = false, launchPoint = null;
  function build(objects) {
    tracks.replaceChildren(); glyphs.replaceChildren(); entries.clear();
    for (const object of objects) {
      const {line,id,color} = object;
      const group = svg('g',glyphs,{'data-object':id,style:'--object:'+color});
      const direction = svg('path',group,{class:'bh-direction'});
      svg('circle',group,{r:10,class:'bh-marker-halo'});
      const shape = line.role === 'light' ? 'M0 -5L5 0L0 5L-5 0Z' :
        line.role === 'observer' ? 'M0 -6a6 6 0 1 0 .01 0Z' : 'M0 -6L5 4L-5 4Z';
      svg('path',group,{d:shape,class:'bh-marker'});
      const hand = line.role === 'observer' ? svg('path',group,{d:'M0 0L0 -4',class:'bh-clock-hand'}) : null;
      const label = svg('text',group,{x:12,y:-8,class:'bh-marker-label'});
      const trail = [0,1].map(i=>svg('path',tracks,{class:'bh-worldline'+(i?' bh-interior':''),
        style:'--object:'+color, 'data-trail':id}));
      entries.set(id,{group,direction,hand,label,trail});
    }
  }
  function draw(camera, state, objects, samples, draft, hovered, objectName) {
    if (!visible) return;
    const key = [camera.distance,camera.inclination,camera.azimuth,camera.field,camera.width,camera.height];
    const changed = !cameraKey || key.some((value,i)=>value!==cameraKey[i]);
    if(changed) {
      projection=projector(camera);
      layer.setAttribute('viewBox',`0 0 ${camera.width} ${camera.height}`);
      cameraKey=key;
    }
    const rebuilt = revision !== state.revision;
    if(rebuilt) { build(objects); revision=state.revision; }
    const labels = [];
    for(const object of objects){
      const {id,line} = object, entry=entries.get(id), sample=samples.get(id);
      const mass=line.runtime.parameters.m;
      if(changed || rebuilt) paths(object,projection).forEach((d,i)=>entry.trail[i].setAttribute('d',d));
      entry.trail.forEach(path=>{
        path.classList.toggle('bh-active-trail',id===state.selected);
        path.style.visibility=state.paths ? 'visible' : 'hidden';
      });
      const point=sample && projection.point(scenePosition(sample.event.q,mass));
      entry.point=point;
      entry.group.style.visibility=point ? 'visible' : 'hidden';
      if(!point) continue;
      entry.group.setAttribute('transform',`translate(${point[0]} ${point[1]})`);
      entry.group.classList.toggle('bh-picked',id===state.selected || id===hovered);
      entry.group.classList.toggle('bh-inside',sample.event.q[1]<=2*mass);
      const text=line.role==='observer' ? `${objectName(object)} · τ ${sample.properTime.toFixed(2)}` : objectName(object);
      entry.label.textContent=text;
      if(point[0]>=0 && point[0]<=camera.width && point[1]>=0 && point[1]<=camera.height) {
        const right=point[0]+12+text.length*6.8<camera.width;
        const minX=point[0]+(right?12:-12-text.length*6.8), maxX=minX+text.length*6.8;
        const row=[-10,16,-24,30].find(y=>point[1]+y>=12 && point[1]+y<camera.height &&
          !labels.some(label=>minX<label.maxX && maxX>label.minX && Math.abs(point[1]+y-label.y)<13));
        entry.label.setAttribute('x',right?12:-12);
        entry.label.setAttribute('y',row ?? -10);
        entry.label.setAttribute('text-anchor',right?'start':'end');
        labels.push({minX,maxX,y:point[1]+(row ?? -10)});
      }
      if(entry.hand) entry.hand.setAttribute('transform',`rotate(${360*(sample.properTime%1)})`);
      const q = sample.event.q.map((v,i)=>v+sample.u[i]*.01), next=projection.point(scenePosition(q,mass));
      const dx=next && next[0]-point[0], dy=next && next[1]-point[1], length=Math.hypot(dx,dy);
      if(length>.0001 && line.role!=='observer') {
        const x=dx/length,y=dy/length;
        entry.direction.setAttribute('d',`M${x*8},${y*8}L${x*20},${y*20}m${-x*4+y*3},${-y*4-x*3}L${x*20},${y*20}l${-x*4-y*3},${-y*4+x*3}`);
      } else entry.direction.removeAttribute('d');
    }
    launchPoint=draft && projection.point(scenePosition([0,draft.r,Math.PI/2,draft.phi],draft.m));
    handle.setAttribute('visibility',launchPoint?'visible':'hidden');
    if(launchPoint) { handle.setAttribute('cx',launchPoint[0]); handle.setAttribute('cy',launchPoint[1]); }
  }
  return {
    draw,
    show(on) { visible=on; layer.style.display=on?'':'none'; },
    pick(x,y) {
      if(!visible) return null;
      let best=null,distance=20;
      if(launchPoint && Math.hypot(x-launchPoint[0],y-launchPoint[1])<=22) return 'launch';
      for(const [id,entry] of entries) {
        if(!entry.point) continue;
        const d=Math.hypot(x-entry.point[0],y-entry.point[1]);
        if(d<distance){ best=id; distance=d; }
      }
      return best;
    },
    moveLaunch(x,y,mass) { return projection?.equator(x,y,mass); }
  };
}
