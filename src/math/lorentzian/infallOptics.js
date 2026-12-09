// Past null vector k = -U + μ e_r + √(1-μ²) e_φ. The regular EF tetrad
// fixes the affine scale to unit measured frequency at the receiver.
export function traceSkyRay(r,mu,{source=60,step=.018,maxAngle=8*Math.PI}={}){
  if(!(r>0&&r<source&&source>2&&mu>=-1&&mu<=1&&step>0&&maxAngle>0))throw RangeError('Invalid sky ray');
  const s=Math.sqrt(2/r), energy=1+mu*s, L=r*Math.sqrt((1-mu)*(1+mu));
  const radial=s+mu,shift=Math.sqrt(1-2/source)/energy;
  if(energy<=0)return {status:'no-source',reason:'outside-source-exterior'};
  if(L<1e-12)return radial>0?{status:'source',angle:0,shift}:{status:'no-source',reason:'central-boundary'};
  // A critical ray approaching the circular photon orbit winds indefinitely.
  // Do not let Float64 roundoff decide which side of the separatrix it takes.
  if((r-3)*radial<=0 && Math.abs(energy**2-L**2/27)<=32*Number.EPSILON*energy**2)
    return {status:'unresolved',reason:'critical-orbit'};
  // For past rays with negative initial radial derivative inside 3m the
  // radial acceleration L²(r−3)/r⁴ remains negative down to the cutoff.
  if(radial<=0&&r<=3)return {status:'no-source',reason:'central-boundary'};
  // Integrate regular reduced null equation in azimuth (independent of static t).
  // Reparameterize near radial directions to resolve the finite source intersection.
  let u=1/r,p=-radial/L,phi=0;
  const accel=x=>3*x*x-x, boundary=1/source;
  for(let i=0;i<20000&&phi<maxAngle;i++){
    const h=Math.min(step,.15*Math.max(u,boundary)/Math.max(Math.abs(p),1e-12),maxAngle-phi);
    const a=accel(u),b=accel(u+h*p/2),cc=accel(u+h*(p+h*a/2)/2),d=accel(u+h*(p+h*b/2));
    const next=u+h*(p+h*(a+b+cc)/6), nextP=p+h*(a+2*b+2*cc+d)/6;
    if(next<=boundary){
      let lo=0,hi=1;
      for(let j=0;j<35;j++){
        const x=(lo+hi)/2,x2=x*x,x3=x2*x;
        const value=(2*x3-3*x2+1)*u+(x3-2*x2+x)*h*p+(-2*x3+3*x2)*next+(x3-x2)*h*nextP;
        if(value>boundary)lo=x;else hi=x;
      }
      return {status:'source',angle:phi+h*(lo+hi)/2,shift};
    }
    if(next>1/3&&nextP>0)return {status:'no-source',reason:'central-boundary'};
    phi+=h;u=next;p=nextP;
  }
  return {status:'unresolved',reason:'winding-budget'};
}

// Axisymmetric geodesics share an integration per image column. The other
// sky coordinate rotates the geodesic plane about the radial direction.
export function skyImage(r,width=320,height=160,options={}){
  const pixels=new Uint8ClampedArray(width*height*4);
  const counts={source:0,'no-source':0,unresolved:0};let min=Infinity,max=0;
  for(let x=0;x<width;x++){
    const alpha=Math.PI*(x+.5)/width,ray=traceSkyRay(r,Math.cos(alpha),options);
    counts[ray.status]++;if(ray.status==='source'){min=Math.min(min,ray.shift);max=Math.max(max,ray.shift);}
    for(let y=0;y<height;y++){
      const beta=2*Math.PI*(y+.5)/height;
      let rgb=ray.status==='unresolved'?[98,65,101]:[5,10,19];
      if(ray.status==='source'){
        const X=Math.cos(ray.angle),Y=Math.sin(ray.angle)*Math.cos(beta),Z=Math.sin(ray.angle)*Math.sin(beta);
        const lon=Math.atan2(Y,X),lat=Math.asin(Math.max(-1,Math.min(1,Z)));
        const stripe=Math.exp(-18*(Z+.26*X)**2);
        const grid=Math.max(Math.abs(Math.cos(12*lon))**50,Math.abs(Math.cos(10*lat))**50);
        const emission=.21+.39*stripe+.30*grid+.1*Math.sin(3*lon+2*lat);
        const intensity=1-Math.exp(-emission*ray.shift**4);
        rgb=[(110+55*stripe)*intensity, (170+38*grid)*intensity,235*intensity];
      }
      const k=4*(y*width+x);pixels.set([...rgb,255],k);
    }
  }
  return {r,width,height,pixels,counts,shift:counts.source?[min,max]:null};
}
