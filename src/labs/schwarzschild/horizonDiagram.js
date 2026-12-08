// Future radial null directions in the (r,v) projection come from the EF null
// equation. These short arrows are local tangents, not integrations of a ray.
export function horizonGuides(scene,s,t) {
  if (s.viewMode!=='diagram' || s.chartId!=='ingoing-ef') return;
  const m=s.runtime.parameters.m, R=Math.max(scene.extent,3.5*m);
  scene.extent=R;
  const area=[[0,-R],[2*m,-R],[2*m,R],[0,R]];
  scene.shapes.unshift({coords:area,color:'#aa5368',kind:'area'});
  for(const [r,color,text] of [[0,'#e28c92','r = 0'],[2*m,'#f6b76c','r = 2m'],[3*m,'#8a9bba','r = 3m']]){
    scene.shapes.push({coords:[[r,-R],[r,R]],color,style:'dash'});
    scene.labels.push({coords:[r,(r===0?.92:r===2*m?.78:.64)*R],text});
  }
  const [v,r]=s.selectedEvent.sample.event.q, slope=(1-2*m/r)/2;
  const len=Math.min(m*.5,R*.15);
  for(const [dr,dv,color] of [[-1,0,'#6ecac8'],[slope,1,'#d29fed']]){
    const scale=len/Math.hypot(dr,dv), end=[r+scale*dr,v+scale*dv];
    scene.shapes.push({coords:[[r,v],end],color}, {coords:[end],color,kind:'point'});
  }
  scene.labels.push({coords:[m,-.22*R],text:t('内部','Interior')});
}
