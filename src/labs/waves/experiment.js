import {basis,defaults,packet,deviations,validWave} from '../../math/lorentzian/spacetimes/wave.js';
import {binary,binaryDefaults,antenna,detector} from '../../math/lorentzian/spacetimes/inspiral.js';
import {nearestValueIndex} from '../spacetime/sampleTimeline.js';
export const initial=()=>({...defaults,...binaryDefaults,kind:'packet',system:'bbh',polar:'plus',angle:0,length:4000,laser:1064,noise:.18});
export function experiment(p){
  if(!validWave(p)||![p.angle,p.length,p.laser,p.noise].every(Number.isFinite)||!(p.length>0&&p.laser>0&&p.noise>=0))throw RangeError('Invalid weak-wave or detector parameters');
  const bin=p.kind==='binary'?binary(p):null,b=basis(p),arms=antenna(b,p.angle);
  const duration=bin?bin.duration:p.cycles/p.frequency,maxF=bin?bin.fmax:p.frequency;
  const count=Math.max(320,Math.ceil(80*duration*maxF));
  if(count>100000)throw RangeError('Sampling budget exceeded · reduce initial separation or mass ratio');
  const sample=t=>bin?bin.strain(t):packet(t,p),w0=sample(0);
  const dev=deviations(0,duration,count,t=>sample(Math.max(0,Math.min(duration,t))),[w0.plus[0]/2,w0.cross[0]/2,w0.plus[1]/2,w0.cross[1]/2]);
  let seed=202610,peak=0;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296;};
  const samples=Array.from({length:count+1},(_,i)=>{
    const t=i===count?duration:duration*i/count,o=bin?.orbit(t),w=sample(t),f=o?.f??p.frequency;
    const hp=w.plus[0],hc=w.cross[0],det=detector(arms,hp,hc,p.length,p.laser,f);
    peak=Math.max(peak,Math.abs(hp),Math.abs(hc));
    return {t,hp,hc,f,amp:o?.A??Math.hypot(hp,hc),R:o?.R,energy:o?.radiated,phase:o?2*o.phase:2*Math.PI*f*t+p.phase,
      strain:det.strain??NaN,noise:Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random()),dp:dev[i][0],dc:dev[i][1]};
  });
  for(const row of samples){row.noise*=p.noise*peak;row.mixed=row.strain+row.noise;}
  function displacement(t){
    if(t<0||t>duration)return [0,0];
    const i=nearestValueIndex(samples,t,r=>r.t),j=Math.max(0,Math.min(count-1,samples[i].t>t?i-1:i));
    const u=(t-samples[j].t)/(samples[j+1].t-samples[j].t);
    return ['dp','dc'].map(key=>samples[j][key]*(1-u)+samples[j+1][key]*u);
  }
  function event(t,epoch){
    const u=bin&&epoch==='source'?t-bin.D:t;
    const wave=bin?bin.strain(u):packet(u,p),orbit=bin?.orbit(t),emitted=bin?.orbit(u),f=bin?emitted?.f:p.frequency;
    return {t,u,orbit,wave,f,det:wave?detector(arms,wave.plus[0],wave.cross[0],p.length,p.laser,f):null,
      state:bin&&!wave?(u<0?'before':'limit'):'valid',dev:wave?displacement(u):[0,0]};
  }
  return {p,b,bin,arms,duration,sample,samples,peak,maxF,fs:count/duration,event,displacement};
}
