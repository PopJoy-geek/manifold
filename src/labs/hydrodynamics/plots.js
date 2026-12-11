import {fluid} from '../../math/hydrodynamics/fluid.js';
import {initialState} from '../../math/hydrodynamics/initial.js';
import {geometry,mappedPoint,stressEnergy} from '../../math/hydrodynamics/geometry.js';
export const num=x=>Number.isFinite(x)?Number(x.toPrecision(6)).toString():'—';
export function position(c,nx,ny,i,j){
 return c.domain.map(([a,b],k)=>a+(k?j/ny:i/nx)*(b-a));
}
export function exactFrame(c,nx,ny,t){
 const P=Array.from({length:nx*ny},(_,k)=>initialState(c,...position(c,nx,ny,k%nx+.5,Math.floor(k/nx)+.5),t));
 return {P,nx,ny,t,dt:0,method:'Analytical',steps:0};
}
export function values(c,f,field){
 const {nx,ny,P}=f;
 function gradient(i,j,axis,component,log=false){
  const a=axis?j:i,n=axis?ny:nx,lo=Math.max(0,a-1),hi=Math.min(n-1,a+1),read=b=>P[axis?b*nx+i:j*nx+b][component];
  const delta=(c.domain[axis][1]-c.domain[axis][0])/n;
  return ((log?Math.log(read(hi)):read(hi))-(log?Math.log(read(lo)):read(lo)))/((hi-lo)*delta);
 }
 return P.map((p,k)=>{
  const i=k%nx,j=Math.floor(k/nx);
  switch(field){
   case 'uʳ':return stressEnergy(p,c.eos,geometry(c.geometryId,...position(c,nx,ny,i+.5,j+.5),c.parameters.M,c.parameters.a)).u[1];
   case 'p':return p[3];case 'v₁':return p[1];case 'v₂':return p[2];
   case 'ln ρ':return Math.log(p[0]);case 'log₁₀(ρ/ρ∞)':return Math.log10(p[0]/(c.parameters.rho??1));
   case 'L':return fluid(p,c.eos).L;case 'Mach':return fluid(p,c.eos).mach;
   case 'η':return fluid(p,c.eos).eta;case 'q(U)':return fluid(p,c.eos).margin;
   case 'cₛ':return fluid(p,c.eos).cs;
   case '|Δρ|':return Math.abs(p[0]-initialState(c,...position(c,nx,ny,i+.5,j+.5),f.t)[0]);
   case 'Sρ':return Math.exp(-10/140*Math.hypot(gradient(i,j,0,0,true),gradient(i,j,1,0,true)));
   case 'ω':return gradient(i,j,0,2)-gradient(i,j,1,1);
   default:return p[0];
  }
 });
}
const viridis=[[68,1,84],[59,82,139],[33,145,140],[94,201,98],[253,231,37]];
const palette=Array.from({length:256},(_,i)=>{const z=4*i/255,k=Math.min(3,Math.floor(z));return 'rgb('+viridis[k].map((v,j)=>Math.round(v+(z-k)*(viridis[k+1][j]-v))).join(',')+')';});
export function drawField(canvas,c,f,options){
 const {field,mapping,contours,vectors,point}=options,ctx=canvas.getContext('2d'),{width:W,height:H}=canvas;
 const data=options.data??values(c,f,field),{nx,ny}=f,[lo,hi]=options.range??[Math.min(...data),Math.max(...data)],span=hi-lo;
 const resolved=span>64*Number.EPSILON*Math.max(Math.abs(lo),Math.abs(hi),Number.MIN_VALUE);
 const positive=data.filter(v=>v>0),minLog=lo>0?lo:Math.min(...positive),log=options.log;
 const color=i=>field==='Sρ'?'rgb('+[i,i,i].join(',')+')':palette[i];
 const colors=data.map(v=>{
   if(log&&!(v>0))return '#30363d';
   const fraction=log?(hi>minLog?Math.log(v/minLog)/Math.log(hi/minLog):.5):resolved?(v-lo)/span:.5;
   return color(Math.max(0,Math.min(255,Math.round(255*fraction))));
 });
 const L=52,R=W-18,T=20,B=H-62,x0=c.domain[0][0],x1=c.domain[0][1],y0=c.domain[1][0],y1=c.domain[1][1];
 const a=c.parameters.a??0,m=c.parameters.M??1,kerr=c.geometryId==='kerr',polar=kerr||c.geometryId==='schwarzschild',mirror=c.id==='jet'&&mapping==='mirror';
 const mapped=polar&&mapping!=='grid',bl=mapping==='bl',bound=options.bound??(kerr&&!bl?Math.hypot(x1,a):x1);
 const limits=mapped?(kerr?[[-bound,bound],[-bound,bound]]:[[0,x1],[-x1,x1]]):[[mirror?-x1:x0,x1],[y0,y1]];
 for(const [i,pair] of limits.entries()){const span=pair[1]-pair[0],mid=(pair[0]+pair[1])/2+(options.pan?.[i]??0)*span,half=span/(2*(options.zoom??1));pair[0]=mid-half;pair[1]=mid+half;}
 const scale=Math.min((R-L)/(limits[0][1]-limits[0][0]),(B-T)/(limits[1][1]-limits[1][0]));
 const width=mapped||mirror?scale*(limits[0][1]-limits[0][0]):R-L,height=mapped||mirror?scale*(limits[1][1]-limits[1][0]):B-T;
 const left=(R+L-width)/2,top=(B+T-height)/2;
 const screen=([x,y])=>[left+width*(x-limits[0][0])/(limits[0][1]-limits[0][0]),top+height*(limits[1][1]-y)/(limits[1][1]-limits[1][0])];
 const map=(r,y)=>mapped?(kerr?mappedPoint(r,y,a,m,bl):[r*Math.sin(y),r*Math.cos(y)]):[r,y];
 function polygon(points,color){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill();}
 ctx.fillStyle='#09141c';ctx.fillRect(0,0,W,H);
 ctx.save();ctx.beginPath();ctx.rect(left,top,width,height);ctx.clip();
 const centers=[],polygons=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i,color=colors[k],[r,y]=position(c,nx,ny,i+.5,j+.5);
   if(mapped){
     const corners=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(v=>map(...position(c,nx,ny,...v)));
     if(corners.some(v=>!v))continue;const vertices=corners.map(screen);polygon(vertices,color);polygons.push([k,vertices]);
   }else{
     for(const sign of mirror?[1,-1]:[1]){
       const [a1,b1]=position(c,nx,ny,i,j),[a2,b2]=position(c,nx,ny,i+1,j+1);
       const [u,v]=screen([sign*a1,b1]),[s,t]=screen([sign*a2,b2]);
       ctx.fillStyle=color;ctx.fillRect(Math.min(u,s),t,Math.abs(s-u)+.3,v-t+.3);
     }
   }
   const [x,yc]=screen(map(r,y));centers.push([x,yc,k]);
 }
 function curve(coords,stroke,dash=[]){ctx.beginPath();ctx.strokeStyle=stroke;ctx.lineWidth=.9;ctx.setLineDash(dash);let pen=false;
   for(const q of coords){const p=map(...q);if(!p){pen=false;continue;}if(pen)ctx.lineTo(...screen(p));else ctx.moveTo(...screen(p));pen=true;}ctx.stroke();ctx.setLineDash([]);}
 if(options.gridLines){
   for(const axis of [0,1]){const count=axis?ny:nx,other=axis?nx:ny;for(let i=0;i<=count;i+=Math.max(1,Math.ceil(count/30))){
     curve(Array.from({length:other+1},(_,j)=>position(c,nx,ny,axis?j:i,axis?i:j)),'#b2c8d15c');}}
 }
 if(c.parameters.bubble){const [x,y,r]=c.parameters.bubble,shock=c.parameters.shock;
   curve([[shock,y0],[shock,y1]],'#ffc97f',[4,4]);curve(Array.from({length:81},(_,i)=>[x+r*Math.cos(i*Math.PI/40),y+r*Math.sin(i*Math.PI/40)]),'#e7f3ff',[2,3]);}
 if(c.id==='michel')curve(Array.from({length:81},(_,i)=>[c.parameters.rc,y0+(y1-y0)*i/80]),'#f6ba64',[8,3]);
 if(options.streams){
   const dx=(x1-x0)/nx,dy=(y1-y0)/ny;
   const velocity=([x,y])=>{
     if(x<x0||x>=x1||y<y0||y>=y1)return null;
     const p=f.P[Math.floor((y-y0)/dy)*nx+Math.floor((x-x0)/dx)],g=geometry(c.geometryId,x,y,m,a);
     return g.beta.map((beta,i)=>g.alpha*(g.theta[0][i]*p[1]+g.theta[1][i]*p[2])-beta);
   };
   for(let j=0;j<5;j++)for(let i=0;i<8;i++){
     let q=[x0+(i+.5)*(x1-x0)/8,y0+(j+.5)*(y1-y0)/5];const points=[q];
     for(let k=0;k<60;k++){const v=velocity(q);if(!v)break;const rate=Math.hypot(v[0]/dx,v[1]/dy);if(!(rate>1e-12))break;
       const dt=.6/rate,mid=velocity(q.map((x,l)=>x+dt*v[l]/2));if(!mid)break;q=q.map((x,l)=>x+dt*mid[l]);points.push(q);}
     curve(points,'#f5f6ecba');
   }
 }
 if(contours&&resolved){
  ctx.strokeStyle='#eaf5efaa';ctx.lineWidth=.8;
  const pointAt=(i,j)=>map(...position(c,nx,ny,i+.5,j+.5));
  for(let level=1;level<=7;level++){const z=lo+(span*level)/8;ctx.beginPath();
   for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const samples=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],cross=[];
    samples.forEach(([x,y],k)=>{const [u,v]=samples[(k+1)%4],left=data[y*nx+x],right=data[v*nx+u];if((left<z)===(right<z))return;
     const p=pointAt(x,y),q=pointAt(u,v);if(!p||!q)return;const t=(z-left)/(right-left);cross.push(screen(p.map((a,b)=>a+t*(q[b]-a))));});
    for(let k=1;k<cross.length;k+=2){ctx.moveTo(...cross[k-1]);ctx.lineTo(...cross[k]);}
   }ctx.stroke();
  }
 }
 if(vectors&&!mapped){
   for(const [x,y,k] of centers){if(k%nx%Math.ceil(nx/14)||Math.floor(k/nx)%Math.ceil(ny/12))continue;
    const [,vx,vy]=f.P[k];ctx.strokeStyle='white';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+18*vx,y-18*vy);ctx.stroke();ctx.fillStyle='white';ctx.fillRect(x+18*vx-1,y-18*vy-1,2,2);}
 }
 if(polar){const outer=m+Math.sqrt(m*m-a*a);
  for(const [rad,dash] of [[outer,[5,3]],[x0,[1,4]]]){
   if(bl&&rad<outer)continue;ctx.setLineDash(dash);ctx.strokeStyle='#fff';ctx.beginPath();
   if(mapped){const displayRadius=kerr&&!bl?Math.hypot(rad,a):rad;for(let i=0;i<=120;i++){const angle=i*(kerr?2*Math.PI:Math.PI)/120;const p=screen(kerr?[displayRadius*Math.cos(angle),displayRadius*Math.sin(angle)]:[displayRadius*Math.sin(angle),displayRadius*Math.cos(angle)]);if(i)ctx.lineTo(...p);else ctx.moveTo(...p);}}
   else{ctx.moveTo(...screen([rad,y0]));ctx.lineTo(...screen([rad,y1]));}ctx.stroke();ctx.setLineDash([]);
  }
 }
 const marker=centers.find(v=>v[2]===point);if(marker){ctx.strokeStyle='#fff';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(marker[0],marker[1],4,0,2*Math.PI);ctx.stroke();}
 ctx.restore();ctx.fillStyle='#cedde1';ctx.font='13px system-ui';const axes=mapped?(kerr?'x, y':'x, z'):c.coordinateSystem;
 ctx.fillText(axes.split(',')[1]+' '+num(limits[1][1]),3,15);ctx.fillText(num(limits[1][0]),3,B);
 ctx.fillText(num(limits[0][0]),L,B+16);ctx.textAlign='right';ctx.fillText(axes.split(',')[0]+' '+num(limits[0][1]),R,B+16);ctx.textAlign='left';
 for(let i=0;i<256;i++){ctx.fillStyle=color(i);ctx.fillRect(L+i*(R-L)/256,B+26,(R-L)/256+1,7);}
 ctx.fillStyle='#cedde1';ctx.fillText(field+(log?' · log · ':'   ')+num(log?minLog:lo),L,B+51);ctx.textAlign='right';ctx.fillText(num(hi),R,B+51);ctx.textAlign='left';
 return {pick(x,y){if(x<left||x>left+width||y<top||y>top+height)return null;
   if(mapped){const px=limits[0][0]+(x-left)/width*(limits[0][1]-limits[0][0]),py=limits[1][1]-(y-top)/height*(limits[1][1]-limits[1][0]);const r=Math.hypot(px,py);if(r>bound||r<(bl?m+Math.sqrt(m*m-a*a):kerr?Math.hypot(x0,a):x0))return null;}
   if(mapped){
     for(const [k,vertices] of polygons){
       let inside=false;
       vertices.forEach(([ax,ay],i)=>{const [bx,by]=vertices[(i+1)%vertices.length];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;});
       if(inside)return k;
     }
     return null;
   }
   if(mirror&&x<screen([0,0])[0])x=2*screen([0,0])[0]-x;
   let best=null,min=Infinity;for(const [a,b,k] of centers){const d=(x-a)**2+(y-b)**2;if(d<min){min=d;best=k;}}return best;},data};
}
export function chart(canvas,series,xLabel,yLabel){
 const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height,pts=series.flatMap(s=>s.points).filter(p=>p.every(Number.isFinite));ctx.fillStyle='#09141c';ctx.fillRect(0,0,W,H);if(!pts.length)return;
 const xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]),lo=Math.min(...xs),hi=Math.max(...xs),bot=Math.min(...ys),top=Math.max(...ys),L=58,B=H-29;
 ctx.strokeStyle='#566e77';ctx.beginPath();ctx.moveTo(L,14);ctx.lineTo(L,B);ctx.lineTo(W-10,B);ctx.stroke();
 ctx.font='12px system-ui';ctx.fillStyle='#c8d6db';ctx.fillText(num(top),2,18);ctx.fillText(num(bot),2,B);ctx.fillText(yLabel,L+4,14);ctx.fillText(num(lo),L,B+16);ctx.textAlign='right';ctx.fillText(xLabel+'  '+num(hi),W-9,B+16);ctx.textAlign='left';
 series.forEach(({points,color})=>{ctx.strokeStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>{const px=L+(W-L-12)*(x-lo)/(hi-lo||1),py=B-(B-20)*(y-bot)/(top-bot||1);if(!i)ctx.moveTo(px,py);else ctx.lineTo(px,py);});ctx.stroke();});
}
