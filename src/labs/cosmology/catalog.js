import {separation} from '../../math/lorentzian/spacetimes/cosmicOptics.js';
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const rand=random(93017);
export const galaxies=Array.from({length:480},(_,i)=>{
  const z=rand()*2-1,phi=rand()*2*Math.PI,r=2.25*Math.cbrt(rand()),disk=Math.sqrt(1-z*z);
  return {name:'G'+String(i+1).padStart(3,'0'),position:i===0?[0,0,0]:i===1?[.48,.18,-.7]:[r*disk*Math.cos(phi),r*z,r*disk*Math.sin(phi)],seed:rand()};
});
export function catalogue(bg,observer,spacing){
  // Stay inside a single polar chart for the simply connected closed model.
  const scale=spacing*(bg.K>0?Math.min(1,1.48/(2.26*spacing*Math.sqrt(bg.K))):1);
  const origin=galaxies[observer].position.map(x=>x*scale);
  return galaxies.map(g=>({...separation(bg.K,origin,g.position.map(x=>x*scale)),name:g.name,seed:g.seed}));
}
