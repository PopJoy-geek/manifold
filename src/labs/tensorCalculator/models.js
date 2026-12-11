import {createMetricKernel} from '../../math/metricKernel.js';
import {createChristoffelEngine} from '../../math/christoffelEngine.js';
import {createManifoldRuntime} from '../../math/manifolds/index.js';
import {lorentzField,surfaceField} from '../../math/calculationReview.js';
import {unwrap} from '../../math/lorentzian/results.js';
import {minkowskiRuntime} from '../../math/lorentzian/spacetimes/minkowski.js';
import {schwarzschildRuntime} from '../../math/lorentzian/spacetimes/schwarzschild.js';
import {kerrRuntime} from '../../math/lorentzian/spacetimes/kerr.js';
import {flrwRuntime} from '../../math/lorentzian/spacetimes/flrw.js';
import {wormholeRuntime} from '../../math/lorentzian/spacetimes/wormhole.js';
import {stereographicMetric,stereographicChristoffel} from '../../math/stereographic.js';
import {kruskalRuntime} from '../../math/lorentzian/spacetimes/kruskal.js';
import {surfaceRuntime} from '../sculptor/model.js';
import {expression} from './expression.js';
const model=(title,axes,q,params,line)=>({title,axes,q,params,line});
const polar=['t','r','θ','φ'],p=[0,6,1.2,0];
export const models={
 plane:model(['平面','Plane'],['x','y'],[0,0],{},'dx^2+dy^2'),
 cylinder:model(['圆柱','Cylinder'],['θ','z'],[1,0],{radius:1.2},'a^2d\\theta^2+dz^2'),
 sphere:model(['球面','Sphere'],['θ','φ'],[1.1,.3],{radius:1},'a^2(d\\theta^2+\\sin^2\\theta d\\phi^2)'),
 stereo:model(['球面 · 立体投影','Stereographic sphere'],['u','v'],[.2,.3],{radius:1},'\\lambda^2(du^2+dv^2)'),
 torus:model(['环面','Torus'],['u','v'],[.2,1],{R:2,r:.75},'(R+r\\cos v)^2du^2+r^2dv^2'),
 saddle:model(['鞍面','Saddle'],['u','v'],[.3,.5],{a:1},'du^2+dv^2+(u\\,du-v\\,dv)^2/a^2'),
 cartesian:model(['平直时空 · 直角坐标','Cartesian Minkowski'],['t','x','y','z'],[0,1,0,0],{},'-dt^2+dx^2+dy^2+dz^2'),
 boosted:model(['平直时空 · 运动标架','Boosted Minkowski'],['t′','x′','y′','z′'],[0,1,0,0],{beta:.6},"-dt'^2+dx'^2+dy'^2+dz'^2"),
 polar:model(['平直时空 · 球坐标','Spherical Minkowski'],polar,p,{},'-dt^2+dr^2+r^2d\\Omega^2'),
 static:model(['史瓦西 · 静态','Schwarzschild · static'],polar,p,{m:1},'-fdt^2+dr^2/f+r^2d\\Omega^2'),
 'ingoing-ef':model(['史瓦西 · 入射 EF','Schwarzschild · ingoing EF'],['v',...polar.slice(1)],p,{m:1},'-fdv^2+2dv\\,dr+r^2d\\Omega^2'),
 ks:model(['史瓦西 · 穿透视界 KS','Schwarzschild · ingoing KS'],polar,p,{m:1},'-dt^2+dr^2+(2M/r)(dt+dr)^2+r^2d\\Omega^2'),
 'schwarzschild-extension':model(['史瓦西 · 克鲁斯卡尔','Schwarzschild · Kruskal'],['T','X','θ','φ'],[0,1,1.2,0],{m:1},'C(-dT^2+dX^2)+r^2d\\Omega^2'),
 kerr:model(['克尔 · BL','Kerr · BL'],polar,p,{m:1,chi:.7},'g_{tt}dt^2+2g_{t\\phi}dt\\,d\\phi+g_{rr}dr^2+g_{\\theta\\theta}d\\theta^2+g_{\\phi\\phi}d\\phi^2'),
 kerrKS:model(['克尔 · 完整四维 KS','Kerr · full 4D KS'],polar,p,{m:1,chi:.7},'-dt^2+dr^2-2a\\sin^2\\theta dr\\,d\\phi+\\Sigma d\\theta^2+(r^2+a^2)\\sin^2\\theta d\\phi^2+2Mr(dt+dr-a\\sin^2\\theta d\\phi)^2/\\Sigma'),
 flrw:model(['FLRW 宇宙','FLRW universe'],['t','χ','θ','φ'],[0,.5,1.2,0],{h0:70,r:0,m:.3,k:0,L:.7},'-dt^2+a^2[d\\chi^2+S_k^2(\\chi)d\\Omega^2]'),
 ellis:model(['Ellis 虫洞','Ellis wormhole'],['t','ℓ','θ','φ'],[0,0,1.2,0],{a:1,alpha:0},'-e^{2\\Phi}dt^2+d\\ell^2+(a^2+\\ell^2)d\\Omega^2'),
 custom:model(['自定义对称度规','Custom symmetric metric'],['x','y'],[1,.3],{},'g_{ij}dq^idq^j')
};
export function initial(id='sphere'){return {id,...structuredClone(models[id]),lambda:0,scale:1,h:1e-4,expressions:[['1','0'],['0','x^2']]};}
function compiledField(config,fn,derivativeAt){
 const kernel=createMetricKernel(fn,{dimension:config.q.length}),engine=createChristoffelEngine(kernel,{derivativeAt,relativeStep:1e-5});
 return {q:config.q,axes:config.axes,chart:config.id,metric:q=>{const d=kernel.at(q);return {g:d.components,inverse:d.inverse};},connection:q=>engine.at(q),derivatives:engine.derivatives,analyticDerivatives:!!derivativeAt};
}
export function fieldFor(c){
 const {id,params,q,axes}=c;
 if(!q.every(Number.isFinite)||q.length!==axes.length||!Object.values(params).every(Number.isFinite))throw Error('坐标或参数无效 / Invalid coordinates or parameters');
 if(['plane','sphere','torus','saddle','cylinder'].includes(id))return surfaceField(createManifoldRuntime(id,params),q,null,axes);
 if(id==='sculpted')return surfaceField(surfaceRuntime(c.shape),q,null,axes);
 if(id==='custom'){
   const vars=[...axes,...Object.keys(params)],n=axes.length;
   if(n<2||n>4||vars.length>12||new Set(vars).size!==vars.length||vars.some(v=>!(/^[a-zA-Z]\w{0,15}$/.test(v))||v==='pi'))throw Error('变量名称或维数无效 / Invalid variable names or dimension');
   if(c.expressions.length!==n||c.expressions.some(r=>r.length!==n))throw Error('矩阵维数 / Matrix dimensions');
   const f=c.expressions.map(row=>row.map(s=>expression(s,vars)));
   return compiledField(c,x=>{const env={...params,...Object.fromEntries(axes.map((v,i)=>[v,x[i]]))};return f.map(row=>row.map(fn=>fn(env)));});
 }
 if(id==='stereo'){const f=compiledField(c,x=>stereographicMetric(params.radius,...x));f.connection=x=>stereographicChristoffel(params.radius,...x);return f;}
 if(['polar','ks','kerrKS'].includes(id)){
   return compiledField(c,([,r,t])=>{
     const m=params.m??0,chi=params.chi??0;
     if(r<=0||t<=0||t>=Math.PI||Math.abs(chi)>1||(id!=='polar'&&m<=0))throw RangeError('坐标或质量、自旋越界 / Chart or parameter domain');
     const a=m*chi,s=Math.sin(t)**2,sigma=r*r+a*a*Math.cos(t)**2,H=2*m*r/sigma;
     return [[H-1,H,0,-H*a*s],[H,1+H,0,-(1+H)*a*s],[0,0,sigma,0],[-H*a*s,-(1+H)*a*s,0,(r*r+a*a+H*a*a*s)*s]];
   });
 }
 let rt;
 if(id==='schwarzschild-extension')rt=kruskalRuntime(params.m);
 else if(id==='kerr')rt=unwrap(kerrRuntime(params.m,params.chi));
 else if(id==='flrw')rt=flrwRuntime(params);
 else if(id==='ellis')rt=wormholeRuntime(params.a,params.alpha);
 else if(['cartesian','boosted'].includes(id))rt=unwrap(minkowskiRuntime(params.beta??.6)).inChart(id);
 else rt=unwrap(schwarzschildRuntime(params.m)).inChart(id);
 return lorentzField(rt,q);
}
