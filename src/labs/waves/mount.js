import {stage} from './scene.js';
import {farStrip,charts} from './plots.js';
import {words} from './copy.js';
import {initial,experiment} from './experiment.js';
import {basis,dot,eta,packet,jets,linearized,properChange,spatialTensor} from '../../math/lorentzian/spacetimes/wave.js';
import {solarSeconds,c} from '../../math/lorentzian/spacetimes/inspiral.js';
import {bindHands} from '../kerr/hands.js';
import './style.css';

const views=['propagation','polarization','binary','detector','analysis','split'];
const experiments=['plus','cross','direction','binarySignal','distanceExp','noiseExp'];
const rad=Math.PI/180,angles=['theta','phi','psi','phase','angle','inclination'];
const bounds={amplitude:[0,1e-4],frequency:[1,2000],phase:[-360,360],cycles:[1,20],ratio:[-1,1],theta:[0,180],phi:[-360,360],psi:[-180,180],
  m1:[.8,100],m2:[.8,100],r0:[12.01,45],f0:[.1,4000],distance:[.001,1500],inclination:[0,180],angle:[-180,180],length:[1,1e8],laser:[100,3000],noise:[0,5]};
const waveKeys=['amplitude','frequency','cycles','phase','ratio'],sourceKeys=['m1','m2','r0','f0','distance','inclination'],common=['theta','phi','psi','angle','length','laser','noise'];
const fmt=x=>Number.isFinite(x)?Number(x.toPrecision(5)).toString():'—';
export const createSession=()=>({p:initial(),view:'propagation',exp:'plus',epoch:'arrival',frame:'local',shape:'ring',scale:'amplified',fraction:.5,by:'separation'});
export function mount(root,{session:s,language,devices}){
  const en=()=>language.get()==='en',t=k=>words[k]?.[en()?1:0]??k,loc=(zh,eng)=>en()?eng:zh;
  const ctl=new AbortController(),opts={signal:ctl.signal},word=k=>'<span data-word="'+k+'"></span>';
  const button=k=>'<button type="button" data-act="'+k+'">'+word(k)+'</button>';
  const select=(k,label=k)=>'<label>'+word(label)+'<select name="'+k+'"></select></label>';
  const number=k=>'<label>'+word(k)+'<input type="number" step="any" required name="'+k+'" min="'+bounds[k][0]+'" max="'+bounds[k][1]+'"></label>';
  root.innerHTML=`<main class="gw"><header><a href="#/geometry">MANIFOLD</a><nav><a href="#/geometry/sculptor">雕塑台 · Sculptor</a><a href="#/spacetime/cosmology">宇宙学 · Cosmology</a><button data-act="lang"></button></nav></header><div class="gw-layout">
  <section class="gw-stage"><h1>${word('title')}</h1><nav class="gw-tabs">${views.map(button).join('')}</nav><div class="gw-field"><canvas data-world></canvas><canvas data-chart></canvas><canvas data-far hidden></canvas>
  <div class="gw-caption" data-caption></div><div class="gw-panel-title" data-left></div><div class="gw-panel-title right" data-right></div><i data-cursor hidden></i></div>
  <div class="gw-plot"><canvas data-strip></canvas></div><div class="gw-meters"><span>h₊ <b data-hp></b></span><span>h× <b data-hc></b></span><span>ΔL <b data-dl></b></span></div>
  <div class="gw-time">${button('play')}${button('reset')}<input name="timeline" type="range" min="0" max="1" step=".00001" aria-label="Experiment timeline"><output data-time></output></div></section>
  <aside><section>${select('experiment')}<p data-guide></p><div class="gw-pairs">${select('frame')}${select('shape')}${select('scale')}${select('epoch')}</div></section>
  <details open><summary>${word('controls')}</summary><form><div data-plane>${select('polar')}<div class="gw-pairs">${waveKeys.map(number).join('')}</div></div>
  <div data-binary>${select('system')}${select('initialBy')}<div class="gw-pairs">${sourceKeys.map(number).join('')}</div></div>
  <div class="gw-pairs">${common.map(number).join('')}</div><button type="submit">${word('apply')}</button></form><output role="status" data-error></output></details>
  <h2>${word('inspector')}</h2><details open><summary>${word('wave')}</summary><pre data-local></pre><p>${word('localHelp')}</p></details><details open><summary>${word('response')}</summary><pre data-det></pre><p>${word('detHelp')}</p></details>
  <details data-orbit><summary>${word('orbit')}</summary><pre data-bbh></pre><p>${word('orbitHelp')}</p></details>
  <details data-geom><summary>${word('geometry')}</summary><pre data-tensor></pre><p>${word('geomHelp')}</p></details>
  <details><summary>${word('hands')}</summary>${button('start')}${button('stop')}<output data-hand></output><p>${word('handHelp')}</p><video hidden muted playsinline></video></details>
  <a href="https://gwosc.org/events/GW150914/" target="_blank" rel="noreferrer">GWOSC · GW150914 ↗</a></aside></div></main>`;
  const $=q=>root.querySelector(q),f=k=>$('[name="'+k+'"]'),out=(k,v)=>{const el=$('[data-'+k+']');if(el.textContent!==v)el.textContent=v;};
  let model,scene,playing=false,frameId=0,clock=0,disposed=false,selection=null,seq=0,lastRead=0,tensorKey='',status='off';
  function build(p){const now=performance.now(),next=experiment(p);model=next;s.p=p;$('.gw').dataset.computeMs=(performance.now()-now).toFixed(2);
    $('.gw').dataset.version=++seq;selection=null;tensorKey='';out('error','');}
  function options(k,items,value){f(k).replaceChildren(...items.map(id=>new Option(t(id),id)));f(k).value=value;}
  function labels(){
    for(const el of root.querySelectorAll('[data-word]'))el.textContent=t(el.dataset.word);
    document.title=t('title')+' · MANIFOLD';$('[data-act=lang]').textContent=en()?'中文':'English';
    options('experiment',experiments,s.exp);options('frame',['local','tt'],s.frame);options('shape',['ring','square','cube'],s.shape);
    options('scale',['amplified','physical'],s.scale);options('epoch',['arrival','source'],s.epoch);
    options('polar',['plus','cross','linear','circular','elliptical'],s.p.polar);options('system',['bbh','bns'],s.p.system);options('initialBy',['separation','freq'],s.by);
    for(const k of Object.keys(bounds)){const value=k==='f0'?(model.bin?.f0??20):s.p[k];f(k).value=Number((angles.includes(k)?value/rad:value).toPrecision(12));}
    f('r0').disabled=s.by==='freq';f('f0').disabled=s.by!=='freq';f('epoch').disabled=!model.bin;f('ratio').disabled=s.p.polar!=='elliptical';
    $('[data-plane]').hidden=!!model.bin;$('[data-binary]').hidden=!model.bin;$('[data-orbit]').hidden=!model.bin;
    for(const el of $('[data-plane]').querySelectorAll('input,select'))el.disabled=!!model.bin||(el.name==='ratio'&&s.p.polar!=='elliptical');
    for(const el of $('[data-binary]').querySelectorAll('input,select'))el.disabled=!model.bin||(el.name==='r0'&&s.by==='freq')||(el.name==='f0'&&s.by!=='freq');
    for(const k of ['frame','shape'])f(k).closest('label').hidden=s.view!=='polarization';
    f('epoch').closest('label').hidden=!model.bin;
    for(const k of views)$('[data-act='+k+']').setAttribute('aria-pressed',String(k===s.view));
    out('guide',t(({plus:'guidePlus',cross:'guideCross',direction:'guideDirection',binarySignal:'guideBinary',distanceExp:'guideDistance',noiseExp:'guideNoise'})[s.exp]));
    out('caption',t(({propagation:'propNote',polarization:s.frame==='tt'?'ttNote':'localNote',binary:'binaryNote',detector:'detNote',split:'binaryNote',analysis:'analysisNote'})[s.view]));
    $('[data-act=play]').textContent=t(playing?'pause':'play');out('hand',status==='off'?loc('摄像头关闭','Camera off'):status);
  }
  function setView(view){
    if(s.view!==view)selection=null;
    s.view=view;const analysis=view==='analysis';$('.gw-stage').dataset.view=view;
    if(analysis&&scene){scene.dispose();scene=null;const el=document.createElement('canvas');el.dataset.world='';$('[data-world]').replaceWith(el);}
    $('[data-world]').hidden=analysis;$('[data-chart]').hidden=!analysis;$('.gw-plot').hidden=analysis;$('.gw-caption').hidden=analysis;
    if(!analysis&&!scene){try{scene=stage($('[data-world]'),id=>{selection=id;draw(true);},request);}catch(e){out('error',e.message);}}
    for(const k of ['left','right'])$('[data-'+k+']').hidden=view!=='split';
    labels();draw(true);
  }
  function preset(id){
    const p={...s.p},bin=['binarySignal','distanceExp','noiseExp'].includes(id);
    p.kind=bin?'binary':'packet';let view='split';
    if(bin&&!model.bin){p.theta=p.phi=p.angle=p.psi=0;}
    if(!bin){p.polar=id==='cross'?'cross':'plus';p.crossOnly=Number(id==='cross');p.ratio=0;p.psi=0;p.theta=id==='direction'?Math.PI/2:0;p.phi=id==='direction'?Math.PI/4:0;p.angle=0;view=id==='direction'?'detector':'polarization';}
    else if(id==='noiseExp')view='analysis';
    build(p);s.exp=id;s.epoch='arrival';s.fraction=bin?.28:.5;stop();setView(view);
  }
  function measure(event,gain){
    const p=s.p,b=model.b,vec=a=>'('+a.map(fmt).join(', ')+')';
    const selected=selection?.startsWith('particle:')?scene?.point(+selection.split(':')[1]):null;
    const layer=selected&&s.view==='propagation';
    const delay=layer?selected[2]/(model.bin?.f0??p.frequency):0;
    const probeU=event.u-delay,w=model.bin?model.bin.strain(probeU):packet(probeU,p);
    const fGW=model.bin?model.bin.orbit(probeU)?.f:p.frequency;
    const probeDev=layer?model.displacement(probeU):event.dev;
    const ref=basis({...p,psi:0}),xyz=selected??[1,0,0],xi=ref.p.map((v,i)=>v*xyz[0]+ref.q[i]*xyz[1]+ref.n[i]*(layer?0:xyz[2]));
    const norm=Math.hypot(...xi),unit=xi.map(x=>norm?x/norm:0),header=selection?(selected?loc('粒子 ','Particle ')+selection.split(':')[1]:t(selection)):loc('参考粒子','Reference particle');
    const h=w?spatialTensor(w,b):null,ddh=w?spatialTensor(w,b,2):null;
    const local=w?b.p.map((_,i)=>probeDev[0]*(b.p[i]*dot(b.p,xi)-b.q[i]*dot(b.q,xi))+probeDev[1]*(b.p[i]*dot(b.q,xi)+b.q[i]*dot(b.p,xi))):null;
    out('local',[header,'u = '+fmt(probeU)+' s','n = '+vec(b.n),'p̂ = '+vec(b.p)+'    q̂ = '+vec(b.q),'f = '+fmt(fGW)+' Hz    λ = '+fmt(fGW?c/fGW:null)+' m',
      'h₊ = '+fmt(w?.plus[0])+'    h× = '+fmt(w?.cross[0]),'A = '+fmt(model.bin?model.bin.orbit(probeU)?.A:p.amplitude)+'    Φ = '+fmt(model.bin?(w?2*model.bin.orbit(probeU).phase:null):2*Math.PI*p.frequency*probeU+p.phase)+' rad',
      'ξ₀ = '+vec(xi)+' m','δξ = '+(local?vec(local):'—')+' m','δℓ = '+fmt(h?norm*properChange(unit,h):null)+' m','d²ξ/dτ² = '+(ddh?vec(ddh.map(r=>dot(r,xi)/2)):'—')+' m/s²',
      loc('显示形变 ×','Display gain ×')+fmt(gain),'τ = '+fmt(event.t)+' s (Δt)'].join('\n'));
    const d=event.det,a=model.arms;
    out('det',[t(d?.status??event.state),'u = '+vec(a.u)+'    v = '+vec(a.v),'F₊ = '+fmt(a.F[0])+'    F× = '+fmt(a.F[1]),'L/λGW = '+fmt(d?.ratio),
      'hD = '+fmt(d?.strain),'ΔLu = '+fmt(d?.du)+' m    ΔLv = '+fmt(d?.dv)+' m','ΔLdiff = '+fmt(d?.diff)+' m','Δφ = '+fmt(d?.phase)+' rad    I/I₀ = '+fmt(d?.darkPort)].join('\n'));
    if(model.bin){const m=model.bin,o=event.orbit;out('bbh',['m₁, m₂ = '+fmt(p.m1)+', '+fmt(p.m2)+' M☉','M = '+fmt(m.M/solarSeconds)+' M☉   Mc = '+fmt(m.Mc/solarSeconds)+' M☉','q = '+fmt(Math.min(p.m1,p.m2)/Math.max(p.m1,p.m2))+'    η = '+fmt(m.eta),
      'R = '+fmt(o?o.R*c/1000:null)+' km    R/M = '+fmt(o?o.R/m.M:null),'f orbit = '+fmt(o?o.f/2:null)+' Hz    fGW = '+fmt(o?.f)+' Hz',
      'Eorb = '+fmt(o?o.energy/solarSeconds:null)+' M☉c²    P = '+fmt(o?.power)+' c⁵/G',
      'D/c = '+fmt(m.D)+' s','t emit = '+(event.wave?fmt(event.u):'—')+' s','t recv = '+(s.epoch==='arrival'?'D/c + ':'')+fmt(event.t)+' s',
      'Rmin = 12M · '+(event.t>=model.duration?t('limit'):t('binaryNote'))].join('\n'));}
    const key=[seq,probeU,en()].join('/');
    if($('[data-geom]').open&&key!==tensorKey){tensorKey=key;if(!w){out('tensor',t(event.state));return;}
      const data=jets(w,b),g=linearized(data),mat=m=>m.map(r=>r.map(fmt).join('  ')).join('\n');
      const tidal=g.R.slice(1).map(row=>row[0].slice(1).map(v=>v[0]));
      out('tensor',['η',mat(eta),'h',mat(data.h),'η+h',mat(eta.map((r,i)=>r.map((x,j)=>x+data.h[i][j]))),'tr h = '+fmt(g.trace),
        'Rⁱ₀ⱼ₀ (s⁻²)',mat(tidal),'Ric⁽¹⁾',mat(g.ricci),'G⁽¹⁾',mat(g.einstein),'∂ᵘ h̄ᵤᵥ = '+vec(g.divergence),'max |□h̄| = '+fmt(Math.max(...g.box.flat().map(Math.abs)))].join('\n'));}
  }
  function draw(full=false){
    if(!model||disposed)return;const m=model,t0=m.bin?-.06*m.duration:0,time=t0+s.fraction*(m.duration-t0),event=m.event(time,s.epoch);
    const gain=s.scale==='physical'||!m.peak?1:.55/m.peak,noise=s.exp==='noiseExp';
    const state={model:m,event,gain,shape:s.shape,frame:s.frame,view:s.view};if(scene)scene.render(state);
    const inset=$('[data-far]');inset.hidden=s.view!=='binary'||!m.bin;
    if(!inset.hidden)farStrip(inset,m,time,en());
    charts(s.view==='analysis'?$('[data-chart]'):$('[data-strip]'),m,time,s.view==='analysis',noise,s.epoch,en());
    if(s.view==='split'){out('left',loc('源 · 发射窗口','Source · emission window'));out('right',s.epoch==='source'?t('before'):loc('探测器 · 抵达窗口','Detector · arrival window'));}
    out('hp',fmt(event.wave?.plus[0]));out('hc',fmt(event.wave?.cross[0]));out('dl',fmt(event.det?.diff)+' m');out('time',fmt(time)+' s');f('timeline').value=s.fraction;
    if(full||performance.now()-lastRead>125){measure(event,gain);lastRead=performance.now();}
  }
  function tick(now){frameId=0;if(disposed)return;if(playing){s.fraction=Math.min(1,s.fraction+(now-clock)/16000);clock=now;if(s.fraction===1)stop();}
    draw();if(playing)request();}
  function request(){if(!frameId&&!disposed)frameId=requestAnimationFrame(tick);}
  function stop(){playing=false;$('[data-act=play]').textContent=t('play');}
  const hands=bindHands({video:$('video'),devices,busy:()=>scene?.busy()??false,zoom:{reset(){scene?.zoom.reset();},handle(action){scene?.zoom.handle(action);}},orbit:(x,y)=>scene?.orbit(x,y),select:(x,y)=>scene?.select(x,y),
    aim:p=>{const el=$('[data-cursor]');el.hidden=!p||!scene;if(p){el.style.left=100*p.x+'%';el.style.top=100*p.y+'%';}},status:(code,msg)=>{status=msg||code;out('hand',status);}});
  root.addEventListener('click',e=>{const k=e.target.closest('[data-act]')?.dataset.act;if(!k)return;
    if(views.includes(k)){hands.clear();if(['binary','split'].includes(k)&&!model.bin)preset('binarySignal');setView(k);}
    else if(k==='lang'){language.set(en()?'zh':'en');setView(s.view);}
    else if(k==='play'){if(playing){stop();draw(true);}else{if(s.fraction>=1)s.fraction=0;playing=true;clock=performance.now();$('[data-act=play]').textContent=t('pause');request();}}
    else if(k==='reset'){stop();s.fraction=0;selection=null;scene?.reset();draw(true);}
    else if(k==='start')hands.start();else if(k==='stop')hands.stop();
  },opts);
  root.addEventListener('change',e=>{const k=e.target.name,v=e.target.value;
    if(k==='experiment')preset(v);else if(['shape','scale','frame','epoch'].includes(k)){s[k]=v;selection=null;labels();draw(true);}
    else if(k==='initialBy'){f('r0').disabled=v==='freq';f('f0').disabled=v!=='freq';}
    else if(k==='polar')f('ratio').disabled=v!=='elliptical';
    else if(k==='system'){f('m1').value=v==='bns'?1.5:32;f('m2').value=v==='bns'?1.3:22;}
  },opts);
  $('form').addEventListener('submit',e=>{e.preventDefault();const p={...s.p};try{
    for(const k of [...common,...(model.bin?sourceKeys:waveKeys)]){if(k==='f0'||f(k).disabled)continue;p[k]=f(k).valueAsNumber*(angles.includes(k)?rad:1);}
    if(model.bin){p.system=f('system').value;if(f('initialBy').value==='freq')p.r0=(Math.PI*f('f0').valueAsNumber*(p.m1+p.m2)*solarSeconds)**(-2/3);}
    else{p.polar=f('polar').value;p.crossOnly=Number(p.polar==='cross');p.ratio=p.polar==='circular'?1:p.polar==='elliptical'?p.ratio:0;}
    build(p);s.by=f('initialBy').value;stop();labels();draw(true);
  }catch(err){out('error',err.message);}},opts);
  f('timeline').addEventListener('input',()=>{stop();s.fraction=+f('timeline').value;draw(true);},opts);
  $('[data-geom]').addEventListener('toggle',()=>draw(true),opts);
  const resize=new ResizeObserver(request);resize.observe($('.gw-field'));resize.observe($('.gw-plot'));
  build(s.p);setView(s.view);return {scienceState(){
    const start=model.bin?-.06*model.duration:0;
    const time=start+s.fraction*(model.duration-start);
    return {event:model.event(time,s.epoch),model};
  },dispose(){disposed=true;cancelAnimationFrame(frameId);resize.disconnect();hands.stop();ctl.abort();scene?.dispose();}};
}
