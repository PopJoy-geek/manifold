import {nearestSampleIndex} from '../spacetime/sampleTimeline.js';
import { geometry, regionEvent } from '../../math/lorentzian/spacetimes/kruskal.js';
import { viewPanes } from './cinematicModel.js';
import { diagram, inks } from './diagram.js';
import './style.css';

const words={
  title:['白洞探索器','White Hole Explorer'],sub:['永恒史瓦西时空 · 最大解析延拓','Eternal Schwarzschild spacetime · Maximal extension'],
  penrose:['彭罗斯图','Penrose diagram'],kruskal:['克鲁斯卡尔图','Kruskal diagram'],both:['双图对照','Compare diagrams'],
  cinematic:['宇宙视图','Cinematic view'],theory:['理论可视化 · 非观测图像','Theoretical visualization · Not an observational image'],
  orbitHint:['拖动环绕 · 滚轮或双指缩放 · 点选亮点','Drag to orbit · Scroll or pinch to zoom · Select a marker'],
  mathAlongside:['并排数学图','Companion diagram'],solo:['无','None'],overlay:['轨迹与视界','Tracks & horizon'],
  freeEvent:['选中事件','Selected event'],visualHelp:['亮点使用数学图的同一事件，距中心的半径为 r，虚线标出 r = 2M。发光纹理随选中样本的半径变化，星光偏折采用示意近似。相同半径的不同事件可在此投影中重合。','Each marker uses the same event as the diagrams. Its distance from the center is r. The dashed outline marks r = 2M. Emission follows the selected sample radius; stellar bending is illustrative. Distinct events at equal radius can overlap in this projection.'],
  outsideFrame:['视场外','Outside frame'],
  sceneUnavailable:['宇宙背景渲染不可用','Cosmic background unavailable'],
  experiment:['实验','Experiment'],compare:['黑洞与白洞','Black hole vs white hole'],light:['光线传播','Light propagation'],
  particle:['粒子运动','Particle motion'],causal:['两个事件的因果关系','Causal relation of two events'],
  whyCompare:['珊瑚色粒子落入未来视界，金色粒子从过去视界逸出。两者具有相同质量参数与守恒能量。拖动时间轴可对照各自的固有时进度。','The coral particle falls through the future horizon. The gold particle emerges across the past horizon. Both runs share the mass and conserved energy. Scrub to compare their proper-time progress.'],
  whyLight:['选择发射区域和方向。光沿 45° 线向上走；亮点按仿射参数推进，间距会随引力变化。青色光线朝 +X，蓝色光线朝 −X。','Choose a launch region and direction. Light travels upward at 45°. The marker advances in affine parameter, so its coordinate speed can vary. Teal rays head toward +X and blue rays toward −X.'],
  whyParticle:['点选图中事件，或输入 T 和 X。速度相对于沿 +T 的局部正交观察者，程序据此生成单位类时四速度。','Pick a launch event or enter T and X. Speed is measured by a local orthonormal observer along +T and determines the unit timelike four-velocity.'],
  whyCausal:['先选 A 或 B，再点图中事件。两个事件固定在同一角方向，比较光能否从 A 抵达 B。','Choose A or B, then click a diagram. Both events have the same angular position. Compare whether a causal signal can travel from A to B.'],
  diagramNote:['每一点代表一个对称二球面。图上方是未来，下方是过去。两条斜线围出当地未来光锥。','Each point represents a symmetry sphere. Future is up and past is down. The two sloping rays bound a local future light cone.'],
  penNote:['无穷远被压入有限边界，ℐ⁺ 和 ℐ⁻ 为未来和过去光状无穷远，i⁰ 为空间无穷远。','Compactification brings infinity to a finite boundary. ℐ⁺ and ℐ⁻ mark future and past null infinity. i⁰ marks spatial infinity.'],
  krNote:['横轴 X 和纵轴 T 采用相同刻度。双曲线是 r = 0 奇点，斜虚线是 r = 2M 视界。','X and T use equal scales. The hyperbolae are the r = 0 singularities. Dashed diagonals are the r = 2M horizons.'],
  scope:['这是永恒史瓦西解的理论因果图。普通恒星坍缩没有这幅图中的过去白洞。两个外部区域之间的爱因斯坦–罗森桥不可穿越。','This is the causal structure of the theoretical eternal Schwarzschild solution. Ordinary stellar collapse lacks its past white hole. The Einstein–Rosen bridge between the exteriors is nontraversable.'],
  I:['I · 右侧外部','I · Right exterior'],II:['II · 黑洞内部','II · Black hole'],III:['III · 左侧外部','III · Left exterior'],IV:['IV · 白洞内部','IV · White hole'],
  infoI:['光可以逃往右侧无穷远，也可以落入未来黑洞。','Light can escape to right null infinity or enter the future black hole.'],
  infoIII:['这是第二个渐近平坦外部。未来光信号无法通过桥抵达右侧外部。','This is the second asymptotically flat exterior. A future signal cannot reach the right exterior through the bridge.'],
  infoIV:['向未来前进时，面积半径增大。信号可穿过过去视界离开白洞，外部信号无法向未来进入这里。','Areal radius increases toward the future. Signals can leave through a past horizon. A future signal from an exterior cannot enter here.'],
  infoII:['向未来前进时，所有因果轨迹的面积半径减小，最终到达未来奇点。','Along every future causal trajectory here, areal radius decreases toward the future singularity.'],
  horizon:['视界','Horizon'],future:['未来','Future'],past:['过去','Past'],bifurcation:['分岔二球面','Bifurcation sphere'],
  mass:['质量 M','Mass M'],launch:['发射条件','Launch conditions'],speed:['局部速率 |v| / c','Local speed |v| / c'],direction:['径向方向','Radial direction'],
  right:['朝 +X','Toward +X'],left:['朝 −X','Toward −X'],preset:['区域预设','Region preset'],run:['从此事件发射','Launch from this event'],
  region:['选中事件','Selected event'],timeline:['轨迹时间轴','Worldline timeline'],play:['播放','Play'],pause:['暂停','Pause'],black:['黑洞落入','Black hole capture'],white:['白洞逸出','White hole escape'],
  investigator:['科学检查器','Scientific inspector'],curve:['所选世界线','Selected worldline'],tensor:['度规与曲率','Metric & curvature'],relation:['事件 A → B','Events A → B'],
  metricHelp:['g 把坐标差换成局部物理间隔。Γ 描述自由落体的坐标加速度。Ric 和 R 检查真空场方程，K 测量潮汐曲率强度。','The metric g measures local spacetime intervals. Γ determines free-fall coordinate acceleration. Ric and R test the vacuum equations. K measures tidal curvature strength.'],
  intervalHelp:['因果次序由 ΔU 和 ΔV 的符号决定。s² 是连接两事件的一条数值径向测地线的有符号长度平方；负值为类时，零为类光，正值为类空。','The signs of ΔU and ΔV determine causal order. s² is the signed squared length of a computed connecting radial geodesic. Negative is timelike, zero is null, and positive is spacelike.'],
  unordered:['无时间先后','Unordered'],same:['同一事件','Same event'],coincident:['重合','Coincident'],null:['类光','Null'],timelike:['类时','Timelike'],spacelike:['类空','Spacelike'],
  yes:['可以','Yes'],no:['不可','No'],connect:['未来因果可达','Future causal connection'],pending:['计算中…','Computing…'],failed:['计算未收敛','Unresolved'],
  'radial-cutoff':['接近奇点，停在 r = 0.4M 截止面','Near singularity at the r = 0.4M cutoff'],completed:['完成设定的积分区间','Integration interval completed'],
  outside:['请在时空边界内选择一个有限事件。','Choose a finite event inside the spacetime boundary.'],
  condition:['视界状态','Horizon status'],away:['离开视界','Off horizon'],units:['自然单位 G = c = 1','Natural units G = c = 1'],
  eventHelp:['T 是全局时间方向，X 是径向图坐标。U 和 V 是零坐标，r 由对称球面的面积定义。','T gives the global time direction and X is the radial chart coordinate. U and V are null coordinates. Sphere area defines the areal radius r.'],
  trailHelp:['q 是四位置，u 或 k 是切向量。τ 是粒子随身时钟的读数，λ 是光线的仿射参数，光线固有时为零。','q is four-position and u or k is the tangent. τ is the particle clock reading. λ is a light ray’s affine parameter and its proper time is zero.'],
  status:['终止条件','Termination'],last:['最后有效样本','Last accepted sample'],warn:['数值警告数','Numerical warnings'],pick:['点击选择 · 拖动平移 · 滚轮缩放','Click to select · Drag to pan · Scroll to zoom'],
  active:['当前轨迹','Active track'],reset:['复位','Reset'],guide:['如何读图','Reading the diagrams'],futureH:['未来视界','Future horizon'],pastH:['过去视界','Past horizon'],singularity:['曲率奇点','Curvature singularity'],controls:['实验设置','Experiment controls']
};
const fmt=x=>Number.isFinite(x)?Number(x.toPrecision(6)).toString():'—';
const vec=a=>'('+a.map(fmt).join(', ')+')';
export const createSession=()=>({m:1,mode:'compare',view:'penrose',point:regionEvent('IV').slice(0,2),a:[-.65,.3],b:[0,.8],
  speed:.55,direction:1,selected:'white',fraction:0,target:'a',overlay:true,camera:{}});
export function mount(root,{session:s,language,current}) {
  const abort=new AbortController(), {signal}=abort, en=()=>language.get()==='en';
  const tr=k=>words[k]?.[en()?1:0]??k, word=k=>'<span data-w="'+k+'"></span>';
  const options=keys=>keys.map(k=>'<option value="'+k+'" data-w="'+k+'"></option>').join('');
  const button=k=>'<button type="button" data-action="'+k+'">'+word(k)+'</button>';
  const select=(name,title,keys)=>'<label>'+word(title)+'<select name="'+name+'">'+options(keys)+'</select></label>';
  const panel=(type,title)=>'<section data-pane="'+type+'"><h2>'+title+'</h2><svg data-plot="'+type+'" role="img" aria-label="'+title+'"></svg></section>';
  root.innerHTML=`<main class="wh"><header><a href="#/geometry/sphere">MANIFOLD</a><nav><a href="#/spacetime/wormhole">虫洞 · Wormhole</a> <a href="#/spacetime/schwarzschild">Schwarzschild</a><a href="#/spacetime/kerr">Kerr</a><button data-action="lang"></button></nav></header>
  <div class="wh-layout"><section class="wh-stage"><div class="wh-heading"><div><p>${word('sub')}</p><h1>${word('title')}</h1></div><div class="wh-tabs">${['penrose','kruskal','both','cinematic'].map(button).join('')}</div></div>
  <div class="wh-atlas">${panel('penrose','Penrose')}${panel('kruskal','Kruskal · T–X')}
  <section data-pane="cinematic" hidden><h2>${word('theory')}</h2><svg class="wh-cinema-overlay" role="img" aria-label="Radial event projection"></svg><output data-cinema-caption></output><output data-cinema-error></output></section></div>
  <div class="wh-cinema-tools" hidden>${select('companion','mathAlongside',['solo','penrose','kruskal'])}<label><input type="checkbox" name="overlay">${word('overlay')}</label></div>
  <div class="wh-legend"><span>${word('futureH')}</span><span>${word('pastH')}</span><span>${word('singularity')}</span></div>
  <div class="wh-tools"><span>${word('pick')}</span><div><button data-action="minus" aria-label="Zoom out">−</button><button data-action="plus" aria-label="Zoom in">+</button>${button('reset')}</div></div>
  <div class="wh-time"><div><span>${word('timeline')}</span><output data-time></output></div><input name="fraction" type="range" min="0" max="1" step=".001" aria-label="Timeline">${button('play')}</div></section>
  <aside><a class="black-hole-link" href="#/spacetime/cosmology">宇宙学 · Cosmology</a> <a class="black-hole-link" href="#/spacetime/gravitational-waves">引力波 · Gravitational waves</a><h2>${word('controls')}</h2>${select('mode','experiment',['compare','light','particle','causal'])}<p data-description></p>
  <label>${word('mass')}<input name="m" type="number" min=".25" max="10" step=".25"></label>
  <section data-launch><h3>${word('launch')}</h3>${select('preset','preset',['I','II','III','IV'])}
  <div class="wh-pair"><label>T<input name="T" type="number" step="any"></label><label>X<input name="X" type="number" step="any"></label></div>
  <label data-speed>${word('speed')}<input name="speed" type="number" min="0" max=".99" step=".01"></label>${select('direction','direction',['right','left'])}${button('run')}</section>
  <section data-pair><h3>${word('relation')}</h3><div class="wh-targets"><button data-action="a">A</button><button data-action="b">B</button></div><pre data-relation></pre><p>${word('intervalHelp')}</p></section>
  <div role="status" data-message></div><h2>${word('investigator')}</h2><section><h3>${word('region')}</h3><strong data-region></strong><p data-region-help></p><pre data-event></pre><p>${word('units')} · ${word('eventHelp')}</p></section>
  <section data-world><h3>${word('curve')}</h3>${select('track','active',[])}<pre data-sample></pre><p>${word('trailHelp')}</p></section>
  <details data-curvature><summary>${word('tensor')}</summary><p>${word('metricHelp')}</p><pre data-tensor></pre></details>
  <details open><summary>${word('guide')}</summary><p>${word('diagramNote')}</p><p>${word('penNote')}</p><p>${word('krNote')}</p><p>${word('scope')}</p><p>${word('visualHelp')}</p></details></aside></div></main>`;
  const $=sel=>root.querySelector(sel), all=sel=>[...root.querySelectorAll(sel)], input=k=>$('[name="'+k+'"]');
  const out=(k,v)=>{$('[data-'+k+']').textContent=v;};
  let tracks=[], playing=0,start=0,follow=true, error='',jobs={},serial=0,interval,inspection,curvatureKey='',timer=0,lastRegion=null;
  const workers=new Map();
  const cinemaPane=$('[data-pane=cinematic]');
  let cinema=null,sky=null,loadingCinema=false,closed=false;
  const showingCinema=()=>viewPanes[s.view].includes('cinematic');
  function syncCinemaView(){
    if(!showingCinema()){
      cinema?.dispose();cinema=null;out('cinema-error','');
      return;
    }
    if(cinema||loadingCinema)return;
    loadingCinema=true;
    import('./cinematic.js').then(module=>{
      if(closed||!current()||!showingCinema())return;
      sky??=module.createSky();
      cinema=module.cinematic(cinemaPane,{sky,select:pick,settings:s.camera,translate:tr,
        selectTarget:key=>{s.target=key;sync();},error:msg=>out('cinema-error',tr('sceneUnavailable')+' · '+msg)});
      refresh();
    }).catch(e=>{if(!closed&&showingCinema())out('cinema-error',e.message);}).finally(()=>{loadingCinema=false;});
  }
  function request(task,data,accept) {
    workers.get(task)?.terminate();
    const w=new Worker(new URL('./solver.worker.js',import.meta.url),{type:'module'});
    workers.set(task,w);jobs[task]=++serial;
    const done=(result,msg)=>{
      if(!current() || workers.get(task)!==w)return;
      w.terminate();workers.delete(task);
      if(msg){error=msg;out('message',msg);}else accept(result);
    };
    w.onmessage=({data:reply})=>{if(reply.id===jobs[task])done(reply.result,reply.error);};
    w.onerror=e=>done(null,e.message);
    w.postMessage({task,id:serial,m:s.m,...data});
  }
  function selectedTrack(){return tracks.find(t=>t.key===s.selected)??tracks[0];}
  function sampleIndex(track){
    if(!track)return;
    return nearestSampleIndex(track.samples,s.fraction);
  }
  const sample=track=>track?.samples[sampleIndex(track)];
  function point(){return s.mode==='causal'?s[s.target]:follow&&selectedTrack()?sample(selectedTrack()).q.slice(0,2):s.point;}
  function markers(){
    if(s.mode==='causal')return [{p:s.a,name:'A',color:'#f5d27d'},{p:s.b,name:'B',color:'#89dce0'}];
    const list=tracks.map(t=>({p:sample(t).q,color:inks[t.ink??t.key]}));
    if(!follow || !list.length)list.push({p:s.point,color:'#fff',name:'×'});
    return list;
  }
  const diagrams=all('[data-plot]').map(el=>diagram(el,el.dataset.plot,{signal,select:pick,invalid:()=>out('message',tr('outside'))}));
  function paint(){
    const region=geometry(...point(),s.m).region;
    lastRegion=region;diagrams.forEach(d=>d.set({tracks,selected:s.selected,region,english:en(),markers:markers()}));
  }
  function stop(){cancelAnimationFrame(playing);playing=0;outPlay();}
  function outPlay(){$('[data-action=play]').textContent=tr(playing?'pause':'play');}
  function pick({point:p,key,index}){
    stop();error='';out('message','');
    if(s.mode==='causal'){s[s.target]=p;measurePair();}
    else if(key){s.selected=key;const line=selectedTrack();s.fraction=line.samples[index].lambda/(line.samples.at(-1).lambda||1);follow=true;}
    else {s.point=p;follow=false;inputs();}
    refresh();paint();
  }
  function inputs(){
    input('T').value=s.point[0];input('X').value=s.point[1];
    input('preset').value=geometry(...s.point,s.m).region;
  }
  function sync(){
    all('[data-w]').forEach(e=>e.textContent=tr(e.dataset.w));document.title=tr('title')+' · MANIFOLD';
    out('description',tr({compare:'whyCompare',light:'whyLight',particle:'whyParticle',causal:'whyCausal'}[s.mode]));
    $('[data-action=lang]').textContent=en()?'中文':'English';
    input('mode').value=s.mode;input('m').value=s.m;input('speed').value=s.speed;
    inputs();input('direction').value=s.direction===1?'right':'left';
    $('[data-world]').hidden=$('.wh-time').hidden=s.mode==='causal';
    $('[data-pair]').hidden=s.mode!=='causal';$('[data-launch]').hidden=!['light','particle'].includes(s.mode);
    $('[data-speed]').hidden=s.mode!=='particle';
    $('.wh-atlas').dataset.view=s.view;
    const panes=viewPanes[s.view];
    for(const pane of all('[data-pane]'))pane.hidden=!panes.includes(pane.dataset.pane);
    const visible=showingCinema();
    $('.wh-atlas').classList.toggle('wh-split',panes.length===2);
    $('.wh-cinema-tools').hidden=!visible;
    input('companion').value=visible&&panes.length===2?panes[0]:'solo';
    input('overlay').checked=s.overlay;
    $('.wh-legend').hidden=visible&&panes.length===1;
    $('.wh-tools>span').textContent=tr(visible?'orbitHint':'pick');
    $('[data-action=cinematic]').setAttribute('aria-pressed',String(visible));
    syncCinemaView();
    for(const k of ['penrose','kruskal','both','a','b'])$('[data-action='+k+']').setAttribute('aria-pressed',String(s.view===k || s.target===k));
    input('track').replaceChildren(...tracks.map(t=>new Option(tr(t.key),t.key)));
    refresh();paint();
  }
  function showRelation(){
    if(!interval){out('relation',tr('pending'));return;}
    const v=interval;
    out('relation',['A '+vec(s.a),'B '+vec(s.b),'Δ(T, X) = '+vec([v.dt,v.dx]),'Δ(U, V) = '+vec([v.dU,v.dV]),
      's² = '+(v.interval===null?tr('failed')+' · '+v.intervalError:fmt(v.interval)),
      tr(v.kind)+' · '+tr(v.order),tr('connect')+'  '+tr(v.connects?'yes':'no')].join('\n'));
  }
  function measurePair(){
    interval=null;showRelation();request('interval',{a:s.a,b:s.b},v=>{interval=v;showRelation();});
  }
  function tensors(){
    if(!inspection){out('tensor',tr('pending'));return;}
    if(!inspection.ok){out('tensor',inspection.error.message);return;}
    const v=inspection.value;
    const matrix=rows=>rows.map(row=>row.map(fmt).join('   ')).join('\n');
    out('tensor',['g',matrix(v.g),'g⁻¹',matrix(v.inverse),'det g = '+fmt(v.determinant),
      ...v.gamma.map((rows,i)=>'Γ^'+['T','X','θ','φ'][i]+'\n'+matrix(rows)),
      'Ric',matrix(v.ricci),'R = '+fmt(v.scalar),'G',matrix(v.einstein),'K = '+fmt(v.K),
      ...inspection.warnings].join('\n'));
  }
  function requestCurvature(p){
    if(!$('[data-curvature]').open)return;
    const key=[s.m,...p].join('/');
    if(curvatureKey===key)return;
    curvatureKey=key;inspection=null;tensors();
    clearTimeout(timer);
    timer=setTimeout(()=>request('curvature',{point:p},v=>{if(curvatureKey===key){inspection=v;tensors();}}),0);
  }
  let previousCurvatureFraction=-1;
  function refresh(){
    const p=point(),g=geometry(...p,s.m);
    out('region',tr(g.region));out('region-help',g.horizon?tr(g.horizon):tr('info'+g.region));
    out('event',['M = '+fmt(s.m)+'    rₛ = '+fmt(2*s.m),'(T, X) = '+vec(p),'(U, V) = '+vec([g.U,g.V]),'r = '+fmt(g.r),
      tr('condition')+'  '+tr(g.horizon??'away')].join('\n'));
    const line=selectedTrack(),v=sample(line);
    input('fraction').value=s.fraction;input('fraction').disabled=!line;$('[data-action=play]').disabled=!line;outPlay();
    if(v){
      input('track').value=line.key;
      const param=line.kind==='null'?'λ':'τ',last=line.samples.at(-1);
      out('time',param+'  '+fmt(v.lambda)+' / '+fmt(last.lambda));
      out('sample',[tr(line.kind)+' · '+tr(v.u[0]>0?'future':'past'),'q = '+vec(v.q),(line.kind==='null'?'k':'u')+' = '+vec(v.u),
        'g(v,v) = '+fmt(v.normSquared),'τ = '+fmt(line.kind==='null'?0:v.lambda),
        tr('status')+'  '+tr(line.reason),tr('last')+'  '+vec(last.q),tr('warn')+'  '+line.warnings,'max |Δg(v,v)| = '+fmt(line.drift),line.error].filter(Boolean).join('\n'));
    }else{out('sample',error||tr('pending'));out('time','—');}
    if(cinema){
      const rows=tracks.map(t=>{const index=sampleIndex(t);return {...t,index,current:t.samples[index]};});
      const focus=line&&follow?v.q:p;
      const events=s.mode==='causal'?['a','b'].map((key,i)=>({key,point:s[key],hot:key===s.target,
        label:key.toUpperCase(),color:i?'#89dce0':'#f5d27d'})):!line||!follow?[{key:'event',point:p,hot:true,label:tr('freeEvent'),color:'#fff'}]:[];
      const name=s.mode==='causal'?s.target.toUpperCase():line&&follow?tr(line.key):tr('freeEvent');
      const label=[name,tr(g.region),'r/M = '+fmt(g.r/s.m)];
      if(line&&follow)label.push(tr(line.kind),(line.kind==='null'?'λ':'τ')+' = '+fmt(v.lambda));
      cinema.update({source:tracks,tracks:rows,m:s.m,events,focus,mode:s.mode,selected:s.selected,overlay:s.overlay,captionText:label.join(' · ')});
    }
    if(s.mode==='causal')showRelation();
    if(!playing || Math.floor(s.fraction*20)!==Math.floor(previousCurvatureFraction*20)){requestCurvature(p);previousCurvatureFraction=s.fraction;}
  }
  function run(){
    stop();tracks=[];s.fraction=0;follow=true;error='';out('message','');
    workers.get('tracks')?.terminate();workers.delete('tracks');
    if(s.mode==='causal'){measurePair();sync();return;}
    sync();out('message',tr('pending'));
    request('tracks',{mode:s.mode,point:s.point,speed:s.speed,direction:s.direction},list=>{
      tracks=list;if(!list.some(t=>t.key===s.selected))s.selected=list[0].key;
      out('message',list.map(t=>t.error).filter(Boolean).join(' · '));sync();
    });
  }
  function tick(now){
    s.fraction=Math.min(1,(now-start)/6500);refresh();
    if(geometry(...point(),s.m).region!==lastRegion)paint();else diagrams.forEach(d=>d.mark(markers()));
    if(s.fraction>=1){stop();refresh();paint();}else playing=requestAnimationFrame(tick);
  }
  root.addEventListener('click',e=>{
    const key=e.target.closest('[data-action]')?.dataset.action;
    if(!key)return;
    if(key==='lang'){language.set(en()?'zh':'en');sync();if(inspection)tensors();}
    else if(['both','penrose','kruskal','cinematic'].includes(key)){s.view=key;sync();}
    else if(['plus','minus','reset'].includes(key)){
      const factor=key==='plus'?1.25:.8;
      if(s.view!=='cinematic')diagrams.forEach(d=>key==='reset'?d.reset():d.zoomBy(factor));
      if(cinema)key==='reset'?cinema.reset():cinema.zoom(factor);
    }
    else if(key==='a'||key==='b'){s.target=key;sync();}
    else if(key==='play'&&tracks.length){if(playing){stop();refresh();}else{follow=true;if(s.fraction>=1)s.fraction=0;start=performance.now()-6500*s.fraction;playing=requestAnimationFrame(tick);outPlay();}}
    else if(key==='run'){
      const p=[input('T').valueAsNumber,input('X').valueAsNumber],speed=input('speed').valueAsNumber;
      try{const g=geometry(...p,s.m);if(g.r<=.4*s.m || !Number.isFinite(speed)||speed<0||speed>=1)throw Error();
        s.point=p;s.speed=speed;s.direction=input('direction').value==='right'?1:-1;run();}
      catch{out('message',en()?'Launch requires r > 0.4M and 0 ≤ |v| < 1.':'发射条件要求 r > 0.4M 且 0 ≤ |v| < 1。');}
    }
  },{signal});
  root.addEventListener('change',e=>{
    const el=e.target;
    if(el.name==='companion'){s.view={solo:'cinematic',penrose:'cinemaPenrose',kruskal:'cinemaKruskal'}[el.value];sync();}
    else if(el.name==='overlay'){s.overlay=el.checked;refresh();}
    else if(el.name==='mode'){s.mode=el.value;run();}
    else if(el.name==='m'){
      if(!el.validity.valid || !Number.isFinite(el.valueAsNumber)){el.reportValidity();el.value=s.m;return;}
      s.m=el.valueAsNumber;run();
    }else if(el.name==='track'){stop();s.selected=el.value;follow=true;refresh();paint();}
    else if(el.name==='preset'){pick({point:regionEvent(el.value).slice(0,2)});}
  },{signal});
  input('fraction').addEventListener('input',()=>{stop();s.fraction=+input('fraction').value;follow=true;refresh();paint();},{signal});
  $('[data-curvature]').addEventListener('toggle',()=>{if($('[data-curvature]').open){curvatureKey='';requestCurvature(point());}},{signal});
  run();
  return {scienceState:()=>({point:point(),sample:follow&&s.mode!=='causal'?sample(selectedTrack()):null}),dispose(){closed=true;cinema?.dispose();sky?.dispose();stop();clearTimeout(timer);abort.abort();workers.forEach(w=>w.terminate());workers.clear();diagrams.forEach(d=>d.dispose());}};
}
