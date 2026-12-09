import {unwrap} from '../src/math/lorentzian/results.js';
import {curvatureAt,contractRiemann} from '../src/math/lorentzian/curvature.js';
import {schwarzschildRuntime} from '../src/math/lorentzian/spacetimes/schwarzschild.js';
import {deviations} from '../src/math/lorentzian/spacetimes/wave.js';
import {transportVector} from '../src/math/lorentzian/transport.js';
import {properTime} from '../src/math/lorentzian/properTime.js';
import {observerEvent,radialBenchmark,convergence} from '../src/math/lorentzian/schwarzschildScience.js';

const rt=unwrap(schwarzschildRuntime()).inChart('ingoing-ef');
for(const r of [1,1.99,2,2.01,6]){
  const event=rt.event([0,r,Math.PI/2,0]),g=unwrap(rt.at(event.q));
  for(const extrapolate of [false,true]){
    const c=unwrap(curvatureAt(rt,event,{derivativePolicy:{outerStep:5e-5,extrapolate}}));
    const K=contractRiemann(c.lowered,g.inverse);
    console.log({r,extrapolate,relativeK:Math.abs(K*r**6/48-1),ricci:Math.max(...c.ricci.flat().map(Math.abs)),
      scalar:c.scalar,einstein:Math.max(...c.einstein.flat().map(Math.abs)),inverse:g.inverseResidual,condition:g.conditionEstimate});
  }
}
for(const mode of ['interactive','high','verification']){
  const b=radialBenchmark(mode);
  console.log({mode,error:b.error,energyDrift:b.energy,normDrift:b.diagnostics.maxAbsoluteDrift,
    accepted:b.diagnostics.acceptedSteps,rejected:b.diagnostics.rejectedSteps});
}
console.table(convergence().map(({stepSize,result,error,order})=>({stepSize,result,error,order})));
const start=6, end=observerEvent(3,start), range=[0,end.tau];
const segment={chartId:rt.chartId,lambdaRange:range,at(tau){
  const r=Math.min(start,(start**1.5-1.5*Math.SQRT2*tau)**(2/3)),e=observerEvent(r,start);
  return {event:rt.event([e.v,r,Math.PI/2,0]),u:e.u};
}};
const path={segments:[segment]},initial={baseEvent:segment.at(0).event,components:observerEvent(start,start).outward};
const clock=properTime(rt,path,{expectedClass:'timelike'});
console.log({properTimeError:Math.abs(clock.value.valueInternal-end.tau)});
for(const n of [16,32,64]){
  const tr=transportVector(rt,{path,initial,stepSize:end.tau/n});
  if(tr.status!=='completed')throw Error(tr.termination.reason);
  const delta=Math.max(...tr.value.lastAccepted.V.map((v,i)=>Math.abs(v-end.outward[i])));
  // The unit baseline Jacobi displacement for h+ = cos(t) is (cos(t)−1)/2.
  const jacobi=deviations(0,1,n,t=>({plus:[Math.cos(t),-Math.sin(t),-Math.cos(t)],cross:[0,0,0]})).at(-1);
  console.log({n,transportError:delta,transportNormDrift:tr.value.diagnostics.maxAbsoluteDrift,jacobiError:Math.abs(jacobi[0]-(Math.cos(1)-1)/2)});
}
