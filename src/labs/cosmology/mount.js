import {evolution,presets,lengthGpc,timeGyr} from '../../math/lorentzian/spacetimes/friedmann.js';
import {S} from '../../math/lorentzian/spacetimes/flrw.js';
import {received,signal,triangle} from '../../math/lorentzian/spacetimes/cosmicOptics.js';
import {galaxies,catalogue} from './catalog.js';
import {skyCanvas} from './survey.js';
import {plotCanvas} from './plots.js';
import {nearestValueIndex} from '../spacetime/sampleTimeline.js';
import {copy} from './copy.js';
import {bindHands} from '../kerr/hands.js';
import './style.css';

const views=['survey','observer','spacetime','curvature','charts'];
const experiments={expansion:'survey',hubble:'charts',light:'spacetime',redshift:'spacetime',models:'charts',horizons:'charts',geometry:'curvature',compare:'observer'};
export const createSession=()=>({model:'lcdm',p:{h0:70,...presets.lcdm},experiment:'expansion',view:'survey',a:1,observer:0,target:1,
  spacing:1,ae:.48,second:.68,wave:486.1,grid:true,horizon:false,size:.7});
const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(5)).toString():'—';
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export function mount(root,{session:s,language,devices}){
  const en=()=>language.get()==='en',t=k=>copy[k]?.[en()?1:0]??k,loc=(z,e)=>en()?e:z;
  const controller=new AbortController(),opts={signal:controller.signal};
  const label=k=>'<span data-word="'+k+'"></span>',btn=k=>'<button type="button" data-act="'+k+'">'+label(k)+'</button>';
  const select=k=>'<label>'+label(k)+'<select name="'+k+'"></select></label>';
  const num=(k,caption,lo,hi)=>'<label>'+caption+'<input name="'+k+'" type="number" min="'+lo+'" max="'+hi+'" required step="any"></label>';
  root.innerHTML=`<main class="cx"><header><a href="#/geometry">MANIFOLD</a><nav><a href="#/spacetime/wormhole">虫洞 · Wormhole</a><button data-act="lang"></button></nav></header>
  <div class="cx-layout"><section class="cx-stage"><div class="cx-heading"><h1>${label('title')}</h1><output data-model></output></div>
  <nav class="cx-views">${views.map(btn).join('')}</nav><div class="cx-field"><canvas data-space></canvas><canvas data-plots hidden></canvas><div class="cx-scene-caption"><strong data-caption></strong><span data-subtitle></span></div><b data-target hidden></b><i data-aim hidden></i></div>
  <div class="cx-meters"><div>a(t)<b data-scale></b></div><div>Δt · Gyr<b data-time></b></div><div>H · km/s/Mpc<b data-h></b></div></div>
  <div class="cx-timeline">${btn('play')}${btn('rewind')}<input type="range" name="timeline" aria-label="Cosmic time" min="0" max="1" step=".00005"><output data-epoch></output></div></section>
  <aside><div class="cx-controls"><a class="black-hole-link" href="#/spacetime/gravitational-waves">引力波 · Gravitational waves</a>${select('experiment')}<p data-guide></p>${select('model')}
  <details><summary>${label('params')}</summary><form data-parameters><div class="cx-pairs">${[['h0','H₀ · km/s/Mpc',10,180],['r','Ωr',0,4],['m','Ωm',0,4],['k','Ωk',-4,4],['L','ΩΛ',-4,4]].map(x=>num(...x)).join('')}</div><p>${label('constraint')}</p><button type="submit">${label('apply')}</button></form></details>
  <output data-status role="status"></output><div class="cx-pairs">${select('receiver')}${select('source')}</div>
  <label>${label('spacing')}<input name="spacing" type="range" min=".2" max="2.8" step=".02"></label>
  <div class="cx-options"><label><input type="checkbox" name="grid">${label('grid')}</label><label><input type="checkbox" name="horizon">${label('ring')}</label></div>
  <section data-geometry hidden><label>${label('size')}<input name="size" type="range" min=".08" max="1.4" step=".01"></label><pre data-triangle></pre><p data-geometry-note></p><div class="cx-buttons">${['positive','flat','negative'].map(btn).join('')}</div></section>
  <details data-signal><summary>${label('signal')}</summary><form data-launch><div class="cx-pairs">${num('ae',label('ae'),.000001,128)}${num('second',label('second'),.000001,128)}${num('wave',label('wave'),50,5000)}</div><button type="submit">${label('send')}</button></form><pre data-events></pre><svg data-spectrum viewBox="0 0 310 92" role="img" aria-label="Emission and reception spectral lines"></svg><svg data-wave viewBox="0 0 310 28" role="img" aria-label="Local wavelength during photon propagation"><path fill="none" stroke="#9ad4ca"/></svg><pre data-wavelength></pre></details>
  <h2>${label('inspector')}</h2><details open><summary>${label('clock')}</summary><pre data-evolution></pre><p>${label('matterNote')}</p></details>
  <details open><summary>${label('distance')}</summary><pre data-dist></pre><p>${label('distNote')}</p></details>
  <details data-horizons><summary>${label('horizonTitle')}</summary><pre data-reach></pre><p>${label('horizonsGuide')}</p></details>
  <details data-tensors><summary>${label('tensor')}</summary><pre data-tensor></pre><p>${label('tensorNote')}</p></details>
  <details data-track><summary>${label('trajectory')}</summary>${select('trajectory')}${btn('run')}<pre data-geodesic></pre><p>${label('trajNote')}</p></details>
  <details><summary>${label('hand')}</summary>${btn('start')}${btn('stop')}<output data-hand></output><p>${label('handNote')}</p><video muted playsinline hidden></video></details></div></aside></div></main>`;
  const $=q=>root.querySelector(q),field=k=>$('[name="'+k+'"]'),out=(k,value)=>{const e=$('[data-'+k+']');if(e.textContent!==value)e.textContent=value;};
  const setOptions=(k,values,value)=>{const el=field(k);el.replaceChildren(...values.map(([id,txt])=>new Option(txt,id)));el.value=value;};
  for(const k of ['source','receiver'])setOptions(k,galaxies.map((g,i)=>[i,g.name]),k==='source'?s.target:s.observer);
  let hitEvents=[],bg,rows,transverse,history,comparisons,limits,sig,otherSig,version=0,renderer=null,playing=false,frame=0,lastTick=0,
    disposed=false,track=null,tensor=null,tensorAt=null,tensorJob=null,trackJob=null,lastRead=0,handStatus='off';
  function build(){
    const start=performance.now();bg=evolution(s.p);version++;s.a=clamp(s.a,bg.min,bg.max);
    const lo=Math.max(bg.min,.16),hi=Math.min(bg.max,2.8);limits=[bg.at(lo).t,bg.at(hi).t];
    s.a=clamp(s.a,lo,hi);s.ae=clamp(s.ae,lo,hi);s.second=clamp(s.second,lo,hi);
    s.size=clamp(s.size,.08,maxSide());
    comparisons=Object.fromEntries(Object.entries(presets).map(([k,p])=>[k,evolution({...p,h0:s.p.h0})]));
    history=Array.from({length:141},(_,i)=>{const t=limits[0]+(limits[1]-limits[0])*i/140,a=bg.atTime(t);return {...bg.at(a),horizons:bg.horizons(a)};});
    trackJob?.terminate();trackJob=null;track=null;out('geodesic','—');clearTensor();pairs();
    $('.cx').dataset.modelVersion=version;$('.cx').dataset.computeMs=(performance.now()-start).toFixed(3);
  }
  function maxSide(){return bg.K>0?Math.min(1.4,1.18/Math.sqrt(bg.K)):1.4;}
  function pairs(){
    rows=catalogue(bg,s.observer,s.spacing);transverse=rows.map(g=>S(bg.K,g.chi));signals();
  }
  function signals(){clearTensor();const chi=rows[s.target].chi;sig=signal(bg,s.ae,chi);otherSig=signal(bg,s.second,chi);}
  function labels(){
    for(const el of root.querySelectorAll('[data-word]'))el.textContent=t(el.dataset.word);
    document.title=t('title')+' · MANIFOLD';$('[data-act=lang]').textContent=en()?'中文':'English';
    setOptions('model',[...Object.keys(presets),...(s.model==='custom'?['custom']:[])].map(k=>[k,t(k)]),s.model);
    setOptions('experiment',Object.keys(experiments).map(k=>[k,t(k)]),s.experiment);
    setOptions('trajectory',['comoving','radial','tilted','particle'].map(k=>[k,t(k)]),field('trajectory').value||'comoving');
    field('source').value=s.target;field('receiver').value=s.observer;
    for(const k of ['h0','r','m','k','L'])field(k).value=s.p[k];
    for(const k of ['ae','second','wave','size','spacing'])field(k).value=s[k];
    field('size').max=maxSide();
    field('grid').checked=s.grid;field('horizon').checked=s.horizon;out('model',t(s.model));
    const specific={milne:loc('Milne 的负曲率只属于空间截面，四维时空平直。','Milne has negatively curved spatial slices in flat spacetime.'),
      radiation:loc('纯辐射的标量曲率为零，潮汐曲率仍然存在。','Pure radiation has zero scalar curvature and nonzero tidal curvature.'),
      deSitter:loc('这里使用完整的平直膨胀图，向过去的共形时间无限长。','The full expanding flat patch extends infinitely far into the conformal past.')};
    out('guide',[t(s.experiment+'Guide'),specific[s.model]].filter(Boolean).join(' '));
    out('geometry-note',loc('三个对照取 Ωm=0.3，以 ΩΛ 补足总和。曲率符号本身不能确定全局拓扑或未来是否坍缩。','The comparisons fix Ωm=0.3 and balance the total with ΩΛ. Curvature sign alone determines neither global topology nor future recollapse.'));
out('hand',handStatus==='off'?loc('摄像头关闭','Camera off'):handStatus);
    $('[data-geometry]').hidden=s.view!=='curvature';$('[data-act=play]').textContent=t(playing?'pause':'play');
    for(const k of views)$('[data-act='+k+']').setAttribute('aria-pressed',String(k===s.view));
  }
  function view(k){
    s.view=k;const space=k==='observer'||k==='survey';
    if(!space&&renderer){
      renderer.dispose();renderer=null;
      const fresh=document.createElement('canvas');fresh.dataset.space='';$('[data-space]').replaceWith(fresh);
    }
    $('[data-space]').hidden=!space;$('[data-plots]').hidden=space;
    if(space&&!renderer){try{renderer=skyCanvas($('[data-space]'),pick,requestDraw);}catch(e){out('status',e.message);}}
    if(space&&renderer)out('caption',t(k==='survey'?'surveyNote':'skyNote'));
    out('subtitle',space?t('viewHelp'):'');$('.cx-scene-caption').hidden=!space;
    labels();draw(true);
  }
  function pick(id){if(id==='signal'){$('[data-signal]').open=true;out('status',t('signal'));return;}
    s.target=id;field('source').value=id;signals();draw(true);}
  function chooseExperiment(k){
    s.experiment=k;$('[data-signal]').open=['light','redshift'].includes(k);$('[data-horizons]').open=k==='horizons';
    view(experiments[k]);
  }
  function clearTensor(){tensorJob?.terminate();tensorJob=null;tensor=null;tensorAt=null;out('tensor','—');}
  function worker(task,done){
    const w=new Worker(new URL('./science.worker.js',import.meta.url),{type:'module'});
    w.onmessage=({data})=>{w.terminate();if(!disposed)done(data);};w.onerror=e=>{w.terminate();if(!disposed)done({error:e.message});};
    w.postMessage(task);return w;
  }
  function regularQ(at){
    const {chi,bearing:[x,y,z]}=rows[s.target];
    return [at.t,chi,Math.atan2(Math.hypot(x,y),z),Math.atan2(y,x)];
  }
  function inspectTensor(at){
    if(!$('[data-tensors]').open||playing||tensorAt===at.a)return;
    clearTensor();tensorAt=at.a;out('tensor',t('pending'));
    tensorJob=worker({kind:'tensor',q:regularQ(at),p:s.p},({value,error})=>{
      tensorJob=null;tensor=value;if(error)out('tensor',error);else tensorText();
    });
  }
  function tensorText(){
    if(!tensor)return;const f=tensor,mat=m=>m.map(row=>row.map(fmt).join('  ')).join('\n');
    const entries=[];f.riemann.forEach((a,i)=>a.forEach((b,j)=>b.forEach((c,k)=>c.forEach((n,l)=>{if(Math.abs(n)>1e-8&&k<l)entries.push(i+''+j+k+l+'  '+fmt(n));}))));
    out('tensor',['q = '+regularQ(bg.at(tensorAt)).map(fmt).join(', '),'g',mat(f.g),'g⁻¹',mat(f.inverse),...f.gamma.map((m,i)=>'Γ^'+i+'\n'+mat(m)),
      'Ric',mat(f.ricci),'G',mat(f.einstein),'R = '+fmt(f.scalar),'Rμνρσ Rᵘᵛʳˢ = '+fmt(f.kretschmann),'Rⁱⱼₖₗ · k<l, |R|>10⁻⁸',...entries,...f.warnings].join('\n'));
  }
  function runTrack(){
    stop();const at=bg.at(s.a),duration=Math.min(.32/at.H,(bg.timeRange[1]-at.t)*.22);
    trackJob?.terminate();view('spacetime');out('geodesic',t('pending'));const kind=field('trajectory').value;
    trackJob=worker({p:s.p,q:regularQ(at),kind,duration},({value,error})=>{
      trackJob=null;if(error){out('geodesic',error);return;}track=value;const last=value.samples.at(-1),a=bg.atTime(last.event.q[0]),[,,th]=last.event.q,sc=S(bg.K,last.event.q[1]);
      const momentum=a*Math.hypot(last.u[1],sc*last.u[2],sc*Math.sin(th)*last.u[3]);
      out('geodesic',[t(kind)+' · '+value.status+' · '+value.reason,'q = '+last.event.q.map(fmt).join(', '),'g(u,u) = '+fmt(last.normSquared),
        (['radial','tilted'].includes(kind)?'λ':'τ')+' = '+fmt(last.lambda),'p = '+fmt(momentum)+'    ap = '+fmt(a*momentum),'max |Δg| = '+fmt(value.drift),'⚠ '+value.warnings.length].join('\n'));
      draw(true);
    });
  }
  function showSpectrum(at,travel){
    const svg=$('[data-spectrum]'),svgKey=[s.ae,s.second,s.wave,s.target,s.observer,s.spacing,version,en()].join('/');
    if(svg.dataset.key!==svgKey){
      svg.dataset.key=svgKey;svg.replaceChildren();
      const put=(tag,attrs,txt)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt)e.textContent=txt;svg.append(e);};
      const ratio=sig.ao?sig.ao/s.ae:null,lines=[.893*s.wave,s.wave,1.35*s.wave],max=Math.max(820,ratio?1.4*ratio*s.wave:1.4*s.wave),x=v=>8+294*v/max;
      put('rect',{x:x(380),y:16,width:x(780)-x(380),height:62,fill:'#243b47'});put('text',{x:x(380)+2,y:12,fill:'#a1bbc3'},loc('可见 380–780 nm','Visible 380–780 nm'));
      for(const [j,f] of [1,ratio].entries()){const y=32+32*j;put('line',{x1:8,x2:302,y1:y,y2:y,stroke:'#506472'});if(f)for(const l of lines)put('line',{x1:x(l*f),x2:x(l*f),y1:y-8,y2:y+8,stroke:j?'#edbb80':'#83d4cb','stroke-width':2});}
      put('text',{x:7,y:91,fill:'#a8bac3'},'0');put('text',{x:245,y:91,fill:'#a8bac3'},fmt(max)+' nm');
    }
    const band=v=>v<380?loc('紫外','UV'):v>780?loc('红外','IR'):loc('可见','visible');
    const waveLine=r=>r.ao?fmt(s.wave*(1+r.z))+' nm · '+band(s.wave*(1+r.z))+' · z '+fmt(r.z):t(r.status);
    const now=at.a>=s.ae&&travel!==null?s.wave*at.a/s.ae:null;
    const wavePlot=$('[data-wave]');wavePlot.hidden=now===null;
    if(now){const wavelength=clamp(22*now/s.wave,2,800);wavePlot.firstChild.setAttribute('d',Array.from({length:156},(_,i)=>(i?'L':'M')+2*i+' '+(14+8*Math.sin(4*Math.PI*i/wavelength))).join(' '));}
    out('wavelength',[loc('发射','Emitted')+'  '+fmt(s.wave)+' nm · '+band(s.wave),loc('接收','Received')+'  '+waveLine(sig),
      loc('对照','Comparison')+' aₑ='+fmt(s.second)+'  '+waveLine(otherSig),loc('传播中 λ','In transit λ')+'  '+(now?fmt(now)+' nm':'—')].join('\n'));
  }
  function read(at,hz,pos){
    const g=rows[s.target],obs=received(bg,at.a,g.chi);
    out('evolution',['a = '+fmt(at.a)+'    H = '+fmt(70*at.H)+' km/s/Mpc','ȧ = '+fmt(at.adot)+'    ä = '+fmt(at.acc)+'    q = '+fmt(at.q),'ρr = '+fmt(at.rhoR)+'    ρm = '+fmt(at.rhoM)+'    ρΛ = '+fmt(at.rhoL),
      'Δτ = Δt = '+fmt(at.t*timeGyr)+' Gyr    Δη = '+fmt(at.eta),'Age = '+(hz.age.status==='finite'?fmt(hz.age.value*timeGyr)+' Gyr':t(hz.age.status)),'K = '+fmt(bg.K)+'    ³R = '+fmt(at.spatialR),
      'c = G = 1 · T* = '+fmt(timeGyr)+' Gyr · L* = '+fmt(lengthGpc)+' Gpc',
      ...(bg.low||Number.isFinite(bg.high)?[loc('膨胀分支边界','Expansion branch bounds')+' a ∈ ('+fmt(bg.low)+', '+(Number.isFinite(bg.high)?fmt(bg.high):'∞')+')']:[])].join('\n'));
    out('dist',[rows[s.observer].name+' ← '+g.name,'χ = '+fmt(g.chi*lengthGpc)+' Gpc    D(t) = '+fmt(at.a*g.chi*lengthGpc)+' Gpc','vᵣ/c = '+fmt(at.H*at.a*g.chi)+'    vpec = 0','χ n̂ = ('+g.bearing.map(n=>fmt(n*g.chi)).join(', ')+')',
      ...(bg.K>0?[loc('单程最短路径，目录限制在对跖点内。','Shortest path. The catalog stays inside the antipode.')]:[]),
      t('observer')+' · '+t(obs.status),...(obs.ao?['aₑ = '+fmt(obs.ae)+'    z = '+fmt(obs.z),'Dᴍ = '+fmt(obs.dm*lengthGpc)+'    Dₐ = '+fmt(obs.da*lengthGpc)+'    Dₗ = '+fmt(obs.dl*lengthGpc)+' Gpc',loc('回溯时间','Lookback')+' = '+fmt(obs.travel*timeGyr)+' Gyr']:[])].join('\n'));
    const reach=k=>{const r=hz[k];return r.status==='finite'?fmt(r.value*lengthGpc)+' / '+fmt(at.a*r.value*lengthGpc)+' Gpc':t(r.status);};
    out('reach',[loc('共动 / 固有半径','Comoving / proper radius'),loc('粒子','Particle')+'  '+reach('particle'),loc('事件','Event')+'  '+reach('event'),'c/H = '+fmt(hz.hubble*lengthGpc)+' Gpc',
      ...(bg.K>0?['χmax = '+fmt(hz.cap*lengthGpc)+' Gpc',loc('整个空间已因果连通（过去／未来）','Entire slice in reach (past/future)')+' '+[hz.pastCoversSlice,hz.futureCoversSlice].map(v=>v?'✓':'—').join(' / ')]:[])].join('\n'));
    const status=at.a<s.ae?loc('尚未发射','Before emission'):sig.ao&&at.a>=sig.ao?loc('已经接收','Arrived'):loc('传播中','In flight');
    out('events',[status+' · '+t(sig.status),'(tₑ, χₑ) = ('+fmt(bg.at(s.ae).t)+', '+fmt(g.chi)+')',
      sig.ao?'(tₒ, χₒ) = ('+fmt(bg.at(sig.ao).t)+', 0)':'(tₒ, χₒ) = —',sig.ao?'Δt = '+fmt(sig.travel*timeGyr)+' Gyr    νₒ/νₑ = '+fmt(sig.frequency):''].join('\n'));
    if($('[data-signal]').open)showSpectrum(at,pos);
    const tri=triangle(bg.K,s.size);out('triangle',['K = '+fmt(bg.K)+'    ³R = '+fmt(at.spatialR),'Σ∠ = '+fmt(tri.sum*180/Math.PI)+'°','D = '+fmt(at.a*s.size*lengthGpc)+' Gpc    C = '+fmt(at.a*tri.circumference*lengthGpc)+' Gpc'].join('\n'));
    inspectTensor(at);
  }
  let currentTrack=null;
  function draw(full=false){
    if(disposed||!bg)return;const at=bg.at(s.a),hz=bg.horizons(s.a),g=rows[s.target],pos=g.chi-(at.eta-bg.at(s.ae).eta);
    const signalPosition=at.a>=s.ae&&pos>=0?pos:null;
    currentTrack=null;
    if(track){const samples=track.samples;
      if(at.t>=samples[0].event.q[0]-1e-10&&at.t<=samples.at(-1).event.q[0]+1e-10)currentTrack=samples[nearestValueIndex(samples,at.t,v=>v.event.q[0])];}
    const state={...s,bg,currentTrack,rows,history,comparisons,transverse,target:s.target,horizons:hz,sig,signalPosition,track,lengthUnit:lengthGpc,en:en()};
    if(renderer)renderer.draw(state);else if(!$('[data-plots]').hidden)hitEvents=plotCanvas($('[data-plots]'),state)??[];
    out('scale',fmt(at.a));out('time',fmt(at.t*timeGyr));out('h',fmt(at.H*70));out('epoch','a = '+fmt(at.a));
    field('timeline').value=(at.t-limits[0])/(limits[1]-limits[0]);$('.cx').dataset.scaleFactor=at.a;
    if(full||!playing||performance.now()-lastRead>120){read(at,hz,signalPosition);lastRead=performance.now();}
  }
  function tick(time){
    frame=0;if(disposed)return;
    if(playing){const t=bg.at(s.a).t+(time-lastTick)/18000*(limits[1]-limits[0]);lastTick=time;
      if(t>=limits[1]){s.a=bg.atTime(limits[1]);stop();}else s.a=bg.atTime(t);}
    draw();if(playing)requestDraw();
  }
  function requestDraw(){if(!disposed&&!frame)frame=requestAnimationFrame(tick);}
  function stop(){playing=false;$('[data-act=play]').textContent=t('play');}
  function play(){clearTensor();if($('[data-tensors]').open)out('tensor',loc('暂停后计算当前事件的张量','Pause to evaluate tensors at this event'));playing=true;lastTick=performance.now();$('[data-act=play]').textContent=t('pause');requestDraw();}
  function apply(p,model){
    try{if(!Object.values(p).every(Number.isFinite)||Math.abs(p.r+p.m+p.k+p.L-1)>=1e-10)throw Error(t('constraint'));
      const previous=s.p;s.p={...p};try{build();}catch(e){s.p=previous;throw e;}
      stop();s.model=model;out('status','');view(s.view);
    }catch(e){out('status',e.message);}
  }
  const hands=bindHands({video:$('video'),devices,busy:()=>renderer?.busy()??false,zoom:{reset(){},handle(){}},
    orbit:(dx,dy)=>renderer?.orbit(dx,dy),select:(x,y)=>renderer?.select(x,y),aim:p=>{const el=$('[data-aim]');el.hidden=!(p&&renderer);if(p){el.style.left=p.x*100+'%';el.style.top=p.y*100+'%';}},
    status:(code,msg)=>{handStatus=msg||code;out('hand',handStatus);}});
  root.addEventListener('click',e=>{const k=e.target.closest('[data-act]')?.dataset.act;if(!k)return;
    if(views.includes(k)){hands.clear();view(k);}
    else if(k==='play'){if(playing){stop();draw(true);}else{if(bg.at(s.a).t>=limits[1]-1e-8)s.a=bg.atTime(limits[0]);play();}}
    else if(k==='rewind'){stop();s.a=bg.atTime(limits[0]);draw(true);}
    else if(k==='lang'){language.set(en()?'zh':'en');view(s.view);tensorText();}
    else if(k==='start')hands.start();else if(k==='stop')hands.stop();else if(k==='run')runTrack();
    else if(['positive','flat','negative'].includes(k)){const curvature={positive:-.2,flat:0,negative:.2}[k];apply({h0:s.p.h0,m:.3,r:0,k:curvature,L:.7-curvature},'custom');}
  },opts);
  $('[data-plots]').addEventListener('click',e=>{
    if(s.view!=='spacetime')return;const b=e.target.getBoundingClientRect();
    let near=null,distance=15;
    for(const hit of hitEvents){const d=Math.hypot(e.clientX-b.left-hit.p[0],e.clientY-b.top-hit.p[1]);if(d<distance){near=hit;distance=d;}}
    if(near){stop();s.a=near.a;$('[data-signal]').open=true;draw(true);}
  },opts);
  root.addEventListener('change',e=>{
    const k=e.target.name,v=e.target.value;
    if(k==='experiment')chooseExperiment(v);else if(k==='model'&&presets[v])apply({...presets[v],h0:s.p.h0},v);
    else if(k==='source'||k==='receiver'){
      const previousObserver=s.observer;
      if(k==='source'){if(+v===s.observer)s.observer=s.target;s.target=+v;}else{if(+v===s.target)s.target=s.observer;s.observer=+v;}
      if(previousObserver!==s.observer){trackJob?.terminate();trackJob=null;track=null;out('geodesic','—');}
      pairs();labels();draw(true);
    }else if(k==='grid'||k==='horizon'){s[k]=e.target.checked;draw(true);}
  },opts);
  root.addEventListener('input',e=>{
    const k=e.target.name,v=+e.target.value;
    if(k==='timeline'){stop();s.a=bg.atTime(limits[0]+v*(limits[1]-limits[0]));draw(true);}
    else if(k==='spacing'){s.spacing=v;pairs();draw(true);}
    else if(k==='size'){s.size=v;draw(true);}
  },opts);
  $('[data-parameters]').addEventListener('submit',e=>{e.preventDefault();apply(Object.fromEntries(['h0','r','m','k','L'].map(k=>[k,field(k).valueAsNumber])),'custom');},opts);
  $('[data-launch]').addEventListener('submit',e=>{
    e.preventDefault();const ae=+field('ae').value,second=+field('second').value,lo=bg.atTime(limits[0]),hi=bg.atTime(limits[1]);
    if(ae<lo-1e-10||ae>hi+1e-10||second<lo-1e-10||second>hi+1e-10){out('status',loc('当前发射窗口','Emission window')+' a ∈ ['+fmt(lo)+', '+fmt(hi)+']');return;}
    s.ae=ae;s.second=second;s.wave=+field('wave').value;signals();s.a=ae;out('status','');draw(true);play();
  },opts);
  for(const k of ['tensors','signal','horizons'])$('[data-'+k+']').addEventListener('toggle',()=>{if(!disposed&&bg){if(k==='tensors'&&!$('[data-tensors]').open)clearTensor();draw(true);}},opts);
  const resize=new ResizeObserver(requestDraw);resize.observe($('.cx-field'));
  build();view(s.view);return {scienceState:()=>({q:regularQ(bg.at(s.a)),at:bg.at(s.a),obs:received(bg,s.a,rows[s.target].chi),currentTrack}),dispose(){disposed=true;playing=false;cancelAnimationFrame(frame);controller.abort();resize.disconnect();hands.stop();clearTensor();trackJob?.terminate();renderer?.dispose();}};
}
