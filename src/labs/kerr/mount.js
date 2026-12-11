import {fieldSpan} from './cameraPlane.js';
import {opticalTrack} from './opticalTrack.js';
import './style.css';
import {boundaries,geometry,isco} from '../../math/lorentzian/spacetimes/kerr.js';
import {opticalRenderer} from './renderer.js';
import {diagram} from './diagram.js';
import {createViewZoom} from '../../scene/cameraGestures.js';
import {bindHands} from './hands.js';

export const createSession=()=>({m:1,chi:.7,inclination:72,azimuth:.24,field:38,radius:9,latitude:65,
  retro:false,offset:0,outer:19,emissivity:2.5,disk:true,ergo:true,drag:true,mode:0,view:'optical',
  kind:'prograde',subject:'photon',pixel:[.55,.05],fraction:0});
const words={
  title:['克尔黑洞','Kerr black hole'],optical:['光学观测','Optical image'],structure:['坐标结构与轨迹','Structure & orbits'],
  dual:['双视图对照','Compare views'],dualHint:['点击光学图中的光线，在坐标图中查看它的路径。','Select a ray in the optical image to trace its path in the coordinate diagram.'],
  orbitOptics:['金线标出沿途各事件的光学像，亮点对应当前取样。拖动或张掌旋转、双掌缩放，两图同步。','Gold traces the images of sampled events. The dot marks the current sample. Drag or move a palm to orbit both views; spread two palms to zoom.'],
  beaconNote:['光学标注通过克尔光路计算。每个取样点假设发出一次定位闪光；对光子实验，这是标记光子经过事件的假想信标。轨迹汇集不同时刻抵达的像。','Each sample is assigned a diagnostic flash traced along a Kerr light path. In photon experiments the beacon marks an event along the photon’s path. The trail collects images arriving at different times.'],
  emittedAt:['发射','Emitted'],arrivesAt:['到达','Arrives'],waiting:['正在定位光学像…','Locating optical image…'],unresolved:['此取样尚无已解光路','No resolved light path for this sample'],offscreen:['像在视场外，可缩小或转动视角','Image outside the field; zoom out or orbit'],received:['定位闪光','Event beacon'],
  optics:['观测设置','Observation'],spin:['自旋 χ','Spin χ'],mass:['质量 M','Mass M'],inclination:['相机倾角','Camera inclination'],field:['垂直视场','Vertical field'],shortField:['短边视场','Short-edge field'],
  compare:['对照 χ = 0','Compare χ = 0'],backspin:['恢复自旋','Restore spin'],
  disk:['显示吸积盘','Show accretion disk'],retro:['逆行吸积盘','Retrograde disk'],inner:['内缘偏移（从 ISCO 起）','Inner offset from ISCO'],
  outer:['盘外缘','Outer edge'],power:['辐射率指数','Emissivity exponent'],mode:['光学模式','Imaging mode'],image:['接收亮度','Received intensity'],
  skyMap:['天球方向（经度 / 余纬）','Sky longitude / colatitude'],shiftMap:['频移 g/(1+g)','Frequency shift g/(1+g)'],order:['盘面像阶','Disk image order'],captureMap:['捕获与逃逸','Capture & escape'],
  diskNote:['薄盘在赤道面发光。盘内缘跟随所选方向的 ISCO，亮度用近似辐射率和 g⁴ 计算。盘纹理用于显示结构。','The equatorial thin disk starts at the selected ISCO plus the offset. Approximate emissivity and g⁴ set the bolometric brightness; the texture illustrates structure.'],
  colorGuide:['像阶图：蓝色为首次穿过赤道，橙色为第二次，绿色为更高阶。捕获图：红色到达视界外截止面，绿色逃逸，蓝色为步数用尽。天球方向以红、绿通道分别表示归一化经度和余纬。','Image order: blue for the first equatorial crossing, orange for the second, green for later ones. Capture map: red reaches the exterior cutoff, green escapes, blue exhausts the step budget. Sky direction encodes normalized longitude in red and colatitude in green.'],
  structureNote:['此图用扁球坐标画出曲面和轨迹。青色为外视界，紫色为内柯西视界，橙色为静止极限，粉色为环奇点。外视界与静止极限之间是能层。','This oblate coordinate diagram shows the outer horizon in teal, inner Cauchy horizon in violet, static limit in amber and ring singularity in pink. The ergoregion lies between the outer horizon and static limit.'],
  dragNote:['箭头显示零角动量观察者的 dφ/dt。弧长对应 11M 坐标时间内的角位移。','Arrows show dφ/dt of a zero-angular-momentum observer. Each arc spans the angular displacement in 11M of coordinate time.'],
  ergo:['静止极限面','Static limit'],drag:['拖曳角速度场','Frame dragging field'],probe:['局部测量','Local measurements'],
  radius:['测量 / 发射半径','Probe / launch radius'],latitude:['测量余纬 θ','Probe colatitude θ'],
  physics:['时空参数','Spacetime parameters'],curvature:['探针处的度规与曲率','Metric & curvature at probe'],orbit:['测地线实验','Geodesic experiments'],
  prograde:['顺行圆轨道','Prograde circular orbit'],retrograde:['逆行圆轨道','Retrograde circular orbit'],infall:['零角动量径向落体','Zero-angular-momentum infall'],
  capture:['向内发射光子','Ingoing photon'],escape:['向外发射光子','Outgoing photon'],run:['显示实验轨迹','Show experiment trajectory'],
  photon:['所选光线','Selected camera ray'],orbitData:['所选实验','Selected experiment'],rayPath:['查看此光线路径','Show this ray path'],
  timeline:['沿轨迹取样','Trajectory sample'],play:['播放轨迹','Play trajectory'],pause:['暂停','Pause'],inspector:['科学检查器','Science inspector'],
  hint:['拖动旋转 · 滚轮缩放 · 点击选择光线','Drag to orbit · Scroll to zoom · Click to inspect a ray'],
  structHint:['点击轨迹可查看该点的坐标与参数','Select a point on the trajectory to inspect its coordinates'],
  camera:['手势控制','Hand controls'],start:['启用摄像头','Start camera'],stop:['关闭摄像头','Stop camera'],
  handHint:['单掌移动可旋转视角。双手张开，停稳后拉远两掌可放大，靠近可缩小。先用食指指向目标，再捏合拇指和食指以选中。','Move an open palm to orbit. Hold both palms open, then spread them to zoom in or bring them closer to zoom out. Point at a target, then pinch thumb and index finger to select it.'],
  selectedNote:['E 为能量，Lz 为轴向角动量，Q 描述离开赤道面的运动。反向追踪采用指向过去的 k。g 是接收与发射频率之比。偏折角比较相机与逃逸球面测得的方向，以扁球坐标轴对齐两端局部标架。Δφ 保留绕转圈数。','E is energy, Lz axial angular momentum and Q the Carter constant for polar motion. Backward rays have past-directed k. The frequency ratio g compares reception to emission. The deflection compares local sky directions at the camera and escape sphere using oblate-coordinate axes to align the frames. Δφ retains winding.'],
  metricNote:['g 将坐标分量转换为时空间隔，Γ 给出坐标基的变化，Ric 是 Ricci 张量，K 是 Riemann 曲率的完全收缩。','g measures spacetime intervals, Γ describes the changing coordinate basis, Ric is the Ricci tensor and K is the full Riemann contraction.'],
  outerH:['外事件视界','Outer horizon'],innerH:['内柯西视界','Inner Cauchy horizon'],staticLimit:['赤道静止极限','Equatorial static limit'],ring:['赤道奇点','Equatorial singularity'],
  zeroSpin:['χ = 0 时能层在视界外消失，中心奇点位于 r = 0。','At zero spin the exterior ergoregion disappears and the central singularity lies at r = 0.'],
  extreme:['极端自旋时，内外视界重合。','At extremal spin the two horizons coincide.'],
  boundsNote:['r₊ 与 r₋ 是两个视界的坐标半径。ω = −gₜφ/gφφ；ΩH = a/(r₊²+a²)。ISCO 是最内稳定赤道圆轨道。','r₊ and r₋ are the horizon radii. ω = −gₜφ/gφφ; ΩH = a/(r₊²+a²). ISCO is the innermost stable equatorial circular orbit.'],
  boundary:['外部积分在 r₊ + 0.0005M 停止。逃逸边界为 400M。','Exterior integration stops at r₊ + 0.0005M. The escape sphere is at 400M.'],
  loading:['计算中…','Computing…'],off:['摄像头关闭','Camera off'],tracking:['摄像头已开启','Tracking'],permission:['等待摄像头权限','Waiting for camera access'],
  escaped:['到达逃逸球面','Reached escape sphere'],'horizon-limit':['到达外视界截止面','Exterior horizon cutoff'],duration:['达到积分时长','Integration interval completed'],
  'polar-axis-limit':['到达坐标轴精度截止','Polar conditioning limit'],'horizon-step-rejected':['视界边界已拒绝此步','Step rejected at horizon'],'numerical-failure':['数值积分失败','Numerical integration failed'],
  'step-budget':['达到步数上限','Step budget exhausted'],unevaluated:['无对应交点','No matching intersection'],deflect:['偏折角（两端局部标架，°）','Deflection (endpoint ZAMO frames, °)']
};
const number=n=>Number.isFinite(n)?Number(n.toPrecision(6)).toString():'—';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export function mount(root,{session:s,language,devices,current}){
  const abort=new AbortController(),listeners={signal:abort.signal},labels=k=>'<span data-word="'+k+'"></span>';
  const btn=k=>'<button type="button" data-action="'+k+'">'+labels(k)+'</button>';
  const range=(key,label,min,max,step,unit='')=>'<label>'+labels(label)+' <output data-value="'+key+'"></output><input aria-label="'+label+'" data-unit="'+unit+'" type="range" name="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
  const check=(key,label)=>'<label class="kr-check"><input type="checkbox" name="'+key+'">'+labels(label)+'</label>';
  const opts=keys=>keys.map(k=>'<option value="'+k+'" data-word="'+k+'"></option>').join('');
  root.innerHTML=`<main class="kr"><header><b>MANIFOLD</b><a href="#/spacetime/white-hole">白洞 · White Hole</a> <a href="#/spacetime/schwarzschild/appearance">Schwarzschild</a><button data-action="lang"></button></header>
  <div class="kr-layout"><section class="kr-stage"><div class="kr-tabs">${btn('optical')}${btn('structure')}${btn('dual')}</div>
  <div class="kr-frame">
    <div class="kr-pane" data-pane="optical"><canvas data-optical></canvas><svg class="kr-image-track" aria-hidden="true" style="display:none"><path/><circle r="5"/></svg><output data-beacon hidden></output><i class="kr-target" hidden></i><b class="kr-pane-label">${labels('optical')}</b><output data-error></output></div>
    <div class="kr-pane" data-pane="structure" hidden><canvas data-diagram hidden></canvas><b class="kr-pane-label">${labels('structure')}</b></div>
    <h1>${labels('title')}</h1><i class="kr-hand" hidden></i>
  </div>
  <footer><span data-hint></span><output data-picked></output></footer></section><aside><h2>${labels('inspector')}</h2><span><a class="black-hole-link" href="#/spacetime/wormhole">虫洞 · Wormhole</a> · <a class="black-hole-link" href="#/spacetime/cosmology">宇宙学 · Cosmology</a> <a class="black-hole-link" href="#/spacetime/gravitational-waves">引力波 · Gravitational waves</a></span>
  <fieldset><legend>${labels('optics')}</legend>${range('chi','spin',-1,1,.01)}${btn('compare')}${range('m','mass',.5,5,.1)}
  ${range('inclination','inclination',3,89,1,'°')}${range('field','field',17,68,1,'°')}
  <label>${labels('mode')}<select name="mode">${opts(['image','order','captureMap','shiftMap','skyMap'])}</select></label>
  ${check('disk','disk')}${check('retro','retro')}${range('offset','inner',0,3,.1,' M')}${range('outer','outer',14,32,1,' M')}${range('emissivity','power',1,4,.1)}
  <p>${labels('diskNote')}</p><p>${labels('colorGuide')}</p></fieldset>
  <fieldset><legend>${labels('probe')}</legend>${range('radius','radius',2.05,22,.05,' M')}${range('latitude','latitude',2,178,1,'°')}${check('ergo','ergo')}${check('drag','drag')}
  <pre data-params></pre><p data-special></p><p>${labels('boundsNote')}</p><p>${labels('structureNote')}</p><p>${labels('dragNote')}</p></fieldset>
  <fieldset><legend>${labels('orbit')}</legend><select name="kind">${opts(['prograde','retrograde','infall','capture','escape'])}</select>${btn('run')}${btn('rayPath')}<p>${labels('beaconNote')}</p>
  ${range('fraction','timeline',0,1,.001)}${btn('play')}<pre data-sample></pre></fieldset>
  <fieldset><legend data-detail-title></legend><pre data-detail></pre><p>${labels('selectedNote')}</p><p>${labels('boundary')}</p></fieldset>
  <details><summary>${labels('curvature')}</summary><p>${labels('metricNote')}</p><pre data-curvature></pre></details>
  <fieldset><legend>${labels('camera')}</legend>${btn('start')}${btn('stop')}<output data-camera></output><p>${labels('handHint')}</p><video muted playsinline hidden></video></fieldset>
  </aside></div></main>`;
  const get=sel=>root.querySelector(sel),frame=get('.kr-frame'),canvas=get('[data-optical]'),map=get('[data-diagram]');
  const worker=new Worker(new URL('./inspector.worker.js',import.meta.url),{type:'module'});
  const translate=k=>words[k]?.[language.get()==='en'?1:0]??k;
  let renderer,picks=[],path=null,metric=null,job=0,jobs={},timer=0,paint=0,play=0,lastTime=0,previousSpin=.7,camCode='off',camMessage='',mouse=null;
  const tasks=new Set(),nativePointers=new Set();
  const images=opticalTrack(canvas.parentElement,schedule);
  let selectedError='',pickedSurface=null;
  function request(...names){
    for(const name of names){tasks.add(name);jobs[name]=++job;if(name==='metric')metric=null;else if(name===s.subject){path=null;selectedError='';}}
    clearTimeout(timer);timer=setTimeout(()=>{for(const task of tasks)worker.postMessage({task,id:jobs[task],s});tasks.clear();},45);
  }
  worker.onmessage=({data})=>{
    if(!current() || jobs[data.task]!==data.id)return;
    if(data.task==='metric')metric=data.result??data.error;
    else if(data.task===s.subject){path=data.result;selectedError=data.error??'';}
    details();schedule();
  };
  worker.onerror=e=>{if(current())get('[data-error]').textContent=e.message;};
  function sync(){
    for(const el of root.querySelectorAll('[data-word]'))el.textContent=translate(el.dataset.word);
    document.title=translate('title')+' · MANIFOLD';
    get('[data-action=lang]').textContent=language.get()==='en'?'中文':'English';
    get('[data-action=compare]').textContent=translate(s.chi===0?'backspin':'compare');
    for(const el of root.querySelectorAll('input,select')){
      const k=el.name;
      if(el.type==='checkbox')el.checked=s[k];
      else if(k==='mode')el.selectedIndex=s.mode;
      else el.value=s[k];
      const out=get('[data-value="'+k+'"]');if(out)out.textContent=number(s[k])+el.dataset.unit;
    }
    frame.dataset.view=s.view;
    get('[name=field]').parentElement.querySelector('span').textContent=translate(s.view==='dual'?'shortField':'field');
    canvas.parentElement.hidden=canvas.hidden=s.view==='structure';
    map.parentElement.hidden=map.hidden=s.view==='optical';
    for(const key of ['optical','structure','dual'])get('[data-action='+key+']').setAttribute('aria-pressed',String(s.view===key));
    get('[data-hint]').textContent=translate(s.subject==='orbit' && !canvas.hidden?'orbitOptics':{optical:'hint',structure:'structHint',dual:'dualHint'}[s.view]);
    const b=boundaries(s.m,s.chi,s.latitude*Math.PI/180),a=s.m*s.chi;
    const omega=geometry(s.m*s.radius,s.latitude*Math.PI/180,s.m,a).omega;
    get('[data-params]').textContent=rows({M:s.m,a,χ:s.chi,'r₊':b.plus,'r₋':b.minus,'rₑᵣgₒ(θ)':b.ergo,'ω(r,θ)':omega,'ΩH':b.omegaH,
      [language.get()==='en'?'ISCO pro / retro':'ISCO 顺行 / 逆行']:[isco(s.m,s.chi),isco(s.m,s.chi,true)],'rᵢₙ / rₒᵤₜ':[s.m*(isco(1,s.chi,s.retro)+s.offset),s.m*s.outer]});
    get('[data-special]').textContent=s.chi===0?translate('zeroSpin'):Math.abs(s.chi)===1?translate('extreme'):'';
    get('[data-camera]').textContent=camCode==='error'?camMessage:translate(camCode);
    details();schedule();
  }
  function rows(obj){return Object.entries(obj).map(([k,v])=>k+'   '+(Array.isArray(v)?v.map(number).join('   '):typeof v==='string'?v:number(v))).join('\n');}
  function idx(){return path?Math.round(s.fraction*(path.samples.length-1)):0;}
  function sample(){
    get('[name=fraction]').value=s.fraction;get('[data-value=fraction]').textContent=number(s.fraction);
    get('[data-sample]').textContent=path?rows({'(t, r, θ, φ)':path.samples[idx()].slice(0,4),'τ / λaff':path.samples[idx()][4],'pᵘ':path.samples[idx()].slice(5)}):'—';
    get('[data-action=play]').textContent=translate(play?'pause':'play');
  }
  function radii(){return {outerH:boundaries(s.m,s.chi,0).plus,innerH:boundaries(s.m,s.chi,0).minus,staticLimit:2*s.m,ring:0,probe:s.radius*s.m};}
  function details(){
    const surfaceR=radii();
    const picked=get('[data-picked]');
    if(pickedSurface && !map.hidden)picked.textContent=translate(pickedSurface)+' · r = '+number(surfaceR[pickedSurface]);
    else picked.textContent=path?translate(path.reason)+(path.shift?' · g = '+number(path.shift):''):'';
    get('[data-detail-title]').textContent=translate(s.subject==='orbit'?'orbitData':'photon');
    get('[data-detail]').textContent=path?translate(path.reason)+'\n'+rows({E:path.E,Lz:path.L,Q:path.Q,...(path.axisPasses?{[language.get()==='en'?'Axis passages':'穿越极轴次数']:path.axisPasses}:{}),
      [s.subject==='photon'?'kᵘ (obs)':'uᵘ / kᵘ (initial)']:path.p,'g(p,p)':path.norm,...(s.subject==='photon'?{
        'g = νobs/νem':path.shift,'rhit / M':path.hit,'n':path.order,'Δφ (rad)':path.deltaPhi,[translate('deflect')]:path.deflection}:{})}):selectedError||translate('loading');
    if(get('details').open)get('[data-curvature]').textContent=typeof metric==='string'?metric:metric?
      ['g','inverse','ricci'].map(k=>k+'\n'+metric[k].map(row=>row.map(number).join('   ')).join('\n')).join('\n\n')+'\n\n'+rows({'det g':metric.determinant,'Γʳₜₜ':metric.gamma[1][0][0],'Γᵠᵣₜ':metric.gamma[3][1][0],R:metric.scalar,K:metric.K}):translate('loading');
    sample();
  }
  function draw(){
    paint=0;
    const marker=get('.kr-target');marker.hidden=canvas.hidden || s.subject!=='photon';
    if(!marker.hidden){
      const span=fieldSpan(canvas.clientWidth,canvas.clientHeight,s.view);
      marker.style.left=(50+s.pixel[0]*50*span/canvas.clientWidth)+'%';
      marker.style.top=(50-s.pixel[1]*50*span/canvas.clientHeight)+'%';
    }
    const hit=images.draw(!canvas.hidden && s.subject==='orbit'?path:null,s,idx());
    const badge=get('[data-beacon]');badge.hidden=!hit;
    if(hit){
      badge.dataset.state=hit.state;
      const eventTime=path.samples[idx()][0]/s.m;
      badge.textContent=translate(hit.state)+' · '+translate('emittedAt')+' tₑ/M = '+number(eventTime)+(hit.arrival!=null?' · '+translate('arrivesAt')+' tₒ/M = '+number(hit.arrival/s.m):'');
    }
    if(!map.hidden)picks=diagram(map,s,path,idx());
  }
  function schedule(){if(!paint)paint=requestAnimationFrame(draw);}
  function updateCamera(){renderer?.update();if(s.subject==='photon')request('photon');schedule();}
  function orbit(dx,dy){
    s.azimuth-=dx*5;s.inclination=clamp(s.inclination+dy*100,3,89);
    get('[name=inclination]').value=s.inclination;get('[data-value=inclination]').textContent=number(s.inclination)+'°';
    updateCamera();}
  function stopPlay(){cancelAnimationFrame(play);play=0;lastTime=0;}
  function playback(now){
    if(lastTime)s.fraction=clamp(s.fraction+(now-lastTime)/9000,0,1);
    lastTime=now;if(s.fraction===1)stopPlay();else play=requestAnimationFrame(playback);
    sample();schedule();
  }
  function paneAt(clientX,clientY){
    for(const pane of [canvas,map]){
      if(pane.hidden)continue;
      const r=pane.getBoundingClientRect();
      if(clientX>=r.left && clientX<r.right && clientY>=r.top && clientY<r.bottom)return pane;
    }
    return null;
  }
  function choose(pane,clientX,clientY){
    if(!pane)return;
    const rect=pane.getBoundingClientRect();
    const x=(clientX-rect.left)/rect.width,y=(clientY-rect.top)/rect.height;
    stopPlay();
    pickedSurface=null;
    if(pane===canvas){
      const index=s.subject==='orbit' && path?images.pick(clientX-rect.left,clientY-rect.top):null;
      if(index!==null){s.fraction=index/Math.max(1,path.samples.length-1);details();schedule();return;}
      const span=fieldSpan(rect.width,rect.height,s.view);
      s.pixel=[(2*x-1)*rect.width/span,(1-2*y)*rect.height/span];s.subject='photon';s.fraction=0;request('photon');
    }else{
      const hit=picks.reduce((best,p)=>{const d=Math.hypot(x*map.clientWidth-p.x,y*map.clientHeight-p.y);return d<best.d?{...p,d}:best;},{d:15});
      if(hit.key && hit.sample==null)pickedSurface=hit.key;
      if(hit.key==='probe'){get('details').open=true;get('details').scrollIntoView({block:'nearest'});}
      else if(hit.sample!=null && path)s.fraction=hit.sample/Math.max(1,path.samples.length-1);
    }
    sync();
  }
  const hands=bindHands({video:get('video'),devices,busy:()=>nativePointers.size>0 || document.hidden,
    zoom:createViewZoom(()=>s.field,next=>{
      const value=clamp(next,17,68);
      if(Math.abs(value-s.field)>=.05){
        s.field=value;get('[name=field]').value=value;get('[data-value=field]').textContent=number(value)+'°';
        updateCamera();
      }
      return s.field;
    }),
    orbit,
    select(x,y){
      const r=frame.getBoundingClientRect(),cx=r.left+x*r.width,cy=r.top+y*r.height;
      choose(paneAt(cx,cy),cx,cy);
    },
    aim(p){const el=get('.kr-hand');el.hidden=!p;if(p){el.style.left=p.x*100+'%';el.style.top=p.y*100+'%';}},
    status(code,message){camCode=code;camMessage=message;get('[data-camera]').textContent=code==='error'?message:translate(code);}});
  function view(key){pickedSurface=null;s.view=key;sync();if(!canvas.hidden)renderer?.update();}
  function showTrajectory(){
    if(s.view==='optical' && s.subject==='photon')view('dual');
    else sync();
  }
  root.addEventListener('click',e=>{
    const key=e.target.closest('[data-action]')?.dataset.action;
    if(key==='lang'){language.set(language.get()==='en'?'zh':'en');sync();}
    if(['optical','structure','dual'].includes(key))view(key);
    if(key==='compare'){if(s.chi!==0){previousSpin=s.chi;s.chi=0;}else s.chi=previousSpin;changed('chi');}
    if(key==='run'||key==='rayPath'){stopPlay();s.subject=key==='run'?'orbit':'photon';s.fraction=0;request(s.subject);showTrajectory();}
    if(key==='start')hands.start();if(key==='stop')hands.stop();
    if(key==='play' && path){if(play)stopPlay();else{if(s.fraction===1)s.fraction=0;showTrajectory();play=requestAnimationFrame(playback);}sample();}
  },listeners);
  function changed(k){
    if(k==='fraction'){stopPlay();sample();schedule();return;}
    if(k==='kind'){stopPlay();s.subject='orbit';s.fraction=0;showTrajectory();}
    if(['radius','latitude','m','chi'].includes(k) && get('details').open)request('metric');
    if(['m','chi','kind'].includes(k) || (s.subject==='orbit'?k==='radius':['field','inclination','offset','outer','disk','retro'].includes(k)))request(s.subject);
    sync();
    if(!['radius','latitude','drag','ergo','kind'].includes(k))renderer?.update();
  }
  root.addEventListener('input',e=>{const el=e.target;if(!el.name)return;const k=el.name;
    s[k]=el.type==='checkbox'?el.checked:k==='mode'?el.selectedIndex:k==='kind'?el.value:Number(el.value);changed(k);},listeners);
  get('details').addEventListener('toggle',()=>{if(get('details').open){request('metric');details();}},listeners);
  root.addEventListener('pointerdown',e=>{nativePointers.add(e.pointerId);hands.clear();},{...listeners,capture:true});
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>nativePointers.delete(e.pointerId),listeners);
  window.addEventListener('blur',()=>{nativePointers.clear();mouse=null;hands.clear();},listeners);
  frame.addEventListener('pointerdown',e=>{const pane=paneAt(e.clientX,e.clientY);if(!pane || mouse || e.button!==0)return;hands.clear();mouse={pane,id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,drag:false};frame.setPointerCapture(e.pointerId);},listeners);
  frame.addEventListener('pointermove',e=>{if(mouse?.id!==e.pointerId)return;
    mouse.drag||=Math.hypot(e.clientX-mouse.startX,e.clientY-mouse.startY)>3;
    if(mouse.drag)orbit((e.clientX-mouse.x)/mouse.pane.clientWidth,(e.clientY-mouse.y)/mouse.pane.clientHeight);
    mouse.x=e.clientX;mouse.y=e.clientY;},listeners);
  frame.addEventListener('pointerup',e=>{if(mouse?.id!==e.pointerId)return;
    if(!mouse.drag && paneAt(e.clientX,e.clientY)===mouse.pane)choose(mouse.pane,e.clientX,e.clientY);mouse=null;},listeners);
  frame.addEventListener('lostpointercapture',()=>{mouse=null;},listeners);
  frame.addEventListener('wheel',e=>{e.preventDefault();s.field=clamp(s.field+Math.sign(e.deltaY)*2,17,68);changed('field');},{...listeners,passive:false});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){hands.stop();stopPlay();}},listeners);
  window.addEventListener('pagehide',()=>hands.stop(),listeners);
  try{renderer=opticalRenderer(canvas,()=>s,(w,h)=>{canvas.dataset.ready=w+'x'+h;},err=>{get('[data-error]').textContent=err;});}
  catch(err){get('[data-error]').textContent=err.message;}
  const resize=new ResizeObserver(()=>{renderer?.update();schedule();});resize.observe(canvas.parentElement);resize.observe(map.parentElement);
  request(s.subject);sync();
  return {scienceState:()=>({path,sample:pickedSurface?null:path?.samples[idx()],probe:pickedSurface?[0,radii()[pickedSurface],pickedSurface==='probe'?s.latitude*Math.PI/180:Math.PI/2,s.azimuth+({outerH:Math.PI/2,innerH:-Math.PI/2,staticLimit:.96}[pickedSurface]??0)]:null}),dispose(){abort.abort();hands.stop();stopPlay();cancelAnimationFrame(paint);clearTimeout(timer);resize.disconnect();images.dispose();worker.terminate();renderer?.dispose();}};
}
