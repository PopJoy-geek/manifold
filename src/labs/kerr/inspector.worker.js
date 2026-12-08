import { contractRiemann,curvatureAt } from '../../math/lorentzian/curvature.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { kerrRuntime,isco,geometry } from '../../math/lorentzian/spacetimes/kerr.js';
import { cameraRay,orbitLaunch,integrate,momentum,diskShift,oblate } from '../../math/lorentzian/spacetimes/kerrGeodesics.js';

let cached;
function metricAt(m,chi,q){
  const key=[m,chi,q[1],q[2]].join('/');
  if(key===cached?.key)return cached.data;
  const rt=unwrap(kerrRuntime(m,chi)),{g,inverse,determinant}=unwrap(rt.at(q));
  const curv=unwrap(curvatureAt(rt,rt.event(q)));
  const data={g,inverse,determinant,gamma:unwrap(rt.connectionAt(q)).gamma,
    ricci:curv.ricci,scalar:curv.scalar,K:contractRiemann(curv.lowered,inverse)};
  cached={key,data};return data;
}
function cart(sample,a){return oblate(sample[1],sample[2],sample[3],a);}
// Compare local ZAMO sky directions in axes aligned by the auxiliary oblate
// coordinates. At finite distance such a comparison needs an explicit convention.
function skyTangent(ray,state){
  const [,r,h,phi]=state,{a,m}=ray;
  const {sigma,delta,omega,circumferenceRadius,s,c}=geometry(r,h,m,a);
  const [ut,ur,uh,up]=momentum(ray,state),rho=Math.hypot(r,a),root=Math.sqrt(sigma);
  const radial=ur*Math.sqrt(sigma/delta),polar=uh*root,azimuthal=circumferenceRadius*(up-omega*ut);
  const vxy=(radial*r*s+polar*rho*c)/root,vz=(radial*rho*c-polar*r*s)/root;
  const norm=Math.hypot(radial,polar,azimuthal),cp=Math.cos(phi),sp=Math.sin(phi);
  return [(vxy*cp-azimuthal*sp)/norm,(vxy*sp+azimuthal*cp)/norm,vz/norm];
}
self.onmessage=({data:{id,task,s}})=>{
  try{
    let result;
    if(task==='metric'){
      result=metricAt(s.m,s.chi,[0,s.radius*s.m,s.latitude*Math.PI/180,0]);
    }else{
      const photon=task==='photon';
      const ray=photon?cameraRay(s,...s.pixel):orbitLaunch(s);
      const trace=integrate(ray,{step:photon?.0025:.004,duration:(photon?9:3.5)/s.m});
      const {samples,reason,crossings}=trace;
      const hit=crossings.find(hit=>s.disk && hit.r/s.m>=isco(1,s.chi,s.retro)+s.offset && hit.r/s.m<=s.outer);
      const rt=unwrap(kerrRuntime(s.m,s.chi)),p=momentum(ray,ray.state),g=unwrap(rt.at(ray.state.slice(0,4))).g;
      const norm=p.reduce((n,v,i)=>n+v*g[i].reduce((sum,x,j)=>sum+x*p[j],0),0);
      const xyz=samples.map(q=>cart(q,ray.a).map(x=>x/s.m));
      let deflection=null;
      if(reason==='escaped' && xyz.length>2){
        const u=skyTangent(ray,samples[0]),v=skyTangent(ray,samples.at(-1));
        deflection=Math.acos(Math.min(1,Math.max(-1,u.reduce((sum,n,i)=>sum+n*v[i],0))))*180/Math.PI;
      }
      result={reason,deltaPhi:samples.at(-1)[3]-samples[0][3],axisPasses:trace.axisPasses,E:ray.E,L:ray.L,Q:ray.Q,p,norm,deflection,shift:hit?diskShift(ray,hit.r,s.retro):null,
        hit:hit?.r/s.m,order:hit?.order,xyz,samples:samples.map(q=>[q[0],q[1],q[2],q[3],q[6],...momentum(ray,q)])};
    }
    postMessage({id,task,result});
  }catch(error){postMessage({id,task,error:error.message});}
};
