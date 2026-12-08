import { solveSpacetimeGeodesic } from '../geodesic.js';
import { rk4 } from '../rk4StepDoubling.js';
import { requireValue } from '../results.js';
import { geometry, locate, radialEvent, toKruskal } from './kruskal.js';

export function launch(rt,q,kind,speed,direction) {
  rt.local(q);
  requireValue(['null','timelike'].includes(kind) && [1,-1].includes(direction),'launch','Invalid radial launch.');
  requireValue(Number.isFinite(speed) && speed>=0 && speed<1,'launch','Local speed must be subluminal.');
  const {C}=geometry(q[0],q[1],rt.parameters.m);
  const beta=kind==='null'?1:speed;
  const ut=1/Math.sqrt(C*(kind==='null'?1:1-beta*beta));
  return [ut,direction*beta*ut,0,0];
}
export function trace(rt,q,u,kind,{duration=4*rt.parameters.m,step=.015*rt.parameters.m,...options}={}) {
  const event=rt.event(q);
  return solveSpacetimeGeodesic(rt,{event,tangent:{baseEvent:event,components:u},expectedClass:kind,
    parameterKind:kind==='null'?'affine':'proper-time',lambdaRange:[0,duration],stepSize:step,
    tolerances:{norm:1e-6},errorPolicy:{recordEvery:25},...options});
}
export function comparison(rt) {
  const {m}=rt.parameters, r=2.6*m, {T,X}=toKruskal(0,r,m);
  const q=radialEvent([T,X]), u=launch(rt,q,'timelike',Math.sqrt(2*m/r),-1);
  const black=trace(rt,q,u,'timelike',{duration:3*m,step:.005*m});
  const last=black.value?.lastAccepted;
  if (!last || black.termination.details.boundaryId!=='radial-cutoff') throw new Error('Capture integration: '+(black.error?.message??black.termination.reason));
  // Start the independent outward IVP at the reflected cutoff event. Reflection
  // reverses time orientation, so negate the reflected tangent to launch forward.
  // Move one accepted sample away from the cutoff to avoid boundary roundoff.
  const seed=black.value.samples.at(-2)??last;
  const whiteQ=[-seed.event.q[0],...seed.event.q.slice(1)];
  const white=trace(rt,whiteQ,[seed.u[0],-seed.u[1],0,0],'timelike',{duration:seed.lambda,step:.005*m});
  return {black,white};
}

// The sign of -ΔUΔV is exact on the radial slice (both angles fixed).
// For the physical interval solve the radial geodesic boundary-value problem.
// Choose the monotone coordinate as parameter and integrate its physical length.
export function causalPair(a,b,m) {
  if(!Number.isFinite(m)||m<=0)throw RangeError('Mass must be finite and positive.');
  const A=locate(...a), B=locate(...b);
  const dU=B.U-A.U, dV=B.V-A.V, dt=b[0]-a[0], dx=b[1]-a[1];
  const conformal=-dU*dV;
  const kind=dt===0 && dx===0?'coincident':dU===0 || dV===0?'null':conformal<0?'timelike':'spacelike';
  const order=kind==='coincident'?'same':kind==='spacelike'?'unordered':dt>0?'future':'past';
  const result={dt,dx,dU,dV,conformal,kind,order,connects:order==='future'||order==='same',interval:null};
  if (kind==='coincident'||kind==='null') return {...result,interval:0};
  const timeAxis=kind==='timelike', z0=timeAxis?a[0]:a[1], z1=timeAxis?b[0]:b[1];
  const y0=timeAxis?a[1]:a[0], y1=timeAxis?b[1]:b[0];
  const slope=(y1-y0)/(z1-z0);
  // Rapidity parametrization keeps |dy/dz| < 1 at all RK stages.
  function shoot(eta,steps) {
    let state=[y0,eta,0];
    const rhs=(z,[y,h])=>{
      const w=Math.tanh(h), g=timeAxis?geometry(z,y,m):geometry(y,z,m);
      const factor=-(1+1/g.x), lz=factor*(timeAxis?g.dxT:g.dxX), ly=factor*(timeAxis?g.dxX:g.dxT);
      return [w,-(ly+w*lz)/2,Math.sqrt(g.C)/Math.cosh(h)];
    };
    for(let i=0;i<steps;i++) state=rk4(z0+(z1-z0)*i/steps,z0+(z1-z0)*(i+1)/steps,state,rhs);
    return state;
  }
  function fit(eta,steps) {
    for(let i=0;i<14;i++) {
      const [y,,length]=shoot(eta,steps), residual=y-y1;
      if(Math.abs(residual)<2e-11*Math.max(1,Math.abs(y1))) return {eta,length};
      const derivative=(shoot(eta+1e-5,steps)[0]-y)/1e-5;
      if(!Number.isFinite(derivative)||Math.abs(derivative)<1e-15) break;
      eta-=Math.max(-1,Math.min(1,residual/derivative));
    }
    throw new Error('Radial boundary-value solve did not converge.');
  }
  try {
    const coarse=fit(Math.atanh(slope),32), fine=fit(coarse.eta,64);
    if(Math.abs(coarse.length-fine.length)>1e-6*Math.max(m,Math.abs(fine.length))) throw new Error('Interval refinement exceeded tolerance.');
    return {...result,interval:(timeAxis?-1:1)*fine.length**2};
  } catch(error) {return {...result,intervalError:error.message};}
}
