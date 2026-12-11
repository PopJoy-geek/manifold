// Orthographic projection of sampled cells. The hidden wedge exposes inner shells.
import {position,num} from './plots.js';
import {michel} from '../../math/hydrodynamics/initial.js';
export function drawSurface(canvas,c,f,angle){
 const ctx=canvas.getContext('2d'),{width:w,height:h}=canvas,faces=[];
 const wave=c.id==='wave',rho=(i,j)=>f.P[j*f.nx+i][0],sample=c.id!=='michel'?f.P.map(p=>p[0]):Array.from({length:f.nx},(_,i)=>michel(position(c,f.nx,f.ny,i+.5,0)[0],c.parameters,c.eos).P[0]);
 const lo=Math.min(...sample),hi=Math.max(...sample);
 const norm=v=>(v-lo)/(hi-lo||1),project=([x,y,z])=>{const a=x*Math.cos(angle)-y*Math.sin(angle),b=x*Math.sin(angle)+y*Math.cos(angle);
   return [w/2+a*h*.33,h*.48+(b*.44-z*.9)*h*.34,b*.9+z*.44];};
 function face(points,value){const pixels=points.map(project);faces.push({pixels,value,depth:pixels.reduce((sum,p)=>sum+p[2],0)/pixels.length});}
 if(wave){
   const point=(i,j)=>[2*(i+.5)/f.nx-1,2*(j+.5)/f.ny-1,(rho(i,j)-1)*2.5];
   for(let j=0;j<f.ny-1;j++)for(let i=0;i<f.nx-1;i++)face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],(rho(i,j)+rho(i+1,j)+rho(i+1,j+1)+rho(i,j+1))/4);
 }else if(c.id==='jet'){
   const scale=2/c.domain[1][1],radius=c.domain[0][1]*scale;
   const cyl=(r,phi,z)=>[r*Math.cos(phi),r*Math.sin(phi),z];
   for(let j=0;j<f.ny;j++){
     const z=2*j/f.ny-1,next=2*(j+1)/f.ny-1;
     for(let k=0;k<24;k++){const left=k*Math.PI/16,right=(k+1)*Math.PI/16;
       face([cyl(radius,left,z),cyl(radius,right,z),cyl(radius,right,next),cyl(radius,left,next)],rho(f.nx-1,j));}
     for(const phi of [0,1.5*Math.PI])for(let i=0;i<f.nx;i++){
       const r=radius*i/f.nx,r2=radius*(i+1)/f.nx;
       face([cyl(r,phi,z),cyl(r2,phi,z),cyl(r2,phi,next),cyl(r,phi,next)],rho(i,j));}
   }
 }else{
   const max=c.domain[0][1],min=c.domain[0][0]/max,polar=(r,th,ph)=>[r*Math.sin(th)*Math.cos(ph),r*Math.sin(th)*Math.sin(ph),r*Math.cos(th)];
   for(let j=0;j<24;j++){const th=Math.PI*j/24,next=Math.PI*(j+1)/24;
     for(let k=0;k<36;k++){const phi=k*Math.PI/24,phi2=(k+1)*Math.PI/24;
       face([polar(1,th,phi),polar(1,next,phi),polar(1,next,phi2),polar(1,th,phi2)],sample.at(-1));}
     for(const phi of [0,1.5*Math.PI])for(let i=0;i<f.nx;i++){
       const r=min+i/f.nx*(1-min),r2=min+(i+1)/f.nx*(1-min);
       face([polar(r,th,phi),polar(r,next,phi),polar(r2,next,phi),polar(r2,th,phi)],sample[i]);}
   }
 }
 ctx.fillStyle='#09141c';ctx.fillRect(0,0,w,h);faces.sort((a,b)=>a.depth-b.depth);
 for(const {pixels,value} of faces){ctx.beginPath();pixels.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle='hsl('+(245-195*norm(value))+' 67% '+(30+28*norm(value))+'%)';ctx.fill();}
 for(let i=0;i<128;i++){ctx.fillStyle='hsl('+(245-195*i/127)+' 67% '+(30+28*i/127)+'%)';ctx.fillRect(20+i*(w-40)/128,h-29,(w-40)/128+1,6);}
 ctx.fillStyle='white';ctx.font='13px system-ui';ctx.fillText('ρ '+num(lo),20,h-6);ctx.textAlign='right';ctx.fillText(num(hi),w-20,h-6);ctx.textAlign='left';
}
