import {columns,rows,radii,maxAngle,maxImpact} from './optics.js';

export const starRadius=r=>r+2*Math.log((r-2)/2);
export function delayAt(distance,b,u,p,residual){
  if(!(u>0 && u<.5))return Infinity;
  const r=1/u;
  let radial=starRadius(distance)-starRadius(r);
  if(p<0 && b>radii.critical){
    const peri=2*b/Math.sqrt(3)*Math.cos(Math.acos(-radii.critical/b)/3);
    radial+=2*(starRadius(r)-starRadius(peri));
  }
  return radial+residual;
}
export function rayAt(table,distance,b,psi){
  const half=columns/2,bc=radii.critical, inside=b<bc;
  const x=inside?Math.max(0,Math.min(half-1,half-.5-half*Math.sqrt(1-b/bc))):
    Math.max(half,Math.min(columns-1,half-.5+half*Math.sqrt((b-bc)/(maxImpact(distance)-bc))));
  const l=Math.floor(x),h=Math.ceil(x),t=x-l;
  const val=(row,k)=>table[4*(row*columns+l)+k]*(1-t)+table[4*(row*columns+h)+k]*t;
  const end=Math.abs(val(rows,0));
  if(psi<0 || psi>=end)return null;
  const y=psi/maxAngle*(rows-1), i=Math.floor(y), f=y-i;
  const read=k=>val(i,k)*(1-f)+val(i+1,k)*f;
  const u=read(0),p=read(1);
  if(!(u>0 && u<.5))return null;
  return {r:1/u,p,delay:delayAt(distance,b,u,p,read(2))};
}

// With E_inf=1 the covector is (-1, b*u'/f, k_theta, k_phi).
// The backward trajectory's angular tangent reverses for the received photon.
export function frequencyShift(R,r,b,p,u,angularTheta,angularPhi,theta){
  if(r<=2 || R<=2)return null;
  // On the inward-traced radial camera ray the received photon travels outward.
  const radial=b===0 ? 1 : b*p;
  const energy=u[0]-radial*u[1]/(1-2/r)+b*(angularTheta*u[2]+angularPhi*Math.sin(theta)*u[3]);
  return energy>0?1/(Math.sqrt(1-2/R)*energy):null;
}
