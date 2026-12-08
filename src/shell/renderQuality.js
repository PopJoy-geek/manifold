let quality='auto';
try{if(globalThis.localStorage?.getItem('manifold.renderQuality')==='economy')quality='economy';}catch{}
export const getQuality=()=>quality;
export function setQuality(value){quality=value==='economy'?'economy':'auto';try{globalThis.localStorage?.setItem('manifold.renderQuality',quality);}catch{}}
export const renderDensity=dpr=>quality==='economy'?Math.min(.8,dpr):dpr;
