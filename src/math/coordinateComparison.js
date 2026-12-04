import { sphericalToStereographic, forwardJacobian, inverseJacobian } from './coordinates.js';
import { stereographicPosition, stereographicBasis, stereographicMetric, stereographicInverseMetric, stereographicChristoffel, stereographicCurvature } from './stereographic.js';
import { transformVector, transformMetric, innerProduct } from './tensor.js';

const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const check=(difference,scale=1)=>({difference,tolerance:1e-8*Math.max(1,scale),pass:difference<=1e-8*Math.max(1,scale)});

// Represent the SAME accepted RK4 samples in another chart, not a separately
// integrated trajectory. Length uses trapezoidal quadrature of metric speed.
export function compareCoordinates(model) {
  if (!model) return null;
  const { radius,theta,phi }=model.point;
  const uv=sphericalToStereographic(radius,theta,phi);
  const jacobian=forwardJacobian(radius,theta,phi), inverse=inverseJacobian(radius,...uv);
  const metric=stereographicMetric(radius,...uv);
  const transformedMetric=transformMetric(model.point.metric,inverse);
  const initial=model.trajectory.samples[0];
  const vector=transformVector(jacobian,[initial.thetaDot,initial.phiDot]);
  const basis=stereographicBasis(radius,...uv);
  const embeddedVector=basis[0].map((x,i)=>x*vector[0]+basis[1][i]*vector[1]);
  const speed=Math.sqrt(innerProduct(metric,vector,vector));
  const curvature=stereographicCurvature(radius,...uv);
  let sphericalLength=0, stereoLength=0, maxPathDifference=0;
  const samples=model.trajectory.samples.map(sample=>{
    const coordinates=sphericalToStereographic(radius,sample.theta,sample.phi);
    const velocity=transformVector(forwardJacobian(radius,sample.theta,sample.phi),[sample.thetaDot,sample.phiDot]);
    const speed=Math.sqrt(innerProduct(stereographicMetric(radius,...coordinates),velocity,velocity));
    const position=stereographicPosition(radius,...coordinates);
    maxPathDifference=Math.max(maxPathDifference,distance(position,sample.position));
    return {time:sample.time,coordinates,velocity,speed,position};
  });
  for(let i=1;i<samples.length;i++) {
    const dt=samples[i].time-samples[i-1].time;
    sphericalLength+=dt*(Math.sqrt(model.trajectory.samples[i].speedSquared)+Math.sqrt(model.trajectory.samples[i-1].speedSquared))/2;
    stereoLength+=dt*(samples[i].speed+samples[i-1].speed)/2;
  }
  const checks={
    point:check(distance(stereographicPosition(radius,...uv),model.point.position),radius),
    vector:check(distance(embeddedVector,model.velocity),model.speed),
    norm:check(Math.abs(speed-model.speed),model.speed),
    curvature:check(Math.abs(curvature-model.point.gaussianCurvature),model.point.gaussianCurvature),
    path:check(maxPathDifference,radius),
    length:check(Math.abs(stereoLength-sphericalLength),sphericalLength),
    metric:check(Math.max(...metric.flat().map((x,i)=>Math.abs(x-transformedMetric.flat()[i])))/metric[0][0]),
  };
  return {uv,jacobian,inverseJacobian:inverse,metric,transformedMetric,inverseMetric:stereographicInverseMetric(radius,...uv),
    christoffel:stereographicChristoffel(radius,...uv),vector,embeddedVector,speed,curvature,samples,sphericalLength,stereoLength,checks};
}
