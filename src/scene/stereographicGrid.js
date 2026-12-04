import * as THREE from 'three';
import { stereographicPosition } from '../math/stereographic.js';

// Constant u/R and v/R curves. Sampling via tan(t) covers long tails densely
// near the missing north pole; finite endpoints are deliberately not joined.
export function createStereographicGrid(radius=1) {
  const group=new THREE.Group();group.name='Stereographic coordinate grid';
  const materials=[new THREE.LineBasicMaterial({color:0x83d9e9,transparent:true,opacity:0.55}),new THREE.LineBasicMaterial({color:0xc4e8af,transparent:true,opacity:0.65})];
  for(const axis of [0,1])for(const fixed of [-4,-3,-2,-1.5,-1,-.5,0,.5,1,1.5,2,3,4]) {
    const points=Array.from({length:257},(_,i)=>{
      const changing=Math.tan(-Math.PI/2+0.015+(Math.PI-0.03)*i/256);
      const uv=axis===0?[fixed,changing]:[changing,fixed];
      return new THREE.Vector3(...stereographicPosition(radius,...uv.map(x=>x*radius)).map(x=>x*1.002));
    });
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),materials[axis]);
    line.userData={axis,fixed:fixed*radius};group.add(line);
  }
  return group;
}
