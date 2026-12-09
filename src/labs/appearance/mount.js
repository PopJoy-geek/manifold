import './style.css';
import { shadowAngle } from './optics.js';
import { mountScience } from './scienceUI.js';
import { motionSession } from './motion.js';
import { bindAppearanceHands } from './handInput.js';
import { startRenderer } from './renderer.js';

import {blackHoleMass} from '../schwarzschild/massState.js';
const cameraDefaults={inclination:79,azimuth:.24,distance:42,field:32};
export const createSession=()=>({...cameraDefaults,inner:6,outer:19,mode:0,orbit:false,paused:false,time:0,overlay:false,motion:motionSession()});
const words={
  zh:{capacity:'发光源数据超出本机 GPU 的纹理容量。请减少场景中的实验数量。',compare:'双视图对照',science:'科学实验',back:'史瓦西时空',title:'史瓦西黑洞',hint:'拖动环绕 · 滚轮缩放',inclination:'观测倾角',distance:'相机距离',field:'垂直视场',inner:'盘内缘',outer:'盘外缘',mode:'成像模式',modes:['光学外观','星空与阴影','吸积盘像阶'],overlay:'科学标注',orbit:'自动环绕',play:'继续吸积盘动画',pause:'暂停吸积盘动画',reset:'复位相机',busy:'正在计算光线路径…',error:'无法显示光学图像。请启用 WebGL 2 硬件加速后重新加载。',horizon:'事件视界',photon:'光子球',isco:'最内稳定圆轨道',mass:'中心质量',shadow:'阴影角半径',note:'光线被捕获形成阴影。临界光线在光子球附近绕行，把盘面压缩成窄弧。',order:'蓝灰为直接像，橙色为第二次穿盘，薄荷绿为更高阶像。',cam:'相机',disk:'吸积盘'},
  en:{capacity:'Emitter data exceeds the GPU texture capacity. Reduce the number of experiments in the scene.',compare:'Compare views',science:'Experiments',back:'Schwarzschild spacetime',title:'Schwarzschild black hole',hint:'Drag to orbit · Scroll to zoom',inclination:'Inclination',distance:'Camera radius',field:'Vertical field',inner:'Inner edge',outer:'Outer edge',mode:'Imaging mode',modes:['Optical appearance','Lensed sky & shadow','Disk image order'],overlay:'Scientific overlay',orbit:'Auto orbit',play:'Resume disk animation',pause:'Pause disk animation',reset:'Reset camera',busy:'Computing light paths…',error:'Optical image unavailable. Enable WebGL 2 hardware acceleration and reload.',horizon:'Event horizon',photon:'Photon sphere',isco:'Innermost stable orbit',mass:'Central mass',shadow:'Shadow angular radius',note:'Captured rays form the shadow. Near the photon sphere, winding light paths compress disk images into narrow arcs.',order:'Slate marks the direct image, amber the second disk crossing, mint the higher orders.',cam:'Camera',disk:'Accretion disk'}
};
const ranges=[['inclination',2,86,1,'°'],['distance',34,80,1,' M'],['field',17,62,1,'°'],['inner',6,13,.5,' M'],['outer',15,30,.5,' M']];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function mount(root,{session:s,language,devices,current}) {
  if(s.motion.mass!==blackHoleMass.coordinateMass) {s.motion=motionSession();s.motion.mass=blackHoleMass.coordinateMass;}
  let lang=language.get(),status='busy', observerRadius=s.distance;
  const abort=new AbortController(), options={signal:abort.signal};
  const label=key=>'<span data-text="'+key+'"></span>';
  const button=key=>'<button type="button" data-action="'+key+'"></button>';
  const range=([key,min,max,step,unit])=>`<label class="bh-range">${label(key)}<output for="bh-${key}"></output><input id="bh-${key}" data-field="${key}" type="range" min="${min}" max="${max}" step="${step}" data-unit="${unit}"></label>`;
  root.innerHTML=`<main class="bh-lab"><header class="bh-header"><b>MANIFOLD</b><span class="bh-divider">/</span><span class="bh-section">Schwarzschild</span><nav><a href="#/spacetime/schwarzschild/science">坍缩与视界穿越 · Collapse &amp; horizon crossing</a><a href="#/spacetime/schwarzschild">← ${label('back')}</a><a href="#/spacetime/white-hole">白洞 · White Hole</a> <a href="#/spacetime/kerr">Kerr · 克尔黑洞</a>${button('lang')}</nav></header>
  <div class="bh-observation"><div class="bh-frame-pane"><div class="bh-viewbar"><div class="bh-view-name"></div><div class="bh-view-actions">${button('compare')} ${button('science')} ${button('overlay')}</div></div><section class="bh-field"><canvas tabindex="0"></canvas><div class="bh-title"><h1>${label('title')}</h1><span>G = c = 1 &nbsp; · &nbsp; a = 0</span></div><div class="bh-pane-opt"></div><div class="bh-pane-coord"></div><div class="bh-source-target" hidden><span></span></div>
  <aside class="bh-overlay" hidden><dl></dl><p>${label('note')}</p></aside><div class="bh-status" role="status"></div>
  <div class="bh-science-caption" hidden></div><footer class="bh-caption"><span>${label('hint')}</span><span class="bh-order" hidden>${label('order')}</span></footer></section><div class="bh-timeline" hidden></div></div>
  <aside class="bh-science" hidden></aside></div><div class="bh-hand-cursor" hidden aria-hidden="true"></div>
  <section class="bh-controls"><fieldset><legend>${label('cam')}</legend>${ranges.slice(0,3).map(range).join('')}</fieldset><fieldset><legend>${label('disk')}</legend>${ranges.slice(3).map(range).join('')}</fieldset>
  <div class="bh-tools"><span><a class="black-hole-link" href="#/spacetime/wormhole">虫洞 · Wormhole</a> · <a class="black-hole-link" href="#/spacetime/cosmology">宇宙学 · Cosmology</a> <a class="black-hole-link" href="#/spacetime/gravitational-waves">引力波 · Gravitational waves</a></span><label>${label('mode')}<select data-mode></select></label><div>${['pause','orbit','reset'].map(button).join('')}</div></div></section></main>`;
  const find=sel=>root.querySelector(sel),canvas=find('canvas');
  const inputs=[...root.querySelectorAll('[data-field]')];
  function values() {
    const w=words[lang];
    for(const input of inputs){
      const val=s[input.dataset.field]; input.value=val; input.previousElementSibling.value=Number(val.toFixed(1))+input.dataset.unit;
    }
    find('[data-mode]').value=s.mode;
    for(const key of ['pause','orbit','overlay']){
      const active=s[{pause:'paused',orbit:'orbit',overlay:'overlay'}[key]];
      const btn=find('[data-action="'+key+'"]');btn.setAttribute('aria-pressed',String(active));btn.textContent=w[key==='pause'&&active?'play':key];
    }
    find('.bh-overlay').hidden=!s.overlay;
    if(s.overlay){
      const shadow=shadowAngle(observerRadius)*180/Math.PI;
      const entries=[[w.mass,blackHoleMass.metres.toPrecision(6)+' m'],[w.horizon,'r = 2M'],[w.photon,'r = 3M'],[w.isco,'r = 6M'],[w.shadow,shadow.toFixed(2)+'°'],[w.distance,observerRadius+' M'],[w.inclination,s.inclination.toFixed(0)+'°'],[w.mode,w.modes[s.mode]]];
      find('dl').innerHTML=entries.map(([key,v])=>'<dt>'+key+'</dt><dd>'+v+'</dd>').join('');
    }
    find('.bh-order').hidden=s.mode!==2;
    find('.bh-status').hidden=status==='ready'; find('.bh-status').textContent=w[status]||'';
  }
  function translate(){
    const w=words[lang]; document.title=w.title+' · MANIFOLD';
    root.querySelectorAll('[data-text]').forEach(el=>{el.textContent=w[el.dataset.text];});
    find('[data-mode]').innerHTML=w.modes.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('');
    find('[data-action="lang"]').textContent=lang==='zh'?'English':'中文';
    find('[data-action="science"]').textContent=w.science;find('[data-action=compare]').textContent=w.compare;
    find('[data-action="reset"]').textContent=w.reset;canvas.setAttribute('aria-label',w.title+' · '+w.hint);
    values();
  }
  const pointers=new Map();
  let hands, nativeScrub=false;
  const science=mountScience(root,s.motion,language,{
    startCamera:()=>hands?.start(),stopCamera:()=>hands?.stop()
  });
  hands=bindAppearanceHands({root,canvas,science,devices,current,camera:s,refresh:values,
    inputBusy:()=>Boolean(pointers.size || nativeScrub)});
  translate();
  for(const input of inputs) input.addEventListener('input',()=>{s[input.dataset.field]=Number(input.value);values();},options);
  find('[data-mode]').addEventListener('change',e=>{s.mode=Number(e.target.value);values();},options);
  root.addEventListener('click',e=>{
    const key=e.target.closest('[data-action]')?.dataset.action;
    if(!key) return;
    if(key==='lang'){lang=lang==='en'?'zh':'en';language.set(lang);translate();science.translate();return;}
    if(key==='science'){science.toggle();return;}
    if(key==='compare'){science.compare();return;}
    if(key==='reset'){Object.assign(s,cameraDefaults);s.orbit=false;}
    if(key==='pause')s.paused=!s.paused;
    if(key==='orbit')s.orbit=!s.orbit;
    if(key==='overlay')s.overlay=!s.overlay;
    values();
  },options);
  const span=()=>{
    const [a,b]=pointers.values();
    return b ? Math.hypot(a.x-b.x,a.y-b.y) : 0;
  };
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0 || pointers.size>=2)return;
    const {pointerId,clientX:x,clientY:y}=event;
    const hit=science.pick(x,y);
    if(pointers.size) for(const pointer of pointers.values()) pointer.dragged=true;
    pointers.set(pointerId,{x,y,originX:x,originY:y,hit,dragged:pointers.size>0});
    canvas.setPointerCapture(pointerId);hands.suspend();
  },options);
  canvas.addEventListener('pointermove',event=>{
    const {clientX:x,clientY:y}=event, point=pointers.get(event.pointerId);
    if(!point){science.hover(science.pick(x,y));return;}
    const before=span(),dx=x-point.x,dy=y-point.y;
    point.x=x;point.y=y;
    if(Math.hypot(x-point.originX,y-point.originY)>3)point.dragged=true;
    if(pointers.size===2){
      const now=span();
      if(before>1 && now>1) s.field=clamp(s.field*before/now,17,62);
    }else if(point.dragged && ['launch','velocity'].includes(point.hit))science.moveLaunch(x,y,point.hit);
    else if(point.dragged){
      s.azimuth-=dx*.007; s.inclination=clamp(s.inclination+dy*.22,2,86);
    }
    values();
  },options);
  canvas.addEventListener('pointerup',event=>{
    const point=pointers.get(event.pointerId);
    if(point?.hit && !point.dragged && !['launch','velocity'].includes(point.hit)) science.select(point.hit);
    pointers.delete(event.pointerId);
  },options);
  for(const event of ['lostpointercapture','pointercancel']) canvas.addEventListener(event,e=>pointers.delete(e.pointerId),options);
  canvas.addEventListener('pointerleave',()=>science.hover(null),options);
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();hands.suspend();
    s.field=clamp(s.field+Math.sign(event.deltaY)*2,17,62);values();
  },{...options,passive:false});
  science.slider.addEventListener('pointerdown',()=>{nativeScrub=true;hands.suspend();},options);
  for(const event of ['pointerup','pointercancel']) window.addEventListener(event,()=>{nativeScrub=false;},options);
  let cleanup;
  try {cleanup=startRenderer(canvas,s,(next,radius)=>{status=next;if(radius)observerRadius=radius;values();},science.frame);}
  catch(error){console.error(error); status='error';values();}
  return {scienceState:()=>({observerRadius}),dispose(){abort.abort();hands.dispose();science.dispose();cleanup?.();}};
}
