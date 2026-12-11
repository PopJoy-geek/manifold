import {componentReview,lorentzField,surfaceField} from '../math/calculationReview.js';
export {componentReview,components,binary64Spacing} from '../math/calculationReview.js';
import {unwrap} from '../math/lorentzian/results.js';
import {createManifoldRuntime} from '../math/manifolds/index.js';
import {solveGenericGeodesic} from '../math/geodesicEngine.js';
import {solveGeodesic} from '../math/geodesic.js';
import {tangentComponents,sphericalCoordinates} from '../math/sphere.js';
import * as stereo from '../math/stereographic.js';
import {jet,shapeFields,surfaceRuntime} from '../labs/sculptor/model.js';
import {rodEvents,twinJourney} from '../labs/spacetime/measurements.js';
import {displayedState} from '../labs/spacetime/referenceFrame.js';
import {shadowAngle} from '../labs/appearance/optics.js';
import {motionObjects,motionSample} from '../labs/appearance/motion.js';
import {blackHoleMass} from '../labs/schwarzschild/massState.js';
import {schwarzschildRuntime} from '../math/lorentzian/spacetimes/schwarzschild.js';
import {observerEvent,dustBall} from '../math/lorentzian/schwarzschildScience.js';
import {boundaries,circularOmega,kerrRuntime} from '../math/lorentzian/spacetimes/kerr.js';
import {geometry,kruskalRuntime,radialEvent} from '../math/lorentzian/spacetimes/kruskal.js';
import {flrwRuntime} from '../math/lorentzian/spacetimes/flrw.js';
import {jets,linearized} from '../math/lorentzian/spacetimes/wave.js';

const f=x=>typeof x==='number'?Number(x.toPrecision(12)).toString():String(x);
const vec=a=>'('+a.map(f).join(', ')+')';
const measure=(title,formula,steps,value,reference,unit='')=>({title,formula,steps,value,reference,unit});
const pair=(zh,en)=>[zh,en];
const noPoint=()=>{throw Error('请在实验图上选择点或等待轨迹计算完成。 / Select a point or wait for the trajectory.');};
function simpson(end,n,fn){
  if(end===0)return 0;
  let total=fn(0)+fn(end);
  for(let i=1;i<n;i++)total+=(i%2?4:2)*fn(i*end/n);
  return total*end/(3*n);
}
function normItem(field,reference){
  const data=componentReview(field,'norm',[],false);
  return measure(pair('切向量范数平方','Tangent squared norm'),'g(u,u) = Σᵢⱼ gᵢⱼ uⁱuʲ',data.terms,data.value,reference);
}
function kruskalRead(m,p,sample){
  const g=geometry(...p.slice(0,2),m),field=lorentzField(kruskalRuntime(m),radialEvent(p),sample?.u);
  field.scalarReference=0;field.kretschmannReference=48*m*m/g.r**6;
  return {field,params:{m,region:g.region},items:[
    measure(pair('面积半径反演','Areal radius inversion'),'(x−1) exp(x) = X²−T²,  r = 2mx',
      ['U = T−X = '+f(g.U),'V = T+X = '+f(g.V),'x = r/(2m) = '+f(g.x),'r = '+f(2*m)+' × '+f(g.x)+' = '+f(g.r)],
      (g.x-1)*Math.exp(g.x),-g.U*g.V),
    measure(pair('真空潮汐曲率','Vacuum tidal curvature'),'K = 48m²/r⁶',['m = '+f(m),'r = '+f(g.r)],48*m*m/g.r**6,undefined,'length⁻⁴')]};
}
function geometryRead(s,live){
  if(!s.point)noPoint();
  const sphere=s.manifoldId==='sphere',params=sphere?{radius:s.geometry.radius}:s.geometry.parameters;
  const rt=createManifoldRuntime(s.manifoldId,params);
  const q=sphere?[s.point.theta,s.point.phi]:s.point.coordinates,u=sphere?[s.vector.thetaDot,s.vector.phiDot]:s.vector.components;
  const axes={sphere:['θ','φ'],cylinder:['θ','z'],torus:['u','v'],plane:['x','y']}[s.manifoldId]??['u','v'];
  let field=surfaceField(rt,q,u,axes);
  const model=live.model,items=[];
  if(sphere&&s.coordinates.chart==='stereographic'){
    const comp=live.comparison,R=params.radius;
    field={model:'stereo',parameters:params,chart:'stereographic',axes:['u','v'],q:comp.uv,u:comp.vector,
      metric:p=>({g:stereo.stereographicMetric(R,...p),inverse:stereo.stereographicInverseMetric(R,...p)}),
      connection:p=>stereo.stereographicChristoffel(R,...p)};
    items.push(measure(pair('坐标变换与弧长','Chart transformation and length'),'V′ = JV;  L = ∫√g(V,V) dλ',
      ['J = '+comp.jacobian.map(vec).join(' '),'V = '+vec(u),'V′ = '+vec(comp.vector),'L (θ,φ) = '+f(comp.sphericalLength)],comp.stereoLength,comp.sphericalLength));
  }
  items.push(normItem(field,model.speed**2));
  const trajectory=model.trajectory;
  let study;
  if(trajectory?.samples.length){const last=trajectory.samples.at(-1),first=trajectory.samples[0];
    // Use the same accepted interval and the production integrator at each resolution.
    const duration=last.time-first.time;
    if(duration>0)study={formula:'g(v,v) at λ = '+f(last.time)+'  (RK4)',reference:first.speedSquared,run(n){
      const stepSize=duration/n;
      const path=sphere?solveGeodesic({radius:params.radius,initial:[...q,...u],duration,stepSize}):
        solveGenericGeodesic({manifold:rt,initialCoordinates:q,initialVelocity:u,duration,stepSize});
      const end=path.samples.at(-1);
      if(Math.abs(end.time-duration)>1e-12*Math.max(1,duration))throw Error('该步长提前终止 / Step terminated early: '+path.status);
      return end.speedSquared;
    }};
    items.push(measure(pair('测地线速度守恒','Geodesic speed conservation'),'Δ = g(v,v)end − g(v,v)start',
      ['N = '+trajectory.samples.length,'h = '+f(s.geodesic.stepSize),'status = '+trajectory.status,'initial = '+f(first.speedSquared)],last.speedSquared,first.speedSquared));}
  const tr=model.parallelTransport;
  if(tr?.samples?.length){const start=tr.samples[0],end=tr.samples.at(-1);
    if(tr.initialPathTangent&&tr.initialVector){
      // Transport may start on a drawn path, away from the selected probe.
      if(!sphere||Math.hypot(...start.position.slice(0,2))>1e-5*params.radius){
        const startQ=sphere?sphericalCoordinates(start.position):null;
        const coords=sphere?[startQ.theta,startQ.phi]:start.coordinates;
        const basis=sphere?null:rt.basis(coords);
        const project=v=>{
          if(sphere)return tangentComponents(params.radius,...coords,v);
          const cov=basis.map(row=>row.reduce((total,x,i)=>total+x*v[i],0));
          return rt.metric.at(coords).inverse.map(row=>row.reduce((total,x,i)=>total+x*cov[i],0));
        };
        const startField=surfaceField(rt,coords,project(tr.initialPathTangent),axes);
        startField.vector=project(tr.initialVector);
        for(const i of [0,1]){
          const result=componentReview(startField,'transport',[i]);
          items.push(measure(pair('起点输运方程 · '+axes[i],'Initial transport RHS · '+axes[i]),
            'dVⁱ/dλ = −Σⱼₖ Γⁱⱼₖ uʲVᵏ',['q = '+vec(coords),'u = '+vec(startField.u),'V = '+vec(startField.vector),...result.terms],result.value));
        }
      }
    }
    if(Number.isFinite(end.normSquared))items.push(measure(pair('输运范数','Transport norm conservation'),'∇ᵤV = 0  ⇒  g(V,V)end = g(V,V)start',
      ['status = '+tr.status,'N = '+tr.samples.length,'V₀ = '+vec(start.components??start.vector),'Vend = '+vec(end.components??end.vector)],end.normSquared,start.normSquared));}
  if(Number.isFinite(tr?.holonomyAngle)){
    items.push(measure(pair('闭路输运角','Closed-loop holonomy'),'Δα = atan2(n·(V₀×V₁), V₀·V₁)',
      ['V₀ = '+vec(tr.initialVector),'V₁ = '+vec(tr.finalVector)],tr.holonomyAngle,undefined,'rad'));
  }
  if(sphere)field.scalarReference=2/params.radius**2;
  if(s.manifoldId==='torus')field.scalarReference=2*Math.cos(q[1])/(params.r*(params.R+params.r*Math.cos(q[1])));
  if(s.manifoldId==='saddle')field.scalarReference=-2/(params.a**2*(1+(q[0]**2+q[1]**2)/params.a**2)**2);
  if(['plane','cylinder'].includes(s.manifoldId))field.scalarReference=0;
  field.kretschmannReference=field.scalarReference**2;
  return {field,params:{model:s.manifoldId,...params},items,study};
}
function sculptRead(s,live){
  const rt=live.rt??surfaceRuntime(s.work.shape),j=jet(s.work.shape,...s.q),sf=shapeFields(j),info=rt.inspect(s.q);
  let field=surfaceField(rt,s.q,null,['u','v']);field.scalarReference=2*sf.K;
  const items=[measure(pair('雕刻点的高斯曲率','Gaussian curvature at probe'),'K = (fᵤᵤ fᵥᵥ − fᵤᵥ²)/(1 + fᵤ² + fᵥ²)²',
    ['(f,fᵤ,fᵥ,fᵤᵤ,fᵤᵥ,fᵥᵥ) = '+vec(Array.from(j)),'det Hess = '+f(j[3]*j[5]-j[4]**2),'det g = '+f(sf.det)],sf.K,info.gaussianCurvature),
    measure(pair('主曲率与平均曲率','Principal and mean curvature'),'H = (κ₁+κ₂)/2',['κ = '+vec(sf.principal)],sf.H,(sf.principal[0]+sf.principal[1])/2)];
  if(live.exp){const exp=live.exp,v=exp.runs[0].samples[live.i],at=surfaceField(rt,v.coordinates,v.velocity??v.vector,['u','v']);
    if(exp.kind==='transport'){at.u=v.velocity;at.vector=v.vector;}
    field=at;field.scalarReference=2*rt.inspect(v.coordinates).K;
    if(at.u&&exp.kind!=='transport')items.unshift(normItem(at,v.normSquared??v.speedSquared));
    if(exp.kind==='spacetime')items.unshift(measure(pair('时空乘积的范数','Spacetime product normalization'),'g(U,U) = −(dt/dλ)² + gᵢⱼuⁱuʲ',['t = '+f(v.t),'q = '+vec(v.coordinates),'w = '+f(v.w)],v.signed,exp.causal==='null'?0:-1));
    if(exp.kind==='deviation'){const b=exp.runs[1].samples[live.i];
      const delta=b.coordinates.map((n,i)=>n-v.coordinates[i]);
      const distance=componentReview({...at,u:delta},'norm',[]);items.unshift(measure(pair('邻近轨迹的局部距离平方','Local squared separation'),'|ξ|² ≈ gᵢⱼ Δqⁱ Δqʲ',['Δq = '+vec(delta),...distance.terms],distance.value));}
  }
  return {field,params:{mode:live.mode,controls:s.work.shape.points.length},items};
}
function clockRead(s,live){
  const {clock,mode,back}=live,frame=s.chartId,cfg=s.config;
  const field=lorentzField(s.runtime.inChart(frame),clock.moving[frame],s.frames[frame].velocity);field.scalarReference=0;
  const items=[measure(pair('运动钟的固有时','Elapsed moving-clock proper time'),'τ = Δt √(1−v²)',
    ['Δt = '+f(clock.elapsed),'v/c = '+f(cfg.speed),'√(1−v²) = '+f(Math.sqrt(1-cfg.speed**2))],clock.moving.properSeconds,clock.elapsed*Math.sqrt(1-cfg.speed**2),'s')];
  if(mode==='twins'){
    const trip=twinJourney(s.runtime,cfg,back),T=cfg.duration;
    items.unshift(measure(pair('双生子重逢','Twin reunion'),'τtrip = τout + τback',
      ['tturn = '+f(trip.turn),'τout = '+f(trip.tau1),'τback = '+f(trip.tau2)],trip.tau1+trip.tau2,
      trip.turn*Math.sqrt(1-cfg.speed**2)+(T-trip.turn)*Math.sqrt(1-back**2),'s'));
  }else if(mode==='rod'||mode==='simultaneous'){
    const rod=rodEvents(cfg.initial,1,s.beta),gamma=1/Math.sqrt(1-s.beta**2);
    items.unshift(measure(pair('量杆与同时性','Rod and simultaneity'),mode==='rod'?'L′ = L/γ':'Δt′ = −γβL',
      ['L = 1 ls','β = '+f(s.beta),'γ = '+f(gamma)],mode==='rod'?rod.movingPair.delta[1]:rod.labPair.delta[0],mode==='rod'?1/gamma:-gamma*s.beta,mode==='rod'?'ls':'s'));
  }
  return {field,params:{experiment:mode,frame},items};
}
function pathRead(s){
  if(!s.selectedEvent)noPoint();
  const v=s.selectedEvent.sample,line=s.worldlinesById[s.selectedWorldlineId],rt=s.runtime.inChart(v.event.chartId);
  const field=lorentzField(rt,v.event.q,v.u);
  const items=[normItem(field,v.normSquared)];field.scalarReference=0;
  const diagnostics=line.diagnostics??line.segments[s.selectedEvent.segment]?.diagnostics;
  if(diagnostics?.acceptedSteps&&Number.isFinite(diagnostics.maxAbsoluteDrift)){
    items.push(measure(pair('轨迹积分的范数漂移','Trajectory norm drift'),'maxₖ |g(uₖ,uₖ) − g(u₀,u₀)|',
      ['Naccepted = '+diagnostics.acceptedSteps,'Nrejected = '+diagnostics.rejectedSteps,
        'g(u₀,u₀) = '+f(diagnostics.initialSignedNorm),'status = '+line.integrationStatus],diagnostics.maxAbsoluteDrift,0));
  }
  if(rt.id==='minkowski'&&Number.isFinite(v.properTime)){
    let proper=0;const steps=[];
    for(const segment of line.segments){
      const start=segment.samples[0],last=segment.samples.at(-1);
      if(start.lambda>=v.lambda)break;
      const dt=Math.min(v.lambda,last.lambda)-start.lambda;
      const contribution=dt*Math.sqrt(Math.max(0,-start.normSquared));
      proper+=contribution;steps.push('Δλ = '+f(dt)+'   g(u,u) = '+f(start.normSquared)+'   Δτ = '+f(contribution));
    }
    if(!steps.length)steps.push('λ = 0, τ = 0');
    items.unshift(measure(pair('分段惯性运动的固有时','Proper time over inertial segments'),'τ = Σ Δλ √(−g(u,u))',steps,v.properTime,proper));
  }
  if(rt.id==='schwarzschild'){
    field.kretschmannReference=48*rt.parameters.m**2/field.q[1]**6;
    if(line.role==='observer')items.unshift(measure(pair('静止钟固有时','Static-clock proper time'),'τ = Δt √(1−2m/r)',
      ['Δt = '+f(v.lambda),'m = '+f(rt.parameters.m),'r = '+f(field.q[1])],v.properTime,v.lambda*Math.sqrt(1-2*rt.parameters.m/field.q[1])));
  }
  if(rt.id==='schwarzschild'&&line.first){
    const g=unwrap(rt.at(field.q)).g,u=field.u;
    for(const [k,sign,name] of [[0,-1,'E'],[3,1,'L']]){
      const terms=g[k].map((x,i)=>sign*x*u[i]);
      items.push(measure([name,name],name+' = '+(sign<0?'−':'')+'Σⱼ g['+k+',j] uʲ',
        terms.map((v,i)=>'j='+i+'   '+f(sign*g[k][i])+' × '+f(u[i])+' = '+f(v)),terms.reduce((x,y)=>x+y),line.first[name]));
    }
  }
  return {field,items,params:{line:line.name,λ:v.lambda,τ:v.properTime,...rt.parameters}};
}
export function experimentReadings(lab,session,live={}){
  const s=session.getState?.()??session;
  if(lab==='geometry')return geometryRead(s,live);
  if(lab==='sculptor')return sculptRead(s,live);
  if(lab==='spacetime')return clockRead(s,live);
  if(lab==='navigator')return pathRead(displayedState(s));
  if(lab==='schwarzschild')return pathRead(s);
  if(lab==='whitehole'){
    const r=kruskalRead(s.m,live.point,live.sample);
    if(s.mode==='causal'){
      const dt=s.b[0]-s.a[0],dx=s.b[1]-s.a[1];
      r.items.unshift(measure(pair('径向因果判据','Radial causal sign'),'−ΔU ΔV = ΔX²−ΔT²',
        ['A = '+vec(s.a),'B = '+vec(s.b),'ΔU = '+f(dt-dx),'ΔV = '+f(dt+dx)],-(dt-dx)*(dt+dx),dx*dx-dt*dt));
    }
    return r;
  }
  if(lab==='wormhole'){
    const p=live.probe??live.sample?.q;if(!p)noPoint();
    if(s.model==='er')return kruskalRead(s.a/2,p,live.probe?null:live.sample);
    const field=lorentzField(live.rt,p,live.probe?null:live.sample.u),r=Math.hypot(p[1],s.a);
    const g=field.metric(p).g;
    const items=[measure(pair('喉部与面积半径','Throat and areal radius'),'r² = ℓ² + a²',['ℓ = '+f(p[1]),'a = '+f(s.a),'r = '+f(r)],r*r,g[2][2]),
      measure(pair('静止钟速率','Static clock rate'),'dτ/dt = exp(αa²/r²)',['α = '+f(s.alpha),'a²/r² = '+f((s.a/r)**2)],Math.exp(s.alpha*(s.a/r)**2),Math.sqrt(-g[0][0]))];
    if(field.u)items.push(normItem(field,live.sample.normSquared));
    const ray=live.ray;
    if(Number.isFinite(ray?.angle)&&Number.isFinite(ray.reference))items.push({...measure(pair('选中光线的 GPU 与 CPU 偏折角','Selected ray GPU and CPU bending angles'),
      '|Δψ| = |ψGPU − ψCPU|',['b = '+f(ray.b),'ψGPU = '+f(ray.angle),'ψCPU = '+f(ray.reference)],ray.angle,ray.reference,'rad'),gpu:true});
    return {field,params:{a:s.a,alpha:s.alpha,model:s.model},items};
  }
  if(lab==='kerr'){
    const {sample,path}=live,q=sample?.slice(0,4)??[0,s.radius*s.m,s.latitude*Math.PI/180,0];
    const field=lorentzField(unwrap(kerrRuntime(s.m,s.chi)),q,sample?.slice(5)),a=s.chi*s.m;
    const horizon=boundaries(s.m,s.chi,q[2]).plus;field.scalarReference=0;
    const items=[measure(pair('外视界方程','Outer horizon equation'),'Δ(r₊) = r₊²−2Mr₊+a²',
      ['M = '+f(s.m),'a = χM = '+f(a),'r₊ = M(1+√(1−χ²)) = '+f(horizon)],horizon*horizon-2*s.m*horizon+a*a,0)];
    if(s.subject==='photon'&&Number.isFinite(path?.shift)){
      const r=path.hit*s.m,omega=circularOmega(r,s.m,a,s.retro);
      const disk=field.metric([0,r,Math.PI/2,0]).g;
      const clock=Math.sqrt(-(disk[0][0]+2*omega*disk[0][3]+omega**2*disk[3][3]));
      items.push(measure(pair('盘面发射的频移','Frequency shift from the disk'),
        'νobs/νem = √[−(gₜₜ+2Ωgₜφ+Ω²gφφ)] / |E−ΩLz|',
        ['r = '+f(r),'Ω = '+f(omega),'1/Uᵗ = '+f(clock),'E = '+f(path.E),'Lz = '+f(path.L)],
        path.shift,clock/Math.abs(path.E-omega*path.L)));
    }
    if(field.u){
      const g=field.metric(q).g,u=field.u,mu2=s.subject==='photon'||['escape','capture'].includes(s.kind)?0:1;
      const E=-g[0][0]*u[0]-g[0][3]*u[3],L=g[3][0]*u[0]+g[3][3]*u[3];
      items.push(measure(['E','E'],'E = −gₜₜ uᵗ − gₜφ uφ',[vec(g[0]),'u = '+vec(u)],E,path.E),
        measure(['Lz','Lz'],'Lz = gφₜ uᵗ + gφφ uφ',[vec(g[3]),'u = '+vec(u)],L,path.L));
      const ptheta=g[2][2]*u[2];
      items.push(measure(['Carter Q','Carter Q'],'Q = pθ² + cos²θ [a²(μ²−E²) + Lz²/sin²θ]',
        ['pθ = '+f(ptheta),'θ = '+f(q[2]),'μ² = '+mu2],ptheta**2+Math.cos(q[2])**2*(a*a*(mu2-E*E)+(L/Math.sin(q[2]))**2),path.Q));
    }
    return {field,params:{m:s.m,χ:s.chi,subject:s.subject},items};
  }
  if(lab==='appearance'){
    const r=live.observerRadius,m=blackHoleMass.metres,angle=shadowAngle(r),f0=1-2/r;
    const object=motionObjects(s.motion).find(o=>o.id===s.motion.selected),sample=object&&motionSample(object,s.motion.time,s.motion.timeAxis);
    const rt=sample?object.line.runtime.inChart(sample.event.chartId):unwrap(schwarzschildRuntime(1,m));
    const field=lorentzField(rt,sample?.event.q??[0,r,s.inclination*Math.PI/180,0],sample?.u);
    const items=[measure(pair('相机的阴影角半径','Camera shadow half-angle'),'sin α = 3√3 √(1−2/R)/R',
      ['R = rcam/m = '+f(r),'f = '+f(f0),'α = '+f(angle)+' rad'],Math.sin(angle),3*Math.sqrt(3*f0)/r)];
    if(sample)items.push(normItem(field,sample.normSquared));
    return {field,params:{'m (metres)':m,'rcam/m':r},items};
  }
  if(lab==='cosmology'){
    const {at,obs}=live,p=s.p,h=p.h0/70,a=s.a,field=lorentzField(flrwRuntime(p),live.q,[1,0,0,0]);
    const terms=[p.r/a**4,p.m/a**3,p.k/a**2,p.L];
    field.scalarReference=6*(at.acc/a+at.H**2-p.k*h*h/a**2);
    const items=[measure(pair('弗里德曼膨胀率','Friedmann expansion'),'H² = (H₀/70)² (Ωr/a⁴ + Ωm/a³ + Ωk/a² + ΩΛ)',
      ['a = '+f(a),'H₀/70 = '+f(h),'Ω terms = '+vec(terms)],at.H**2,h*h*terms.reduce((x,y)=>x+y),'(H70)²')];
    if(obs.ao)items.push(measure(pair('接收红移','Received redshift'),'z = aobs/aemit − 1',['aobs = '+f(obs.ao),'aemit = '+f(obs.ae)],obs.z,1/obs.frequency-1),
      measure(pair('光度距离','Luminosity distance'),'Dᴸ = (1+z)² Dᴬ',['z = '+f(obs.z),'Dᴬ = '+f(obs.da)],obs.dl,(1+obs.z)**2*obs.da,'c/H70'));
    if(live.currentTrack){
      const sample=live.currentTrack,trackField=lorentzField(flrwRuntime(p),sample.event.q,sample.u);
      const norm=normItem(trackField,sample.normSquared);
      norm.title=pair('轨迹采样点的切向量范数平方','Tangent norm at the trajectory sample');
      norm.steps.unshift('q = '+vec(sample.event.q),'u = '+vec(sample.u));items.push(norm);
    }
    return {field,params:{...p,a,reception:obs.status},items};
  }
  if(lab==='waves'){
    const {event,model}=live;
    const orbit=event.orbit,M=model.bin?.M;
    const orbital=orbit&&measure(pair('双星轨道频率','Binary orbital frequency'),'fGW = √(M/R³)/π',
      ['M = '+f(M)+' s','R = '+f(orbit.R)+' light-seconds'],orbit.f,Math.sqrt(M/orbit.R**3)/Math.PI,'Hz');
    if(!event.wave){
      const steps=['t = '+f(event.t)+' s','D/c = '+f(model.bin.D)+' s',s.epoch==='source'?'u = t − D/c':'u = t (arrival offset)'];
      return {params:{epoch:s.epoch,status:event.state},items:[measure(pair('推迟时间（无接收波形）','Retarded time (no received waveform)'),steps[2],steps,event.u,undefined,'s'),...(orbital?[orbital]:[])]};
    }
    const w=event.wave,b=model.b,arms=model.arms,hp=w.plus[0],hc=w.cross[0],g=linearized(jets(w,b));
    const channel=s.exp==='cross'?1:0,pol=channel?'×':'₊',strain=channel?hc:hp;
    const items=[measure(pair('测地线偏离 ' +pol,'Geodesic deviation '+pol),'δξ'+pol+'/ξ₀ = h'+pol+'/2',['t = '+f(event.t)+' s','h'+pol+' = '+f(strain),'RK4 samples = '+model.samples.length],event.dev[channel],strain/2)];
    if(event.det?.status==='valid')items.unshift(measure(pair('干涉仪应变','Interferometer strain'),'ΔL/L = F₊h₊ + F×h×',['F = '+vec(arms.F),'h = '+vec([hp,hc]),'F₊h₊ = '+f(arms.F[0]*hp),'F×h× = '+f(arms.F[1]*hc)],event.det.diff/s.p.length,arms.F[0]*hp+arms.F[1]*hc),
      measure(pair('干涉相位','Interferometer phase'),'Δφ = 4π ΔL/λlaser',['ΔL = '+f(event.det.diff)+' m','λlaser = '+f(s.p.laser)+' nm'],event.det.phase,4*Math.PI*event.det.diff/(s.p.laser*1e-9),'rad'));
    items.push(measure(pair('线性潮汐张量','Linear tidal tensor'),'Rⁱ₀ⱼ₀ = −½ (h″₊ e₊ᵢⱼ + h″× e×ᵢⱼ)',['i=j=x','h″ = '+vec([w.plus[2],w.cross[2]]),'e₊xx, e×xx = '+vec([b.plus[0][0],b.cross[0][0]])],g.R[1][0][1][0],-.5*(w.plus[2]*b.plus[0][0]+w.cross[2]*b.cross[0][0]),'s⁻²'));
    if(orbital)items.push(orbital);
    const polarization=channel?'cross':'plus',w0=model.sample(0)[polarization],end=event.u;
    if(s.exp==='noiseExp'){
      const row=model.samples[Math.min(model.samples.length-1,Math.round(end*model.fs))];
      if(Number.isFinite(row?.mixed))items.push(measure(pair('采样噪声与应变','Sampled noise and strain'),'s = hdet + n',
        ['tsample = '+f(row.t),'hdet = '+f(row.strain),'n = '+f(row.noise)],row.mixed,row.strain+row.noise));
    }
    return {params:{model:s.p.kind,epoch:s.epoch,'t (s)':event.t,'fs (Hz)':model.fs},items,
      study:{label:'δξ₊/ξ₀',formula:pol+' : h(0)/2 + t ḣ(0)/2 + ½ ∫₀ᵗ(t−x) ḧ(x) dx',reference:strain/2,
        run:n=>w0[0]/2+end*w0[1]/2+simpson(end,n,x=>(end-x)*model.sample(Math.min(end,x))[polarization][2]/2)}};
  }
  if(lab==='schwarzschildScience'){
    if(s.tab==='dust'){
      const b=dustBall(s.R0),v=b.at(s.eta),j=b.matching(s.eta);
      const eta=s.eta;
      return {params:{'R₀/m':s.R0,'η':eta,'χ₀':b.chi0},study:{label:'τ/tM',formula:'τ(η) = ∫₀^η a(x) dx',reference:v.tau,run:n=>simpson(eta,n,x=>b.at(Math.min(x,eta)).a)},items:[
        measure(pair('表面包围质量','Enclosed surface mass'),'m(χ₀) = A sin³χ₀ / 2',['A = '+f(b.A),'sinχ₀ = '+f(Math.sin(b.chi0))],v.mass,1),
        measure(pair('尘埃密度与膨胀','Dust density and evolution'),'ȧ² + 1 = 8πρa²/3',['a = '+f(v.a),'ȧ = '+f(v.adot),'ρ = '+f(v.rho)],v.adot**2+1,8*Math.PI*v.rho*v.a**2/3),
        measure(pair('表面固有时匹配','Surface proper-time matching'),'−f (dv/dτ)² + 2(dv/dτ)(dR/dτ) = −1',['R = '+f(v.R),'dR/dτ = '+f(v.Rdot),'E = '+f(Math.sqrt(1-2/s.R0))],j.properTime-1,-1)]};
    }
    const e=observerEvent(s.r,s.start),rt=unwrap(schwarzschildRuntime(1,blackHoleMass.metres)).inChart('ingoing-ef');
    const field=lorentzField(rt,[e.v,s.r,Math.PI/2,0],e.u);field.scalarReference=0;field.normReference=-1;field.kretschmannReference=48/s.r**6;
    return {field,params:{'r/m':s.r,'r₀/m':s.start},items:[normItem(field,-1),
      measure(pair('比能守恒','Specific energy'),'E = (1−2/r) Uᵛ − Uʳ',['U = '+vec(e.u),'f = '+f(1-2/s.r)],e.E,1)]};
  }
  throw Error('Unknown scientific laboratory');
}
