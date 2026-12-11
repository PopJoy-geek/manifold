import {Color,Float32BufferAttribute} from 'three';
import {intrinsicGaussian} from '../math/curvature.js';
export function colorSurface(mesh,state,runtime){
 const mode=state.surfaceField??'off',p=state.geometry.parameters,id=state.manifoldId;
 const key=[mode,p.radius,p.R,p.r,p.a].join('/');
 if(mesh.userData.fieldKey===key)return;
 mesh.userData.fieldKey=key;
 const material=mesh.material;
 if(!mesh.userData.normalColor)mesh.userData.normalColor=material.color.clone();
 if(mode==='off'){material.color.copy(mesh.userData.normalColor);material.vertexColors=false;material.needsUpdate=true;return;}
 const vertices=mesh.geometry.attributes.position,values=[],colors=[],color=new Color();
 for(let i=0;i<vertices.count;i++){
   const q=['saddle','torus'].includes(id)?runtime.inverseEmbedding([vertices.getX(i),vertices.getY(i),vertices.getZ(i)]):[];
   values.push(intrinsicGaussian(id,q,p)*(mode==='R'?2:1));
 }
 const lo=Math.min(...values),hi=Math.max(...values);
 for(const v of values){const f=hi===lo?.5:(v-lo)/(hi-lo);color.setHSL((245-195*f)/360,.67,.30+.28*f);colors.push(color.r,color.g,color.b);}
 mesh.geometry.setAttribute('color',new Float32BufferAttribute(colors,3));material.vertexColors=true;material.color.set(0xffffff);material.needsUpdate=true;
 return [lo,hi];
}
