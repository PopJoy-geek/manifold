import { coordinateUnits } from '../units.js';
import { registerModel, modelRuntime } from './catalog.js';

export function boundaries(m, chi, theta) {
  if (!(Number.isFinite(m) && m>0 && Number.isFinite(chi) && Math.abs(chi)<=1 && Number.isFinite(theta))) throw new RangeError('Invalid Kerr parameters');
  const root=Math.sqrt((1-chi)*(1+chi)), plus=m*(1+root);
  return {plus,minus:m*chi*chi/(1+root),ergo:m*(1+Math.sqrt(1-(chi*Math.cos(theta))**2)),omegaH:chi/(2*plus)};
}
export function isco(m,chi,retro=false){
  boundaries(m,chi,0);
  const z=1+Math.cbrt(1-chi*chi)*(Math.cbrt(1+chi)+Math.cbrt(1-chi)), b=Math.sqrt(3*chi*chi+z*z);
  return m*(3+b+(retro?1:-1)*Math.sqrt((3-z)*(3+z+2*b)));
}
export function geometry(r,theta,m,a){
  const s=Math.sin(theta), c=Math.cos(theta), sigma=r*r+a*a*c*c, delta=r*r-2*m*r+a*a;
  const A=(r*r+a*a)**2-a*a*delta*s*s;
  return {s,c,sigma,delta,A,omega:2*m*r*a/A,alpha:Math.sqrt(sigma*delta/A),circumferenceRadius:s*Math.sqrt(A/sigma)};
}
const matrix=(tt,tp,rr,hh,pp)=>[[tt,0,0,tp],[0,rr,0,0],[0,0,hh,0],[tp,0,0,pp]];
const chart={
  id:'bl',name:{en:'Boyer–Lindquist exterior',zh:'Boyer–Lindquist 外部坐标'},
  axes:['t','r','θ','φ'].map((id,i)=>({id,label:id,unit:['s','m','rad','rad'][i],role:i?'space':'time',
    ...[coordinateUnits.seconds,coordinateUnits.metres,coordinateUnits.radians,coordinateUnits.radians][i],...(i===3?{period:2*Math.PI}:{})})),
  domain:([,r,h],{m,chi})=>{
    if(r<=boundaries(m,chi,h).plus+1e-5*m)return {valid:false,boundaryId:'exterior-horizon-limit'};
    return {valid:h>1e-5 && h<Math.PI-1e-5,boundaryId:'polar-axis-conditioning'};
  },
  metricAt:([,r,h],{m,chi})=>{
    const a=m*chi,{s,sigma,delta,A}=geometry(r,h,m,a),f=2*m*r/sigma;
    return matrix(f-1,-a*f*s*s,sigma/delta,sigma,A*s*s/sigma);
  },
  inverseMetricAt:([,r,h],{m,chi})=>{
    const a=m*chi,{s,sigma,delta,A}=geometry(r,h,m,a);
    return matrix(-A/(sigma*delta),-2*m*a*r/(sigma*delta),delta/sigma,1/sigma,(delta-a*a*s*s)/(sigma*delta*s*s));
  },
  metricDerivativeAt:([,r,h],{m,chi})=>{
    const a=m*chi,{s,c,sigma,delta}=geometry(r,h,m,a),f=2*m*r/sigma;
    const zero=()=>matrix(0,0,0,0,0);
    function derivative(dr,ds2){
      const dSigma=2*r*dr-a*a*ds2, dDelta=2*(r-m)*dr,df=(2*m*dr-f*dSigma)/sigma;
      return matrix(df,-a*(df*s*s+f*ds2),(dSigma-sigma*dDelta/delta)/delta,dSigma,
        ds2*(r*r+a*a+2*f*a*a*s*s)+s*s*(2*r*dr+df*a*a*s*s));
    }
    return [zero(),derivative(1,0),derivative(0,2*s*c),zero()];
  },
  futureTimelikeAt:([,r,h],{m,chi})=>{
    const {alpha,omega}=geometry(r,h,m,m*chi);return [1/alpha,0,0,omega/alpha];
  }
};
export const kerr={id:'kerr',dimension:4,signature:[-1,1,1,1],name:{zh:'克尔时空',en:'Kerr spacetime'},
  charts:[chart],defaultChartId:'bl',transitions:[],parameters:[{id:'m',default:1},{id:'chi',default:.7,permittedRange:[-1,1]}],
  validateParameters:({m})=>m>0,
  experiments:[
    {id:'circular',initialDataId:'circular',allowedCharts:['bl'],name:{en:'Prograde circular orbit',zh:'顺行圆轨道'}},
    {id:'ingoing',initialDataId:'ingoing',allowedCharts:['bl'],name:{en:'Ingoing ZAMO photon',zh:'局部径向入射光子'}}
  ],
  initialConditions({m,chi},chartId){
    const r=10*m,a=m*chi,theta=Math.PI/2,q=[0,r,theta,0],event={chartId,q};
    const {alpha,omega,circumferenceRadius,sigma,delta}=geometry(r,theta,m,a);
    const orbital=circularOmega(r,m,a,false),ut=1/Math.sqrt(alpha*alpha-((orbital-omega)*circumferenceRadius)**2);
    return [
      {id:'circular',expectedClass:'timelike',parameterKind:'proper-time',components:[ut,0,0,orbital*ut]},
      {id:'ingoing',expectedClass:'null',parameterKind:'affine',components:[1/alpha,-Math.sqrt(delta/sigma),0,omega/alpha]}
    ].map(({components,...data})=>({...data,event,tangent:{baseEvent:event,components},lambda0:0}));
  }
};
registerModel(kerr);
export const kerrRuntime=(m=1,chi=.7)=>modelRuntime('kerr',{parameters:{m,chi}});
export function circularOmega(r,m,a,retro){
  const sign=(a<0?-1:1)*(retro?-1:1);
  return sign*Math.sqrt(m)/(r**1.5+sign*a*Math.sqrt(m));
}
