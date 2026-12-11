import {calculate,valueAt} from './derivation.js';
import {contractRiemann} from '../../math/lorentzian/curvature.js';
self.onmessage=({data:{config,quantity,indices,axes,bounds,nx,ny}})=>{
 const cells=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const q=[...config.q];
   [i,j].forEach((k,d)=>{q[axes[d]]=bounds[d][0]+(k+.5)*(bounds[d][1]-bounds[d][0])/[nx,ny][d];});
   if(Object.entries(config.sampleBounds??{}).some(([axis,[lo,hi]])=>q[axis]<lo||q[axis]>hi)){cells.push(null);continue;}
   try{
     const d=calculate({...config,q});
     const value=quantity==='gaussian'?d.scalar/2:quantity==='kretschmann'?(q.length===2?d.scalar**2:contractRiemann(d.lowered,d.inverse)):
       quantity==='energy'?-1/d.inverse[0][0]*d.inverse[0].reduce((sum,v,k)=>sum+v*d.inverse[0].reduce((s,w,l)=>s+w*d.stress[k][l],0),0):
       valueAt(d[quantity],indices);
     cells.push(Number.isFinite(value)&&(quantity!=='energy'||d.inverse[0][0]<0)?value:null);
   }catch{cells.push(null);}
 }
 self.postMessage(cells);
};
