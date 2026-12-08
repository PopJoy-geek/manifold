// Carter's separated equations in Mino time dτ = Σ dλ (affine time for light).
// Integrating both velocities carries an orbit continuously through turning points.
import { boundaries, circularOmega, geometry } from './kerr.js';
import { rk4 } from '../rk4StepDoubling.js';

export function launch({m=1,chi=.7,r,theta,phi=0}, local, mass2, past=false){
  const {plus}=boundaries(m,chi,theta);
  if(!(r>plus+.0005*m && theta>1e-5 && theta<Math.PI-1e-5))throw new RangeError('Exterior launch outside chart');
  if (![0,1].includes(mass2) || local.length!==3 || !local.every(Number.isFinite))throw new RangeError('Invalid tetrad momentum');
  const a=m*chi,{alpha,omega,circumferenceRadius,sigma,delta,c,s}=geometry(r,theta,m,a);
  const time=(past?-1:1)*Math.sqrt(mass2+local.reduce((sum,v)=>sum+v*v,0));
  const L=circumferenceRadius*local[2], E=alpha*time+omega*L, polar=Math.sqrt(sigma)*local[1];
  const Q=polar**2+c*c*(a*a*(mass2-E*E)+(L/s)**2);
  return {m,a,plus,E,L,Q,mass2,state:[0,r,theta,phi,Math.sqrt(sigma*delta)*local[0],polar,0]};
}
export function cameraRay({m=1,chi=.7,inclination,azimuth=0,distance=35,field=38},x,y){
  const lens=Math.tan(field*Math.PI/360), len=Math.hypot(1,lens*x,lens*y);
  // x,y are in half-image-height units, y upwards. Looking towards decreasing r.
  return launch({m,chi,r:distance*m,theta:inclination*Math.PI/180,phi:azimuth},
    [-1/len,-lens*y/len,lens*x/len],0,true);
}
export function orbitLaunch({m=1,chi=.7,radius=9,kind='prograde'}){
  const theta=Math.PI/2,r=radius*m,a=chi*m;
  let local,mass2=1;
  if(['prograde','retrograde'].includes(kind)){
    const f=geometry(r,theta,m,a),v=(circularOmega(r,m,a,kind==='retrograde')-f.omega)*f.circumferenceRadius/f.alpha;
    if(!(Math.abs(v)<1))throw new RangeError('No timelike circular orbit at this radius');
    local=[0,0,v/Math.sqrt(1-v*v)];
  }else if(kind==='infall')local=[-.18,0,0];
  else if(kind==='escape' || kind==='capture'){mass2=0;local=[kind==='escape'?1:-1,.05,.13];}
  else throw new RangeError('Unknown Kerr orbit');
  return launch({m,chi,r,theta},local,mass2);
}
export function rates(ray,state){
  const [,r,h,,vr,vh]=state,{m,a,E,L,Q,mass2}=ray;
  if(r<=ray.plus)throw new RangeError('BL horizon');
  const {s,c,sigma,delta}=geometry(r,h,m,a);
  const P=E*(r*r+a*a)-a*L, B=mass2*r*r+(L-a*E)**2+Q;
  const polar=L===0?0:L/(s*s);
  return [(r*r+a*a)*P/delta+a*(L-a*E*s*s),vr,vh,polar+a*(P/delta-E),
    2*r*E*P-(r-m)*B-mass2*r*delta,
    c*s*(a*a*(mass2-E*E)+polar*polar),sigma];
}
export function momentum(ray,state){
  const speed=rates(ray,state);
  return speed.slice(0,4).map(x=>x/speed[6]);
}
export function diskShift(ray,r,retro=false){
  const {a,m,E,L}=ray,{alpha,omega,circumferenceRadius}=geometry(r,Math.PI/2,m,a);
  const orbital=circularOmega(r,m,a,retro);
  const invUt=Math.sqrt(alpha**2-((orbital-omega)*circumferenceRadius)**2);
  return invUt/Math.abs(E-orbital*L); // Camera photon normalized to |k·u_obs|=1.
}
export function integrate(ray,{step=.006,duration=4,escape=400,maxSteps=12000}={}){
  if(!(Number.isFinite(step)&& step>0 && Number.isFinite(duration) && escape>1 && Number.isInteger(maxSteps) && maxSteps>0))throw new RangeError('Invalid integration settings');
  const samples=[ray.state],crossings=[],{m,plus,L}=ray;
  let state=ray.state,lambda=0,reason='step-budget',axisPasses=0;
  // At large launch radius the r-equation subtracts O(r⁴) terms. Evolve
  // reciprocal radius so that a small truncation error cannot invent a radial turn.
  const {a,E,Q,mass2}=ray,B=(L-a*E)**2+Q;
  const inverseState=y=>[y[0],1/y[1],y[2],y[3],-y[4]/(y[1]*y[1]),y[5],y[6]];
  let regular=inverseState(state);
  function derivative(_,y){
    const u=y[1],d=rates(ray,inverseState(y));
    d[1]=y[4];
    d[4]=m*mass2+(a*a*(E*E-mass2)-L*L-Q)*u+3*m*B*u*u-2*a*a*Q*u**3;
    return d;
  }
  for(let i=0;i<maxSteps;i++){
    const [,r,h,,vr,vh]=state, gap=r-plus;
    if(gap<=.0005*m){reason='horizon-limit';break;}
    if(r>=escape*m && vr*Math.sign(duration)>0){reason='escaped';break;}
    if(lambda===duration){reason='duration';break;}
    if(L!==0 && Math.abs(Math.sin(h))<1e-8){reason='polar-axis-limit';break;}
    const angular=L===0?Infinity:.12*Math.max(1e-7,Math.abs(Math.sin(h)))/(Math.abs(vh)+Math.abs(L/Math.max(1e-12,Math.abs(Math.sin(h))))+1e-12);
    const dt=Math.min(step/m,.15*gap/(Math.abs(vr)+m),angular,Math.abs(duration-lambda))*Math.sign(duration);
    let next;
    try{regular=rk4(0,dt,regular,derivative);next=inverseState(regular);}
    catch(error){reason=error.message==='BL horizon'?'horizon-step-rejected':'numerical-failure';break;}
    const reachedSky=next[1]>=escape*m && next[4]*Math.sign(duration)>0 && r<escape*m;
    const reachedFloor=next[1]<=plus+.0005*m && next[1]>plus;
    let used=dt;
    if(reachedSky || reachedFloor){
      const initial=inverseState(state),target=1/(reachedSky?escape*m:plus+.0005*m);
      used=dt*(initial[1]-target)/(initial[1]-regular[1]);
      // Newton correction in reciprocal radius. Keep the root on this step.
      for(let n=0;n<3;n++){
        regular=rk4(0,used,initial,derivative);
        if(Math.abs(regular[1]-target)<1e-13/m)break;
        used=dt*Math.min(1,Math.max(0,(used-(regular[1]-target)/regular[4])/dt));
      }
      next=inverseState(regular);
    }
    if(next[1]<=plus){reason='horizon-step-rejected';break;}
    if(Math.cos(h)*Math.cos(next[2])<0){
      const f=Math.cos(h)/(Math.cos(h)-Math.cos(next[2]));
      crossings.push({r:r+(next[1]-r)*f,phi:state[3]+(next[3]-state[3])*f,order:crossings.length});
    }
    // A meridional ray with Lz=0 has a regular limit in the reflected
    // meridian. Re-express it in BL colatitude on emergence from the axis.
    if(L===0 && (next[2]<0 || next[2]>Math.PI)){
      next[2]=next[2]<0?-next[2]:2*Math.PI-next[2];
      next[3]+=Math.PI;next[5]=-next[5];regular=inverseState(next);axisPasses++;
    }
    state=next;samples.push(state);lambda+=used;
    if(reachedSky || reachedFloor){reason=reachedSky?'escaped':'horizon-limit';break;}
  }
  return {samples,crossings,reason,lambda,axisPasses};
}
export function oblate(r,theta,phi,a){
  const cylindrical=Math.hypot(r,a)*Math.sin(theta);
  return [cylindrical*Math.cos(phi),cylindrical*Math.sin(phi),r*Math.cos(theta)];
}
