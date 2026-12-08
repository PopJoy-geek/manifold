import { inspectEvent, kruskalRuntime, radialEvent } from '../../math/lorentzian/spacetimes/kruskal.js';
import { causalPair, comparison, launch, trace } from '../../math/lorentzian/spacetimes/kruskalExperiments.js';

self.onmessage=({data})=>{
  const {task,id,m}=data;
  try {
    const rt=kruskalRuntime(m);
    let result;
    if(task==='curvature') result=inspectEvent(rt,radialEvent(data.point));
    else if(task==='interval') result=causalPair(data.a,data.b,m);
    else {
      const {mode,point,speed,direction}=data, q=radialEvent(point);
      const kind=mode==='light'?'null':'timelike';
      const runs=mode==='compare'?comparison(rt):{[mode]:trace(rt,q,launch(rt,q,kind,speed,direction),kind,
        {duration:4*m,step:.008*m})};
      result=Object.entries(runs).map(([key,run])=>{
        if(!run.value) throw new Error(run.error?.message??run.termination.reason);
        return {key,kind,ink:kind==='null'&&direction<0?'lightLeft':key,status:run.status,reason:run.termination.details.boundaryId??run.termination.reason,
          error:run.error?.message,warnings:run.warnings.length,drift:run.value.diagnostics.maxAbsoluteDrift,
          samples:run.value.samples.map(({lambda,event,u,normSquared})=>({lambda,q:event.q,u,normSquared}))};
      });
    }
    self.postMessage({task,id,result});
  } catch(error) { self.postMessage({task,id,error:error.message}); }
};
