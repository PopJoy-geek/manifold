import {radialBenchmark,convergence} from '../../math/lorentzian/schwarzschildScience.js';
import {schwarzschildRuntime} from '../../math/lorentzian/spacetimes/schwarzschild.js';
import {curvatureAt,contractRiemann} from '../../math/lorentzian/curvature.js';
import {unwrap} from '../../math/lorentzian/results.js';
const rt=unwrap(schwarzschildRuntime()).inChart('ingoing-ef');
let study;
self.onmessage=({data:{mode,n,start,r,key}})=>{
  try{
    const b=radialBenchmark(mode,n,start,r),event=rt.event([0,r,Math.PI/2,0]);
    const metric=unwrap(rt.at(event.q)),curvature=unwrap(curvatureAt(rt,event,{derivativePolicy:{outerStep:5e-5,extrapolate:mode!=='interactive'}}));
    b.K=contractRiemann(curvature.lowered,metric.inverse);b.ricciMax=Math.max(...curvature.ricci.flat().map(Math.abs));
    b.condition=metric.conditionEstimate;b.curvatureMethod=curvature.diagnostics.extrapolated?'Richardson':'central';
    self.postMessage({key,b,study:study??=convergence()});
  }
  catch(e){self.postMessage({key,error:e.message});}
};
