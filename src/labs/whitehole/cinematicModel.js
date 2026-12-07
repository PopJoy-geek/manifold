// Radial-cutaway display in units of the horizon radius. T and X identify
// events; they are never treated as Euclidean screen coordinates.
import {geometry} from '../../math/lorentzian/spacetimes/kruskal.js';

export const viewPanes={
  penrose:['penrose'],kruskal:['kruskal'],both:['penrose','kruskal'],
  cinematic:['cinematic'],cinemaPenrose:['penrose','cinematic'],cinemaKruskal:['kruskal','cinematic']
};
export function radialImage(q,m,u) {
  const [T,X,theta=Math.PI/2,phi=0]=q;
  const {x,r,region,horizon,dxT,dxX}=geometry(T,X,m);
  const speed=u?dxT*u[0]+dxX*u[1]:0;
  return {r,region,horizon,speed,radius:x,
    position:[x*Math.sin(theta)*Math.cos(phi),x*Math.sin(theta)*Math.sin(phi),x*Math.cos(theta)]};
}

// Cache by the accepted sample itself. A new run supplies new sample objects.
export function projectionCache(){
  let mass;
  let entries=new WeakMap();
  return (sample,m)=>{
    if(m!==mass){entries=new WeakMap();mass=m;}
    if(!entries.has(sample))entries.set(sample,radialImage(sample.q,m,sample.u));
    return entries.get(sample);
  };
}
