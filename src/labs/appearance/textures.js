// Deterministic, seamless turbulence and a fixed celestial sphere. Both are
// sampled in physical hit coordinates, so rotating the camera reveals parallax.
function hash(x,y) {
  let n=Math.imul(x,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
const mix=(a,b,t)=>a+(b-a)*t;
function noise(x,y,period) {
  const i=Math.floor(x),j=Math.floor(y), fx=x-i,fy=y-j;
  const a=((i%period)+period)%period,b=(a+1)%period;
  const t=fx*fx*(3-2*fx),s=fy*fy*(3-2*fy);
  return mix(mix(hash(a,j),hash(b,j),t),mix(hash(a,j+1),hash(b,j+1),t),s);
}
export function diskTexture(w=1536,h=512) {
  const bytes=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const a=x/w,r=y/h;
    const curl=noise(4*a+2.5*r,9*r,4)-.5;
    const fold=noise(8*a+3*r+curl,22*r+2*curl,8)-.5;
    const eddy=noise(18*a+8*r+2*fold,38*r+3*curl,18)-.5;
    const radial=r+.052*curl+.022*fold+.011*eddy;
    const cloud=noise(12*a+6*r+curl,33*radial+2.8*eddy,12);
    const fibre=noise(24*a+14*r+2*fold,122*radial+3.6*cloud+2.1*eddy,24);
    const fine=noise(86*a+37*r,390*radial+4*fibre,86);
    const k=4*(y*w+x);
    bytes[k]=255*cloud; bytes[k+1]=255*fibre; bytes[k+2]=255*fine; bytes[k+3]=255;
  }
  return {w,h,bytes};
}
export function starTexture(w=3072,h=1536) {
  const bytes=new Uint8Array(w*h*4);
  let seed=857033;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<bytes.length;i+=4){bytes[i]=2;bytes[i+1]=4;bytes[i+2]=9;bytes[i+3]=255;}
  for(let n=0;n<39000;n++) {
    const cx=rand()*w,cy=Math.acos(2*rand()-1)/Math.PI*h;
    const mag=rand()**5, size=.32+.72*mag;
    const brightness=25+210*mag, warm=rand()<.18;
    const spread=Math.ceil(size*2.5);
    for(let dy=-spread;dy<=spread;dy++) for(let dx=-spread;dx<=spread;dx++) {
      const x=Math.floor(cx)+dx,y=Math.floor(cy)+dy;
      if(y<0||y>=h) continue;
      const d=(x+.5-cx)**2+(y+.5-cy)**2;
      const light=brightness*Math.exp(-d/(1.6*size*size));
      const k=(y*w+(x+w)%w)*4;
      for(let c=0;c<3;c++) bytes[k+c]=Math.min(255,bytes[k+c]+light*(warm?[1,.82,.62]:[.70,.83,1])[c]);
    }
  }
  return {w,h,bytes};
}
