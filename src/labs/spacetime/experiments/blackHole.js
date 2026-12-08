import { pathFromTrajectory, solveSpacetimeGeodesic } from '../../../math/lorentzian/index.js';
import { unwrap, requireValue } from '../../../math/lorentzian/results.js';
import { interiorFloor, lapseSquared } from '../../../math/lorentzian/spacetimes/schwarzschild.js';

export const criticalImpact = m => 3*Math.sqrt(3)*m;
export function killingConstants(m,{event,u}) {
  const [,r,theta]=event.q;
  return { E:lapseSquared(r,m)*u[0]-(event.chartId==='ingoing-ef'?u[1]:0), L:(r*Math.sin(theta))**2*u[3] };
}
export function integrateEF(rt,{event,u,role,id=role,name=id,duration,start=0,tau=0,stepSize,maxSteps=12000,signal}) {
  requireValue(rt.chartId==='ingoing-ef' && event.q[1]>interiorFloor(rt.parameters.m),'EF','Start above the numerical cutoff r = 0.5m.');
  requireValue(Number.isFinite(duration) && duration>0,'duration','Enter a positive interval.');
  const expectedClass=role==='light'?'null':'timelike', tolerances={model:1e-7,norm:1e-7};
  const result=solveSpacetimeGeodesic(rt,{ event,tangent:{baseEvent:event,components:u},expectedClass,
    parameterKind:role==='light'?'affine':'proper-time',lambdaRange:[start,start+duration],
    stepSize:stepSize ?? Math.min(duration/96,.0125*rt.parameters.m),maxSteps,signal,tolerances });
  if (!result.value) throw Object.assign(new Error(result.error?.message ?? result.termination.reason),{termination:result.termination});
  const {samples,coveredRange,diagnostics}=result.value;
  // A normalized timelike affine parameter is proper time; the engine checks its norm at every step.
  const points=samples.map(s=>({...s,properTime:role==='light'?0:tau+(s.lambda-start)}));
  const first=killingConstants(rt.parameters.m,points[0]);
  let energyDrift=0,momentumDrift=0;
  for(const sample of points){
    const {E,L}=killingConstants(rt.parameters.m,sample);
    energyDrift=Math.max(energyDrift,Math.abs(E-first.E)); momentumDrift=Math.max(momentumDrift,Math.abs(L-first.L));
  }
  const dense=samples.length>1?unwrap(pathFromTrajectory(rt,result)).segments:[];
  return {id,name,role,runtime:rt,modelRevision:rt.modelRevision,first,energyDrift,momentumDrift,diagnostics,
    warnings:result.warnings,error:result.error,coveredRange,termination:result.termination,integrationStatus:result.status,
    segments:[{chartId:rt.chartId,samples:points,dense,diagnostics,tolerances,linearClock:true,monotonicTime:points.every((s,i)=>!i || s.event.q[0]>points[i-1].event.q[0])}]};
}
export function blackHoleExperiment(rt,spec) {
  const {experiment,t,phi,duration,direction}=spec, m=rt.parameters.m;
  const r=experiment==='photon'?(3+spec.perturb)*m:spec.r;
  const event=rt.event([t,r,Math.PI/2,phi]), f=lapseSquared(r,m);
  let u, stepSize, b;
  if(experiment==='horizon'){
    const speed=Math.sqrt(2*m/r);
    u=[1/(1+speed),-speed,0,0]; // E=1 radial infall from rest at infinity
  } else if(experiment==='radial-ef'){
    requireValue(Math.abs(direction)===1,'direction','Select an ingoing or outgoing ray.');
    u=direction<0?[0,-1,0,0]:[1,f/2,0,0];
  } else if(experiment==='photon'){
    requireValue(r>2*m,'radius','Tangential launch requires r > 2m.');
    if(spec.perturb<0) stepSize=Math.min(duration/96,m*.0015);
    b=r/Math.sqrt(f);
    u=[1/f,0,0,b/r**2];
  } else {
    b=spec.impact*m;
    const potential=f*(b/r)**2;
    requireValue(experiment==='bending' && r>3*m && b>0 && potential<1,'impact','Incoming launch requires r > 3m, b > 0 and f b²/r² < 1.');
    const speed=Math.sqrt(1-potential);
    u=[(b/r)**2/(1+speed),-speed,0,b/r**2]; // rationalized (1+ur)/f
    stepSize=Math.min(duration/150,b>=criticalImpact(m)?b*.008:m*.0125);
  }
  const role=experiment==='horizon'?'particle':'light';
  const line=integrateEF(rt,{event,u,role,id:experiment,name:role==='particle'?'P':'γ',duration,stepSize});
  line.impact=b;
  if(experiment==='bending'){
    const end=line.segments[0].samples.at(-1);
    line.outcome=end.event.q[1]<=2*m?'captured':end.u[1]>0?'outbound':'inbound';
    if(line.outcome==='outbound' && end.event.q[1]>=b && r>=b){
      // Complete the two asymptotic tails using x=b/r and the null first integral.
      const tail=radius=>{
        const n=128,h=b/radius/n;
        let sum=0;
        for(let i=0;i<=n;i++){
          const x=i*h;
          sum+=(i===0 || i===n?1:i%2?4:2)/Math.sqrt(1-x*x+2*m/b*x**3);
        }
        return h*sum/3;
      };
      line.deflection=end.event.q[3]-phi+tail(r)+tail(end.event.q[1])-Math.PI;
    }
  }
  return line;
}
