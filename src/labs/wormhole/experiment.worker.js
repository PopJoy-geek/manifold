import {wormholeRuntime,initialVelocity,integrate,constants,fieldData,bridgeAttempt,shape} from '../../math/lorentzian/spacetimes/wormhole.js';
import {kruskalRuntime,inspectEvent} from '../../math/lorentzian/spacetimes/kruskal.js';
import {unwrap} from '../../math/lorentzian/results.js';
self.onmessage=({data})=>{
  const {task,s,q}=data;
  try{
    const er=s.model==='er',p={a:s.a,alpha:s.alpha},rt=er?kruskalRuntime(s.a/2):wormholeRuntime(s.a,s.alpha);
    let result;
    if(task==='field')result=er?unwrap(inspectEvent(rt,q)):fieldData(rt,q);
    else if(task==='profile')result=Array.from({length:49},(_,i)=>{
      const l=s.a*(i/24-1)*6, d=fieldData(rt,[0,l,Math.PI/2,0]);
      return {l,nec:d.nec,rho:d.rho,R:d.R};
    });
    else{
      const kind=['light','critical','orbit','erLight'].includes(s.experiment)?'null':'timelike';
      let run;
      if(er)run=bridgeAttempt(s.a,Math.sign(s.l)||1,kind);
      else{
        const circular=s.experiment==='orbit',l=circular?0:s.l*s.a;
        const pos=[0,l,circular?Math.PI/2:s.theta*Math.PI/180,s.phi*Math.PI/180];
        const L=(circular?Math.exp(-s.alpha):s.L)*s.a;
        const u=initialVelocity(pos,p,{kind,speed:s.speed,L,direction:s.dir});
        if(circular)u[1]=0;
        run=integrate(rt,pos,u,kind,s.duration*s.a,.035*s.a);
      }
      if(!run.value)throw Error(run.error?.message??run.termination.reason);
      const samples=run.value.samples.map(({lambda,event,u,normSquared})=>({q:event.q,u,lambda,normSquared,...(!er?constants(event.q,u,p):{})}));
      const receiveAt=s.receiver*s.a;
      let reception=null;
      if(!er&&kind==='null'){
        for(let i=1;i<samples.length;i++){
          const x=samples[i-1].q,y=samples[i].q;
          if((x[1]-receiveAt)*(y[1]-receiveAt)>0||x[1]===y[1])continue;
          const f=(receiveAt-x[1])/(y[1]-x[1]);
          const received=x.map((v,j)=>v+(y[j]-v)*f);
          reception={q:received,travel:received[0]-samples[0].q[0],g:shape(samples[0].q[1],p).lapse/shape(receiveAt,p).lapse};break;
        }
      }
      result={samples,kind,reception,status:run.status,reason:run.error?.message??run.termination.details.boundaryId??run.termination.reason,
        refinements:run.value.diagnostics.refinements??0,warnings:run.warnings.length,drift:run.value.diagnostics.maxAbsoluteDrift};
    }
    self.postMessage({result,task});
  }catch(e){self.postMessage({error:e.message,task});}
};
