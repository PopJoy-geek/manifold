import {computeRiemannCurvature} from '../../math/curvatureEngine.js';
import {classifyMetric} from '../../math/matrix.js';
import {contractRiemann} from '../../math/lorentzian/curvature.js';
import {componentReview} from '../../math/calculationReview.js';
import {background} from '../../math/lorentzian/spacetimes/flrw.js';
import {fieldFor} from './models.js';
const sum=xs=>xs.reduce((a,b)=>a+b,0);
export const valueAt=(tensor,indices)=>indices.reduce((v,i)=>v[i],tensor);
export function calculate(c){
  const {q,h,lambda}=c,n=q.length,ids=q.map((_,i)=>i);
  if(!(h>=1e-7&&h<=.02&&Number.isFinite(lambda)))throw RangeError('步长或 Λ 无效 / Invalid step or Λ');
  const f=fieldFor(c),{g,inverse}=f.metric(q),gamma=f.connection(q),classification=classifyMetric(g);
  const matrix=fn=>ids.map(i=>ids.map(j=>fn(i,j)));
  const curvature=computeRiemannCurvature({metric:{at:p=>({components:f.metric(p).g})},christoffel:{at:p=>f.connection(p)},coordinates:q,relativeStep:h});
  const {riemann,lowered,dGamma,symmetryResidual,stepDifference}=curvature;
  const ricci=matrix((i,j)=>sum(ids.map(k=>riemann[k][i][k][j])));
  const scalar=sum(matrix((i,j)=>inverse[i][j]*ricci[i][j]).flat());
  const half=matrix((i,j)=>.5*scalar*g[i][j]),einstein=matrix((i,j)=>ricci[i][j]-half[i][j]);
  const stress=n===4&&classification.kind==='lorentzian'?matrix((i,j)=>(einstein[i][j]+lambda*g[i][j])/(8*Math.PI)):null;
  const dg=f.derivatives?.(q)??ids.map(k=>matrix((i,j)=>componentReview(f,'derivative',[k,i,j],true,h).value));
  let compatibility=0,bianchi=0,ricciSymmetry=0,gammaSymmetry=0,einsteinSymmetry=0;
  for(const i of ids)for(const j of ids){
    ricciSymmetry=Math.max(ricciSymmetry,Math.abs(ricci[i][j]-ricci[j][i]));
    einsteinSymmetry=Math.max(einsteinSymmetry,Math.abs(einstein[i][j]-einstein[j][i]));
    for(const k of ids){
      gammaSymmetry=Math.max(gammaSymmetry,Math.abs(gamma[i][j][k]-gamma[i][k][j]));
      compatibility=Math.max(compatibility,Math.abs(dg[k][i][j]-sum(ids.map(l=>gamma[l][k][i]*g[l][j]+gamma[l][k][j]*g[i][l]))));
      for(const l of ids) bianchi=Math.max(bianchi,Math.abs(riemann[i][j][k][l]+riemann[i][k][l][j]+riemann[i][l][j][k]));
    }
  }
  const identity=matrix((i,j)=>sum(ids.map(k=>g[i][k]*inverse[k][j])));
  const checks={inverse:Math.max(...matrix((i,j)=>Math.abs(identity[i][j]-Number(i===j))).flat()),compatibility,bianchi,ricciSymmetry,gammaSymmetry,einsteinSymmetry,symmetryResidual,stepDifference};
  const refs=[];
  const check=(label,actual,expected)=>refs.push({label,actual,expected,error:Math.abs(actual-expected)});
  if(['plane','cylinder','sphere','stereo'].includes(c.id))check('R',scalar,['sphere','stereo'].includes(c.id)?2/c.params.radius**2:0);
  if(n===2&&['sphere','stereo','plane','cylinder'].includes(c.id))check('K',scalar/2,['sphere','stereo'].includes(c.id)?1/c.params.radius**2:0);
  if(n===2)check('max |G|',Math.max(...einstein.flat().map(Math.abs)),0);
  if(['cartesian','polar','boosted'].includes(c.id))check('max |Rⁱⱼₖₗ|',Math.max(...riemann.flat(3).map(Math.abs)),0);
  if(['static','ingoing-ef','ks','kerr','kerrKS'].includes(c.id)){
    check('max |Ric|',Math.max(...ricci.flat().map(Math.abs)),0);
    const r=q[1],z=(c.params.chi??0)*c.params.m*Math.cos(q[2]);
    check('Rₐᵦ𝒸𝒹Rᵃᵇᶜᵈ',contractRiemann(lowered,inverse),48*c.params.m**2*(r**6-15*r**4*z**2+15*r*r*z**4-z**6)/(r*r+z*z)**6);
  }
  if(c.id==='flrw'){
    const bg=background(c.params),a=bg.atTime(q[0]),state=bg.states(a),curvature=state.H**2+bg.K/a**2;
    check('G₀₀',einstein[0][0],3*curvature);
    check('ρ_eff, e₀',stress[0][0],(3*curvature-lambda)/(8*Math.PI));
    check('p_eff, eᵣ',stress[1][1]/g[1][1],(lambda-2*state.acc/a-curvature)/(8*Math.PI));
  }
  if(c.id==='ellis'){
    const N=Math.sqrt(-g[0][0]),B=Math.sqrt(g[1][1]),ell=q[1],a=c.params.a,R2=ell**2+a**2;
    const radial=(einstein[0][0]/N**2+2*einstein[0][1]/(N*B)+einstein[1][1]/B**2);
    const phiPrime=-2*c.params.alpha*a*a*ell/R2**2;
    check('8π T(k,k), k=e₀+eᵣ',radial,2*(ell*phiPrime/R2-a*a/R2**2));
  }
  if(c.id==='ellis'&&c.params.alpha===0){
    const R2=q[1]**2+c.params.a**2;
    check('8π T(k,k), k=(1,1,0,0)',einstein[0][0]+2*einstein[0][1]+einstein[1][1],-2*c.params.a**2/R2**2);
  }
  return {warnings:curvature.warnings,analyticDerivatives:!!f.analyticDerivatives,g,inverse,identity,dg,gamma,dGamma,riemann,lowered,ricci,scalar,half,einstein,stress,checks,refs,...classification};
}
export function derivativeTrace(c,stage,indices){
  const f=fieldFor(c);
  if(stage==='dg')return componentReview(f,'derivative',indices,true,c.h);
  const [axis,...rest]=indices;
  const read=p=>valueAt(f.connection(p),rest);
  const {q}=c,h=c.h*Math.max(1,Math.abs(q[axis]));
  const rows=[h,h/2].map(step=>{
    const lo=q.slice(),hi=q.slice();lo[axis]-=step;hi[axis]+=step;
    const a=read(lo),b=read(hi);
    return {step,lo,hi,a,b,d:(b-a)/(hi[axis]-lo[axis])};
  });
  return {rows,richardson:(4*rows[1].d-rows[0].d)/3};
}
