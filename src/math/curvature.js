import { assertRadius } from './validation.js';

export function gaussianCurvature(radius) {
  assertRadius(radius);
  return 1 / (radius * radius);
}

export function intrinsicGaussian(id,q,p){
  if(id==='sphere'||id==='stereo')return gaussianCurvature(p.radius);
  if(id==='torus'){const c=Math.cos(q[1]);return c/(p.r*(p.R+p.r*c));}
  if(id==='saddle')return -(p.a**2)/(p.a**2+q[0]**2+q[1]**2)**2;
  if(id==='plane'||id==='cylinder')return 0;
  throw RangeError('Unknown intrinsic surface');
}
