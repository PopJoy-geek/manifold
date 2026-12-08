import {flrwRuntime,tensors,launch} from '../../math/lorentzian/spacetimes/flrw.js';
self.onmessage=({data})=>{
  try{
    const rt=flrwRuntime(data.p),q=data.q;
    if(data.kind==='tensor'){self.postMessage({value:tensors(rt,q)});return;}
    const type=['radial','tilted'].includes(data.kind)?'null':'timelike';
    const run=launch(rt,q,type,data.kind==='comoving'?0:.55,['tilted','particle'].includes(data.kind)?.65:0,data.duration,data.duration/70);
    if(!run.value)throw Error(run.error?.message??run.termination.reason);
    self.postMessage({value:{samples:run.value.samples.map(({event,u,lambda,normSquared})=>({event:{q:event.q},u,lambda,normSquared})),
      status:run.status,reason:run.error?.message??run.termination.reason,drift:run.value.diagnostics.maxAbsoluteDrift,warnings:run.warnings}});
  }catch(e){self.postMessage({error:e.message});}
};
