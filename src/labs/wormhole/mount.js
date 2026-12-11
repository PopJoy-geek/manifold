import {nearestSampleIndex} from '../spacetime/sampleTimeline.js';
import {appearance} from './appearance.js';
import {spatial} from './spatial.js';
import {causalView} from './spacetime.js';
import {directImage} from './optics.js';
import {wormholeRuntime,shape,cameraFrame} from '../../math/lorentzian/spacetimes/wormhole.js';
import {geometry} from '../../math/lorentzian/spacetimes/kruskal.js';
import {bindHands} from '../kerr/hands.js';
import {createViewZoom} from '../../scene/cameraGestures.js';
import './style.css';

const words={
  title:['虫洞探索器','Wormhole Explorer'],appearance:['光学观测','Appearance'],spatial:['空间嵌入','Spatial geometry'],spacetime:['时空图','Spacetime'],split:['双图对照','Split view'],
  ellis:['可穿越虫洞 · Morris–Thorne','Traversable · Morris–Thorne'],er:['不可穿越桥 · Einstein–Rosen','Nontraversable · Einstein–Rosen'],
  model:['时空模型','Spacetime model'],experiment:['实验','Experiment'],travel:['观察者穿越','Observer traversal'],particle:['非径向粒子','Nonradial particle'],
  light:['跨喉部光信号','Light signal'],critical:['临界光线与散射','Critical rays & scattering'],orbit:['喉部光子轨道','Throat photon orbit'],
  energy:['几何与能量条件','Geometry & energy'],erParticle:['尝试穿越 · 粒子','Attempt crossing · Particle'],erLight:['尝试穿越 · 光线','Attempt crossing · Light'],
  field:['发射条件','Launch conditions'],a:['喉部半径 r₀','Throat radius r₀'],alpha:['红移强度 α','Redshift amplitude α'],l:['初始 ℓ / r₀','Initial ℓ / r₀'],side:['发射外部区域','Launch exterior'],
  theta:['初始 θ (°)','Initial θ (°)'],phi:['初始 φ (°)','Initial φ (°)'],speed:['局部速率 v/c','Local speed v/c'],
  L:['有符号角动量 / r₀','Signed angular momentum / r₀'],impact:['冲击参数 bᵢₘₚ / r₀','Impact parameter / r₀'],
  duration:['积分区间 / r₀','Integration interval / r₀'],dir:['初始径向方向','Initial radial direction'],receiver:['接收器球面 ℓ / r₀','Receiver shell ℓ / r₀'],
  run:['应用并发射','Apply & launch'],follow:['跟随物理观察者','Follow physical observer'],external:['外部静止观察者','External static observer'],
  camera:['光学相机','Optical camera'],obs:['相机 ℓ / r₀','Camera ℓ / r₀'],play:['播放','Play'],pause:['暂停','Pause'],reset:['回到起点','Rewind'],timeline:['世界线取样','Worldline sample'],
  inspector:['科学检查器','Scientific inspector'],object:['当前事件与世界线','Event & worldline'],tensor:['度规、曲率与物质','Metric, curvature & matter'],
  energyPlot:['径向分布 · ρ 与 ρ + pᵣ','Radial profile · ρ and ρ + pᵣ'],ray:['所选光学像素','Selected optical pixel'],chart:['因果图坐标','Causal chart'],
  layers:['嵌入图层','Embedding layers'],surface:['曲面','Surface'],grid:['坐标线','Grid'],paths:['测地线','Geodesics'],throat:['喉部标记','Throat marker'],
  coloring:['曲面着色','Surface color'],sides:['两侧区域','Regions'],curvature:['曲率','Curvature'],nec:['径向 NEC','Radial NEC'],
  start:['启用手势','Start hand controls'],stop:['关闭摄像头','Stop camera'],hands:['手势控制','Hand controls'],off:['摄像头关闭','Camera off'],
  palmHelp:['张掌移动可环绕，指向目标后捏合可选中。鼠标或触屏操作优先。','Move an open palm to orbit. Point, then pinch to select. Mouse and touch take priority.'],
  skyHelp:['蓝青星空来自 A，琥珀星空来自 B。每个像素沿向过去的零测地线取样。紫色表示光路未解析。拖动转向，滚轮或双指改变视场，点击检查光线。','Teal stars belong to A and amber stars to B. Each pixel samples a past-directed null ray. Violet marks unresolved rays. Drag to look, scroll or pinch to zoom, and click to inspect a ray.'],
  shapeHelp:['曲面是固定时间的赤道截面。非赤道轨迹仅投影其 ℓ 和 φ。青色为 A，蓝色为 B，金环为喉部。拖动旋转，点击曲面测量。','The surface embeds the equator at fixed time. Off-equator paths project only ℓ and φ. Teal is A, blue is B, and the gold ring is the throat. Drag to orbit or click the surface to probe.'],
  bridgeHelp:['桥面是 T=0 的赤道切片。两外部区域在 r=2M 相接。未来因果曲线的 U、V 均不减；从 I 到 III 需要 V 从正变负，从 III 到 I 需要 U 从正变负。因此两个方向均不可穿越。离开切片后的落入过程见因果图。','The bridge embeds the T=0 equator. Its exteriors meet at r=2M. Future causal curves have nondecreasing U and V. I to III would require V to decrease from positive to negative; III to I would require U to decrease from positive to negative. Follow the infall off this slice in the causal diagram.'],
  coneHelp:['横轴 ℓ，纵轴 t，刻度相同。径向光锥满足 dℓ/dt = ±exp(Φ)。类时轨迹的 τ 由随身时钟记录，光线仿射参数 λ 与固有时分别显示。','Horizontal ℓ and vertical t share one scale. Radial light obeys dℓ/dt = ±exp(Φ). τ is the traveler’s clock; light uses affine parameter λ with zero proper time.'],
  lightHelp:['从给定事件发射光信号，在另一侧指定 ℓ 的整座接收球面上寻找第一次到达。Δt 是传播的坐标时间，νᵣ/νₑ 是静止接收器与发射器所测频率之比。','Emit light at the launch event and detect its first arrival anywhere on the selected receiver shell. Δt measures coordinate travel time. νᵣ/νₑ compares frequencies in the static receiver and emitter frames.'],
  orbitHelp:['光线从喉部切向发射，可以沿面积半径固定的圆运动。这个圆轨道不稳定，微小径向扰动就能使光线离开。','Launch light tangent to the throat. Its circular orbit has constant areal radius and is unstable to small radial perturbations.'],
  particleHelp:['局部速率由发射点的静止观察者测量。增大角动量可以把穿越轨迹变为转向轨迹。三维图显示轨迹，光学图只显示已抵达相机的发射光。','The static observer at launch measures the speed. Increasing angular momentum can turn a crossing trajectory back. The embedded path records the orbit. The camera sees emission that has reached it.'],
  tensorHelp:['g 给出钟和尺的读数，Γ 决定自由落体的坐标加速度。Ric 是曲率的收缩，G 决定物质所需的应力。R 和 K 分别是标量曲率与黎曼张量的平方收缩。','The metric g sets clock and ruler readings. Γ determines free-fall coordinate acceleration. Ric contracts curvature and G determines the required stress. R is scalar curvature and K contracts the squared Riemann tensor.'],
  matterHelp:['ρ 是静止观察者测得的能量密度，pᵣ、pₜ 为径向和切向压力，径向张力为 −pᵣ。由 G/(8π) 求得。径向 NEC 要求 ρ+pᵣ≥0。此静态经典解没有给出制造方法或稳定性保证。','ρ is the static-frame energy density. pᵣ and pₜ are radial and tangential pressures. Radial tension is −pᵣ. All come from G/(8π). Radial NEC requires ρ+pᵣ≥0. Construction and stability lie beyond this classical static solution.'],
  erLaunch:['r₀ = 2M 是两侧相接处的面积半径。选择区域 I 或 III 向内发射，在因果图上查看轨迹的终点。','The areal radius at the bridge is r₀ = 2M. Launch inward from I or III and inspect the endpoint on the causal chart.'],
  launchHelp:['输入后点击“应用并发射”。ℓ 穿过零时换侧，r 是球面的面积半径。b(r) 决定形状，光线冲击参数 L/E 控制偏折。','Apply edits to launch. Signed ℓ crosses zero at the throat. r is the areal radius. The shape b(r) defines the geometry; light impact L/E controls bending.'],
  signal:['发射与接收','Emission & reception'],waiting:['正在计算…','Computing…'],unavailable:['无可用结果','Unavailable'],resolution:['光路状态','Ray status'],resolved:['已解析','Resolved'],unresolved:['未解析','Unresolved'],
  energyCondition:['能量条件','Energy conditions'],pass:['满足','satisfied'],fail:['违反','violated'],direct:['粒子直达像','Direct particle image'],delay:['传播时间','Travel time'],emission:['发射事件','Emission event'],reception:['接收事件','Reception event'],
  selected:['曲面探针','Surface probe'],sample:['世界线事件','Worldline event'],clear:['返回世界线','Return to worldline'],frame:['观察者正交标架','Observer tetrad'],status:['积分状态','Integration status'],
  opticsHelp:['亮点只显示有限历史内已求解的类时发射体直达像。观察者时间为接收时刻。背景源位于无穷远，静态星空没有有限发射时刻。','The beacon shows a resolved direct image of a timelike emitter within its recorded history. Observer time is reception time. The stationary celestial spheres at infinity have no finite emission timestamp.'],
  travelHelp:['沿时间轴追踪同一观察者；选择跟随模式可从其局部标架观看穿越。','Follow one observer on the timeline. Choose the moving camera to see the crossing in its local frame.'],
  criticalHelp:['Ellis 模型从远处入射的光线在 |L/E| = r₀ 时临界。低于阈值穿越，高于阈值返回。改变 α 后请查看新阈值。','Incoming Ellis rays are critical at |L/E| = r₀. Below it they cross; above it they return. Changing α changes the threshold.'],
  throatName:['喉部','Throat'],optTitle:['接收到的星光','Received starlight'],spaceTitle:['双侧空间截面','Two-sided spatial slice'],chartTitle:['因果结构','Causal structure'],probeHint:['点击画面测量','Click to inspect'],
  staticText:['静止观察者','Static observer'],movingText:['同一条类时世界线','Timelike worldline observer'],noReception:['积分区间内未抵达接收球面','Receiver shell not reached in this interval']
};
export const createSession=()=>({model:'ellis',experiment:'travel',view:'appearance',a:1,alpha:0,l:3,theta:90,phi:0,speed:.65,L:0,
  duration:8,dir:-1,receiver:-1.5,observer:2.8,follow:false,chart:'penrose',surface:true,grid:true,paths:true,throat:true,coloring:'sides',
  azimuthOffset:0,polarOffset:0,field:67,yaw:0,pitch:0,fraction:0});
const number=x=>Number.isFinite(x)?Number(x.toPrecision(6)).toString():'—';
const vector=a=>'('+a.map(number).join(', ')+')';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const controls={a:[.3,4,.1],alpha:[-.35,.35,.01],l:[-8,8,.05],theta:[5,175,1],phi:[-180,180,1],speed:[.1,.94,.01],L:[-7,7,.01],duration:[.5,24,.1],receiver:[-9,9,.1]};
export function mount(root,{session:s,language,devices,current}){
  const controller=new AbortController(),opts={signal:controller.signal};
  const en=()=>language.get()==='en',t=k=>words[k]?.[en()?1:0]??k;
  const word=k=>'<span data-word="'+k+'"></span>',button=k=>'<button type="button" data-action="'+k+'">'+word(k)+'</button>';
  const select=(k,name=k)=>'<label>'+word(name)+'<select name="'+k+'"></select></label>';
  const numeric=([k,[min,max,step]])=>'<label data-row="'+k+'">'+word(k)+'<input name="'+k+'" type="number" min="'+min+'" max="'+max+'" step="any" data-step="'+step+'" required></label>';
  const checks=['surface','grid','paths','throat'].map(k=>'<label><input type="checkbox" name="'+k+'">'+word(k)+'</label>').join('');
  root.innerHTML=`<main class="wm"><header><a href="#/geometry/sphere">MANIFOLD</a><nav><a href="#/spacetime/white-hole">白洞 · White Hole</a><button data-action="lang"></button></nav></header>
  <div class="wm-layout"><section class="wm-stage"><div class="wm-top"><h1>${word('title')}</h1><div>${['appearance','spatial','spacetime','split'].map(button).join('')}</div></div>
  <div class="wm-views"></div><div class="wm-note" data-hint></div><div class="wm-timeline">${button('play')}${button('reset')}<label>${word('timeline')}<input name="fraction" type="range" min="0" max="1" step=".001"></label><output data-time></output></div></section>
  <aside><a class="black-hole-link" href="#/spacetime/cosmology">宇宙学 · Cosmology</a> <a class="black-hole-link" href="#/spacetime/gravitational-waves">引力波 · Gravitational waves</a>${select('model')}${select('experiment')}<p data-guide></p>
  <form><details open><summary>${word('field')}</summary><div class="wm-form">${Object.entries(controls).map(numeric).join('')}${select('dir')}${select('side')}</div><p data-launch-help></p><button type="submit">${word('run')}</button></details></form><output role="status" data-error></output>
  <section data-opt-settings><h2>${word('camera')}</h2>${select('camera')}<label>${word('obs')}<input name="observer" type="number" min="-12" max="12" step="any"></label><p>${word('opticsHelp')}</p></section>
  <section data-er-settings>${select('chart')}</section><details data-layers><summary>${word('layers')}</summary><div class="wm-check">${checks}</div>${select('coloring')}</details>
  <h2>${word('inspector')}</h2><section><h3>${word('object')}</h3><pre data-object></pre>${button('clear')}</section><section data-signal-block><h3>${word('signal')}</h3><pre data-signal></pre></section>
  <section data-optical-block><h3>${word('ray')}</h3><pre data-ray></pre><details><summary>${word('frame')}</summary><pre data-frame></pre></details></section>
  <details data-tensor><summary>${word('tensor')}</summary><pre data-field></pre><p>${word('tensorHelp')}</p><p data-matter-help>${word('matterHelp')}</p></details>
  <section data-energy><h3>${word('energyPlot')}</h3><svg data-profile viewBox="0 0 300 92" aria-label="Energy profile"></svg></section>
  <details><summary>${word('hands')}</summary>${button('start')}${button('stop')}<output data-camera></output><p>${word('palmHelp')}</p><video muted playsinline hidden></video></details></aside></div></main>`;
  const $=sel=>root.querySelector(sel),all=sel=>[...root.querySelectorAll(sel)],input=n=>$('[name="'+n+'"]');
  const out=(k,v)=>{const el=$('[data-'+k+']');if(el.textContent!==v)el.textContent=v;};
  const jobs=new Map(),views=new Map(),pointerIds=new Set(),tracked=new Map();
  let run=null,profile=null,rt=null,probe=null,playing=0,clock=0,disposed=false,modelVersion=0;
  let inspectKey='',inspectTimer,fieldValue,ray=null,pixel=[.5,.5],optCache=null,history=[],sceneKey='',requestTime=0,cameraCode='off',cameraMsg='';
  // A long off-axis light-cone solve must never block a camera gesture.
  // Send source history once, and keep at most one outstanding and one latest request.
  let imageWorker=null,imageBusy=false,latestImage=null;
  function resetImages(){
    imageWorker?.terminate();imageWorker=null;imageBusy=false;latestImage=null;optCache=null;
  }
  function requestImage(opt){
    latestImage=opt;
    if(imageBusy)return;
    if(!imageWorker){
      imageWorker=new Worker(new URL('./image.worker.js',import.meta.url),{type:'module'});
      imageWorker.postMessage({history,a:s.a,alpha:s.alpha});
    }
    const worker=imageWorker;
    function next(){
      if(!latestImage||imageWorker!==worker)return;
      const target=latestImage;latestImage=null;imageBusy=true;
      worker.onmessage=({data})=>{
        if(imageWorker!==worker)return;
        imageBusy=false;
        if(target===optCache){
          target.image=data.image;
          if(data.error)out('error',data.error);
          if(!playing)render();
        }
        next();
      };
      worker.onerror=e=>{if(imageWorker===worker){out('error',e.message);resetImages();}};
      worker.postMessage({q:target.q,basis:target.basis});
    }
    next();
  }
  function work(task,payload,accept){
    jobs.get(task)?.terminate();const worker=new Worker(new URL('./experiment.worker.js',import.meta.url),{type:'module'});jobs.set(task,worker);
    const version=modelVersion;
    function finish(result,error){
      if(disposed||!current()||version!==modelVersion||jobs.get(task)!==worker)return;
      worker.terminate();jobs.delete(task);
      if(error){out('error',error);return;}
      accept(result);
    }
    worker.onmessage=({data})=>finish(data.result,data.error);worker.onerror=e=>finish(null,e.message);
    worker.postMessage({task,s:{...s},...payload});
  }
  const er=()=>s.model==='er';
  const paneNames=()=>s.view==='split'?(er()?['spatial','spacetime']:['appearance','spatial']):[s.view];
  function setOptions(k,items,value){
    input(k).replaceChildren(...items.map(([id,name])=>new Option(name,id)));input(k).value=String(value);
  }
  function controlsText(){
    all('[data-word]').forEach(el=>el.textContent=t(el.dataset.word));document.title=t('title')+' · MANIFOLD';
    $('[data-action=lang]').textContent=en()?'中文':'English';
    const optsFor=keys=>keys.map(k=>[k,t(k)]);
    setOptions('model',optsFor(['ellis','er']),s.model);
    setOptions('experiment',optsFor(er()?['erParticle','erLight']:['travel','particle','light','critical','orbit','energy']),s.experiment);
    setOptions('side',[['1','I'],['-1','III']],Math.sign(s.l)||1);
    setOptions('dir',[[-1,'−ℓ'],[1,'+ℓ']],s.dir);
    setOptions('camera',optsFor(['external','follow']),s.follow?'follow':'external');
    input('camera').options[1].disabled=run?.kind==='null';
    setOptions('chart',[['penrose','Penrose'],['kruskal','Kruskal']],s.chart);
    setOptions('coloring',optsFor(['sides','curvature','nec']),s.coloring);
    for(const k of Object.keys(controls)){input(k).value=s[k];$('[data-row='+k+']').hidden=er()&&k!=='a';}
    const nullRay=['light','critical','orbit'].includes(s.experiment);
    $('[data-row=L] span').textContent=t(nullRay?'impact':'L');input('speed').disabled=nullRay;
    for(const k of ['l','L','dir','theta'])input(k).disabled=s.experiment==='orbit';
    input('dir').parentElement.hidden=er();input('side').parentElement.hidden=!er();
    input('observer').value=s.observer;input('observer').disabled=s.follow;
    for(const k of ['surface','grid','paths','throat'])input(k).checked=s[k];
    $('[data-opt-settings]').hidden=er();$('[data-er-settings]').hidden=!er();$('[data-energy]').hidden=er();
    $('[data-optical-block]').hidden=er();$('[data-signal-block]').hidden=!nullRay||er();
    $('[data-action=appearance]').hidden=er();
    for(const k of ['appearance','spatial','spacetime','split'])$('[data-action='+k+']').setAttribute('aria-pressed',String(s.view===k));
    out('launch-help',t(er()?'erLaunch':'launchHelp'));
    $('[data-matter-help]').hidden=er();
    out('guide',t(er()?'bridgeHelp':({energy:'matterHelp',orbit:'orbitHelp',light:'lightHelp',critical:'criticalHelp',particle:'particleHelp',travel:'travelHelp'})[s.experiment]));
    out('hint',t(er()?'bridgeHelp':s.view==='spacetime'?'coneHelp':s.view==='spatial'?'shapeHelp':'skyHelp'));
    out('camera',t(cameraCode)+(cameraMsg?' · '+cameraMsg:''));
    playLabel();
  }
  function playLabel(){$('[data-action=play]').textContent=t(playing?'pause':'play');}
  function stop(){cancelAnimationFrame(playing);playing=0;playLabel();}
  function resetField(){
    inspectKey='';clearTimeout(inspectTimer);fieldValue=null;
    jobs.get('field')?.terminate();jobs.delete('field');
  }
  function calculate(){
    stop();hands.clear();modelVersion++;for(const w of jobs.values())w.terminate();jobs.clear();resetField();
    delete $('.wm').dataset.run;run=null;profile=null;probe=null;ray=null;optCache=null;s.fraction=0;
    rt=er()?null:wormholeRuntime(s.a,s.alpha);history=[];clearViews();
    out('error',t('waiting'));out('object','—');out('signal','—');out('ray','—');out('field','—');out('frame','—');out('time','—');
    input('fraction').value=0;input('fraction').disabled=true;$('[data-action=play]').disabled=true;controlsText();
    $('[data-profile]').replaceChildren();
    if(!er())work('profile',{},v=>{profile=v;drawProfile();render();});
    work('run',{},v=>{
      run=v;history=run.kind==='timelike'?run.samples.map(({q,u})=>[...q,...u]):[];
      if(run.kind==='null')s.follow=false;
      $('.wm').dataset.run=String(modelVersion);out('error',v.status==='failed'?v.reason:'');input('fraction').disabled=false;$('[data-action=play]').disabled=false;
      controlsText();ensureViews();render();
    });
  }
  function drawProfile(){
    const svg=$('[data-profile]');svg.replaceChildren();if(!profile)return;
    const peak=Math.max(...profile.flatMap(v=>[Math.abs(v.rho),Math.abs(v.nec)]))||1;
    const add=(tag,attrs,text)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;svg.append(el);};
    for(const [key,color] of [['rho','#79cfc9'],['nec','#f3b16c']]){
      const d=profile.map((v,i)=>(i?'L':'M')+(6+288*i/(profile.length-1))+' '+(18-51*v[key]/peak)).join(' ');
      add('path',{d,stroke:color,fill:'none','stroke-width':2});add('text',{x:key==='rho'?9:200,y:12,fill:color},key==='rho'?'ρ':'ρ + pᵣ');
    }
    add('text',{x:4,y:86,fill:'#aabec9'},'−6r₀');add('text',{x:143,y:86,fill:'#aabec9'},'0');add('text',{x:260,y:86,fill:'#aabec9'},'+6r₀');
  }
  function clearViews(){resetImages();for(const item of views.values())item.view.dispose();views.clear();$('.wm-views').replaceChildren();sceneKey='';pointerIds.clear();tracked.clear();}
  function setSample(index,q){
    stop();if(index!==undefined&&index>=0)s.fraction=run.samples[index].lambda/(run.samples.at(-1).lambda||1);
    probe=index===undefined?q:null;render();
  }
  function ensureViews(){
    const names=paneNames(),key=[s.model,s.view,s.chart].join('/');
    if(sceneKey===key||!run)return;clearViews();sceneKey=key;
    const box=$('.wm-views');box.dataset.layout=names.length===2?'split':'one';
    for(const name of names){
      const pane=document.createElement('section');pane.dataset.pane=name;
      const tag=name==='spacetime'?'svg':'canvas';
      pane.innerHTML='<h2></h2><'+tag+' data-display="'+name+'"></'+tag+'><output></output><i hidden></i>';
      box.append(pane);const el=pane.querySelector(tag);
      try{
        const view=name==='appearance'?appearance(el):name==='spatial'?spatial(el,q=>setSample(undefined,q)):causalView(el,s,setSample);
        views.set(name,{pane,view});if(name!=='spacetime')pointer(el,name);
      }catch(e){pane.querySelector('output').textContent=e.message;}
    }
  }
  function field(q){
    if(!$('[data-tensor]').open&&!['energy'].includes(s.experiment))return;
    const key=q.join('/');
    if(inspectKey===key)return;inspectKey=key;
    fieldValue=null;out('field',t('waiting'));clearTimeout(inspectTimer);
    inspectTimer=setTimeout(()=>work('field',{q},v=>{if(key===inspectKey){fieldValue=v;showField();}}),playing?150:0);
  }
  function showField(){
    if(!fieldValue)return;const v=fieldValue;
    const matrix=m=>m.map(r=>r.map(number).join('  ')).join('\n');
    const rows=['g',matrix(v.g),'g⁻¹',matrix(v.inverse),'det g = '+number(v.det??v.determinant),
      ...v.gamma.map((g,i)=>'Γ^'+i+'\n'+matrix(g)),'Ric',matrix(v.ricci),'G',matrix(v.einstein),'R = '+number(v.R??v.scalar),'K = '+number(v.K)];
    if(!er())rows.unshift('ρ = '+number(v.rho),'pᵣ = '+number(v.pr),'pₜ = '+number(v.pt),'−pᵣ = '+number(v.tension),
      'ρ + pᵣ = '+number(v.nec),...['NEC','WEC','SEC','DEC'].map(k=>k+'  '+t(v[k]?'pass':'fail')));
    out('field',[...rows,...(v.warnings??[])].join('\n'));
  }
  function opticalState(sample){
    const follow=s.follow&&run.kind==='timelike',key=[modelVersion,sample.lambda,follow,s.observer,s.azimuthOffset,s.polarOffset].join('/');
    if(optCache?.key===key)return optCache;
    const q=follow?sample.q:[sample.q[0],s.observer*s.a,clamp(s.theta*Math.PI/180+s.polarOffset,.02,Math.PI-.02),s.phi*Math.PI/180+s.azimuthOffset];
    const u=follow?sample.u:[1/shape(q[1],s).lapse,0,0,0];
    const {basis,diagnostics}=cameraFrame(rt,q,u);
    const offAxis=s.L!==0||s.azimuthOffset!==0||s.polarOffset!==0;
    const image=follow||offAxis?null:directImage(history,q,basis,s.a,s.alpha);
    optCache={key,q,u,basis,s,image,diagnostics};
    if(!follow&&offAxis&&history.length)requestImage(optCache);
    return optCache;
  }
  function sampleAt(){return run.samples[nearestSampleIndex(run.samples,s.fraction)];}
  function render(moving=false){
    if(!run||disposed)return;
    const sample=sampleAt(),q=probe??sample.q,isER=er(),at=isER?geometry(q[0],q[1],s.a/2):shape(q[1],s);
    const region=isER?at.region:Math.abs(q[1])<1e-10*s.a?t('throatName'):q[1]>0?'A':'B';
    const kind=run.kind==='null',param=kind?'λ':'τ';
    input('fraction').value=s.fraction;out('time',param+' '+number(sample.lambda)+'   t'+(isER?'ᴋ':'')+' '+number(sample.q[0]));
    const rows=[t(probe?'selected':'sample')+' · '+region,'q = '+vector(q),'r = '+number(at.r)+'    r₀ = '+number(s.a)];
    if(!isER)rows.push('ℓ = '+number(q[1])+'    Φ = '+number(at.phi),'b(r) = '+number(at.b)+'    b′(r₀) = −1','bᵢₘₚ,crit = '+number(s.a*Math.exp(-s.alpha)));
    else rows.push('U = '+number(at.U)+'    V = '+number(at.V));
    if(probe)rows.push(t('sample')+' q = '+vector(sample.q));
    rows.push('u / k = '+vector(sample.u),'g(v,v) = '+number(sample.normSquared),'τ = '+number(kind?0:sample.lambda),
      'E = '+number(isER?geometry(sample.q[0],sample.q[1],s.a/2).C*(sample.q[1]*sample.u[0]-sample.q[0]*sample.u[1])/(2*s.a):sample.E)+'    |L| = '+number(isER?0:sample.L),
      t('status')+'  '+run.status+' · '+run.reason,'max |Δg(v,v)| = '+number(run.drift)+'    ⚠ '+run.warnings+'    '+(en()?'Step halvings':'步长减半次数')+' '+run.refinements);
    out('object',rows.join('\n'));$('[data-action=clear]').hidden=!probe;
    if(kind&&!isER){const rec=run.reception;out('signal',[t('emission')+' '+vector(run.samples[0].q),rec?t('reception')+' '+vector(rec.q):t('noReception'),
      rec?'Δt = '+number(rec.travel)+'    νᵣ/νₑ = '+number(rec.g):''].join('\n'));}
    for(const [name,{view,pane}] of views){
      pane.querySelector('h2').textContent=t({appearance:'optTitle',spatial:'spaceTitle',spacetime:'chartTitle'}[name]);
      if(name==='appearance'){
        const opt=opticalState(sample);view.update(opt,moving||Boolean(playing));
        pane.querySelector('output').textContent=t(s.follow?'movingText':'staticText')+' · ℓ/r₀ = '+number(opt.q[1]/s.a);
        // GPU readback is reserved for selections and committed timeline edits.
        if(!moving&&!playing){ray=view.diagnose(...pixel);pane.dataset.gpuAngle=ray.angle??'';pane.dataset.reference=ray.reference??'';pane.dataset.side=ray.side??'';
          out('ray',[t(ray.status),ray.side?'Universe '+(ray.side>0?'A':'B'):'—','bᵢₘₚ = '+number(ray.b),'Δψ = '+number(ray.angle),'|Δψ GPU−CPU| = '+number(ray.angle===null?null:Math.abs(ray.angle-ray.reference)),'n = '+(ray.angle!==null?Math.floor(ray.angle/(2*Math.PI)):'—'),
            'νᵣ/ν∞ = '+number(ray.side?ray.g:null),t('reception')+' '+vector(opt.q),t('direct')+'  '+(opt.image?vector(opt.image.emission):t('unavailable')),
            ...(opt.image?['Δt = '+number(opt.image.delay)+'    νᵣ/νₑ = '+number(opt.image.g)]:[])].join('\n'));}
        else out('ray',t('reception')+' '+vector(opt.q)+'\n'+t('probeHint'));
        out('frame',['q = '+vector(opt.q),...opt.basis.map((row,i)=>'e'+i+' = '+vector(row)),'max |g(eᵢ,eⱼ)−δᵢⱼ| = '+number(opt.diagnostics.spatialOrthonormalityResidual)].join('\n'));
      }else{
        view.update({s,q,run,sample,profile,en:en(),probing:Boolean(probe)});
        pane.querySelector('output').textContent=name==='spatial'?(isER?'T = 0 · I / III':(Math.abs(sample.q[2]-Math.PI/2)>1e-6?'(ℓ, φ) → θ = π/2':'B  ↔  ℓ = 0  ↔  A')):(isER?s.chart:'t × ℓ');
      }
    }
    $('[data-optical-block]').hidden=!views.has('appearance');
    if(!playing||performance.now()-requestTime>380){field(q);requestTime=performance.now();}
  }
  function tick(now){s.fraction=clamp((now-clock)/8500,0,1);render();if(s.fraction>=1){stop();render();}else playing=requestAnimationFrame(tick);}
  function aim(x,y,name){
    if(!run)return;if(name==='appearance'){pixel=[x,y];render();}
    else views.get(name)?.view.pick(x,y);
  }
  function orbit(dx,dy,name){
    if(name==='spatial'){views.get(name)?.view.orbit(dx,dy);return;}
    if(name==='appearance'){
      if(s.follow){s.yaw+=dx*4;s.pitch=clamp(s.pitch-dy*3,-1.5,1.5);}
      else{s.azimuthOffset+=dx*4;const initial=s.theta*Math.PI/180;s.polarOffset=clamp(s.polarOffset+dy*3,.02-initial,Math.PI-.02-initial);}
      render(true);
    }
  }
  function pointer(el,name){
    let tap,span;
    const dist=()=>{const [a,b]=[...tracked.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
    el.onpointerdown=e=>{pointerIds.add(e.pointerId);tracked.set(e.pointerId,{x:e.clientX,y:e.clientY});
      tap=tracked.size===1?[e.clientX,e.clientY]:null;span=tracked.size===2?dist():0;
      if(name==='appearance')el.setPointerCapture(e.pointerId);};
    el.onpointermove=e=>{const prior=tracked.get(e.pointerId);if(!prior)return;
      const dx=e.clientX-prior.x,dy=e.clientY-prior.y;tracked.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(tap&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>4)tap=null;
      if(name==='appearance'){if(tracked.size===2){const d=dist();if(span&&d)s.field=clamp(s.field*span/d,15,120);span=d;render(true);}
        else if(!tap)orbit(dx/el.clientWidth,dy/el.clientHeight,name);}};
    const release=e=>{pointerIds.delete(e.pointerId);tracked.delete(e.pointerId);if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);};
    el.onpointercancel=e=>{tap=null;release(e);};
    el.onpointerup=e=>{release(e);if(tap){const b=el.getBoundingClientRect();aim((e.clientX-b.x)/b.width,(e.clientY-b.y)/b.height,name);}tap=null;};
    if(name==='appearance')el.onwheel=e=>{e.preventDefault();s.field=clamp(s.field*Math.exp(e.deltaY*.001),15,120);render(true);};
  }
  function mainPane(){return paneNames()[0];}
  const zoom=createViewZoom(()=>mainPane()==='spatial'?views.get('spatial')?.view.distance()??15:s.field,v=>{
    if(mainPane()==='spatial')views.get('spatial')?.view.zoom(v);else{s.field=clamp(v,15,120);render(true);}return v;});
  const hands=bindHands({devices,video:$('video'),busy:()=>pointerIds.size>0,zoom,
    orbit:(dx,dy)=>orbit(dx,dy,mainPane()),select:(x,y)=>aim(x,y,mainPane()),aim:p=>{
      const pane=views.get(mainPane())?.pane,el=pane?.querySelector('i');if(el){el.hidden=!p;if(p){el.style.left=100*p.x+'%';el.style.top=100*p.y+'%';}}
    },status:(code,msg)=>{cameraCode=code;cameraMsg=msg??'';out('camera',t(code)+' '+cameraMsg);}});
  function preset(){
    const k=s.experiment;s.L=k==='critical'?1.12:k==='particle'?.38:0;s.dir=-1;s.speed=.65;s.l=3;s.theta=90;s.phi=0;s.duration=k==='critical'?15:8;
    s.follow=false;s.fraction=0;s.azimuthOffset=s.polarOffset=s.pitch=s.yaw=0;
    if(k==='energy'){s.view='spatial';$('[data-tensor]').open=true;s.coloring='nec';}
    else s.coloring='sides';
  }
  root.addEventListener('click',e=>{
    const k=e.target.closest('[data-action]')?.dataset.action;if(!k)return;
    if(k==='lang'){language.set(en()?'zh':'en');controlsText();showField();render();}
    else if(['appearance','spatial','spacetime','split'].includes(k)){s.view=k;hands.clear();controlsText();ensureViews();render();}
    else if(k==='play'&&run){if(playing){stop();render();}else{if(s.fraction>=1)s.fraction=0;probe=null;clock=performance.now()-8500*s.fraction;playing=requestAnimationFrame(tick);playLabel();}}
    else if(k==='reset'){stop();s.fraction=0;probe=null;render();}
    else if(k==='clear'){probe=null;render();}
    else if(k==='start')hands.start();else if(k==='stop')hands.stop();
  },opts);
  root.addEventListener('change',e=>{
    const k=e.target.name,v=e.target.value;
    if(k==='model'){s.model=v;s.experiment=er()?'erParticle':'travel';s.view=er()?'spatial':'appearance';preset();calculate();}
    else if(k==='experiment'){s.experiment=v;preset();calculate();}
    else if(k==='camera'){s.follow=v==='follow';optCache=null;controlsText();render();}
    else if(k==='observer'){if(!e.target.validity.valid||!Number.isFinite(+v)||!v){e.target.value=s.observer;return;}s.observer=+v;optCache=null;render();}
    else if(k==='chart'){s.chart=v;ensureViews();render();}
    else if(k==='coloring'){s.coloring=v;render();}
    else if(['grid','surface','throat','paths'].includes(k)){s[k]=e.target.checked;render();}
  },opts);
  $('form').addEventListener('submit',e=>{
    e.preventDefault();const next={...s};
    if(er()){next.a=input('a').valueAsNumber;next.l=Number(input('side').value);}
    else{
      for(const k of Object.keys(controls))next[k]=input(k).valueAsNumber;
      next.dir=+input('dir').value;
      if(s.experiment!=='orbit'){
        const r=Math.hypot(next.l,1),nullRay=['light','critical'].includes(s.experiment);
        const p=nullRay?Math.exp(-next.alpha/(r*r)):next.speed/Math.sqrt(1-next.speed**2);
        if(Math.abs(next.L)>r*p){out('error',en()?'Angular momentum exceeds local launch energy.':'角动量超出该初速度允许的范围。');return;}
      }
    }
    Object.assign(s,next);calculate();
  },opts);
  input('fraction').addEventListener('input',()=>{stop();s.fraction=+input('fraction').value;probe=null;render();},opts);
  $('[data-tensor]').addEventListener('toggle',()=>{if(run&&$('[data-tensor]').open){inspectKey='';field(probe??sampleAt().q);}},opts);
  calculate();
  return {scienceState:()=>({rt,probe,sample:run&&sampleAt(),ray}),dispose(){disposed=true;stop();clearTimeout(inspectTimer);hands.stop();controller.abort();for(const w of jobs.values())w.terminate();clearViews();}};
}
