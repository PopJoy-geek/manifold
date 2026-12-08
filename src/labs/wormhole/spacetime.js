import {diagram} from '../whitehole/diagram.js';
import {shape} from '../../math/lorentzian/spacetimes/wormhole.js';
const ns='http://www.w3.org/2000/svg';
export function causalView(svg,s,onPick){
  const ctl=new AbortController();
  if(s.model==='er'){
    const d=diagram(svg,s.chart,{signal:ctl.signal,select:({index,point})=>onPick(index,point&&[...point,Math.PI/2,0]),invalid:()=>{}});
    let prev;
    return {pick:d.pick,update(state){
      const {sample,run,q,en}=state,markers=[{p:sample.q,color:'#ffbd88'},...(state.probing?[{p:q,color:'#fff'}]:[])];
      const key=[run,en,state.probing];if(!prev||key.some((v,i)=>v!==prev[i])||state.probing)
        d.set({tracks:[{key:'black',samples:run.samples}],selected:'black',region:null,english:en,markers});
      else d.mark(markers);prev=key;
    },dispose(){ctl.abort();d.dispose();svg.replaceChildren();}};
  }
  let state,coords=[],map,lastRun,lastLang,lastSize,mark,prob;
  function node(tag,attrs,text){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;svg.append(e);return e;}
  function update(next){
    state=next;const {run,s,sample,q,en}=state,w=svg.clientWidth,h=svg.clientHeight;
    if(!w||!h)return;
    if(lastRun!==run||lastLang!==en||lastSize!==w+'/'+h){
      svg.replaceChildren();lastRun=run;lastLang=en;lastSize=w+'/'+h;svg.setAttribute('viewBox','0 0 '+w+' '+h);
      const last=run.samples.at(-1),extent=Math.max(2*s.a,...run.samples.map(v=>Math.abs(v.q[1])));
      const scale=Math.min((w-36)/(2*extent),(h-60)/Math.max(last.q[0],2*s.a)),cx=w/2,base=h-28;
      map=([t,l])=>[cx+l*scale,base-t*scale];
      node('rect',{x:0,y:0,width:cx,height:h,fill:'#20253b'});node('rect',{x:cx,y:0,width:cx,height:h,fill:'#142e32'});
      node('path',{d:'M'+cx+' 0 V'+h,stroke:'#eac187','stroke-dasharray':'5 4'});
      const label=(x,y,t)=>node('text',{x,y,fill:'#cbdedc','font-size':12},t);
      label(8,19,'B · ℓ < 0');label(cx+8,19,'A · ℓ > 0');label(8,h-8,'↑ t     ℓ →');
      for(const l of [-extent*.65,0,extent*.65]){
        const [x,y]=map([last.q[0]*.48,l]),dt=Math.max(10,Math.min(w,h)*.07),dx=shape(l,s).lapse*dt;
        for(const sign of [-1,1])node('path',{d:'M'+(x-dx)+' '+(y+sign*dt)+' L'+(x+dx)+' '+(y-sign*dt),stroke:'#81acb9',opacity:.7});
      }
      coords=run.samples.map(v=>map(v.q));node('path',{d:coords.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' '),stroke:'#f6c07e',fill:'none','stroke-width':2.5});
      const events=[[run.samples[0].q,en?'Launch':'发射']];
      if(run.reception)events.push([run.reception.q,en?'Received':'接收']);
      for(let i=1;i<run.samples.length;i++){const a=run.samples[i-1].q,b=run.samples[i].q;if(a[1]*b[1]<=0&&a[1]!==b[1]){events.push([[a[0]+(b[0]-a[0])*a[1]/(a[1]-b[1]),0],en?'Throat':'喉部']);break;}}
      for(const [ev,name] of events){const [x,y]=map(ev);node('circle',{cx:x,cy:y,r:3,fill:'#cadcdc'});label(Math.min(w-55,x+5),y-5,name);}
      mark=node('circle',{r:5,fill:'#ffc075'});prob=node('circle',{r:6,fill:'none',stroke:'white'});
    }
    const [x,y]=map(sample.q);mark.setAttribute('cx',x);mark.setAttribute('cy',y);
    const [px,py]=map(q);prob.setAttribute('cx',px);prob.setAttribute('cy',py);prob.style.display=state.probing?'':'none';
  }
  function pick(x,y){
    x*=svg.clientWidth;y*=svg.clientHeight;
    let best=-1,d=16;coords.forEach(([px,py],i)=>{const n=Math.hypot(x-px,y-py);if(n<d){best=i;d=n;}});if(best>=0)onPick(best);
  }
  svg.addEventListener('click',e=>{const b=svg.getBoundingClientRect();pick((e.clientX-b.x)/b.width,(e.clientY-b.y)/b.height);},{signal:ctl.signal});
  const obs=new ResizeObserver(()=>{if(state)update(state);});obs.observe(svg);
  return {update,pick,dispose(){ctl.abort();obs.disconnect();svg.replaceChildren();}};
}
