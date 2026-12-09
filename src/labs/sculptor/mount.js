import {preset,presets,surfaceRuntime,jet} from './model.js';
import {workspace,library} from './state.js';
import {surfaceScene} from './scene.js';
import {geodesic,neighboring,separation,transport} from './experiments.js';
import {cameraInput} from './hand.js';
import './style.css';

export const createSession=()=>({work:workspace(),q:[0,0]});
const presetsZh=['平面','高斯山丘','高斯凹井','鞍面','柱形山脊','多峰曲面'];
const modes=['shape','K','H','tangent','geodesic','transport','deviation','spacetime'];
const modesZh=['形状','高斯曲率','平均曲率','切平面','测地线','平行输运','双线比较 · 测地线偏离','静态时空'];
const modesEn=['Shape','Gaussian curvature','Mean curvature','Tangent plane','Geodesics','Transport','Compare rays · deviation','Static spacetime'];
const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(5)).toString():'—';
const vec=a=>'('+a.map(fmt).join(', ')+')',matrix=a=>a.map(vec).join('  ');
export function mount(root,{session,language,devices}){
  const work=session.work,dict=[],text=(zh,en)=>{dict.push([zh,en]);return '<span data-lex="'+(dict.length-1)+'"></span>';};
  const lang=(zh,en)=>language.get()==='en'?en:zh;
  const button=(id,zh,en)=>'<button type="button" data-b="'+id+'">'+text(zh,en)+'</button>';
  const option=(id,zh,en)=>{dict.push([zh,en]);return '<option value="'+id+'" data-lex="'+(dict.length-1)+'"></option>';};
  const options=(ids,zh,en)=>ids.map((id,i)=>option(id,zh[i],en[i])).join('');
  const select=(id,zh,en,opts)=>'<label>'+text(zh,en)+'<select name="'+id+'">'+opts+'</select></label>';
  const range=(id,zh,en,min,max,step,val)=>'<label>'+text(zh,en)+' <output data-out="'+id+'"></output><input type="range" name="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"></label>';
  const action=(id,zh,en)=>button(id,zh,en);
  root.innerHTML=`<main class="sculpt"><header><a href="#/geometry">MANIFOLD</a><nav><a href="#/spacetime/gravitational-waves">${text('引力波','Gravitational waves')}</a>${button('lang','English','中文')}</nav></header>
  <div class="sc-layout"><section class="sc-stage"><div class="sc-heading"><h1>${text('几何雕塑台','Geometry Sculptor')}</h1><span class="sc-coord" data-coord></span></div>
  <div class="sc-view"><canvas aria-label="Interactive graph surface"></canvas><div class="sc-toolbar">${button('sculpt','雕刻','Sculpt')}${button('orbit','环绕','Orbit')}${button('probe','选点 P','Pick P')}</div><i data-pointer hidden></i>
  <div class="sc-key" data-key></div></div><div class="sc-bottom"><span data-tip></span><strong data-stroke></strong></div></section>
  <aside><section class="sc-tools"><h2>${text('塑形工具','Sculpting tools')}</h2><div class="sc-actions">${button('camera','启用手势','Start hands')}${button('off','关闭摄像头','Stop camera')}</div><small data-camera></small>
  <p>${text('单手张掌移动可环绕。双掌朝向镜头，五指张开并稍停；拉开双手放大，靠拢缩小。指向网格，捏住拇指和食指，向镜头靠近可拉高，远离可压低。松开保留形状。','Move one open palm to orbit. Face both open palms toward the camera, hold briefly, then spread them to zoom in or bring them together to zoom out. Point at the grid, pinch and hold, then move toward the camera to lift or away to lower. Release to keep the shape.')}</p>
  ${select('depth','手势深度输入','Hand depth input',options(['depth','screen'],['相对掌宽','上下移动替代深度'],['Relative palm size','Vertical drag fallback']))}
  <div class="sc-row">${select('brush','笔触','Brush',options(['raise','lower','smooth'],['提拉','下压','局部平滑'],['Raise','Lower','Smooth']))}${select('preset','起始曲面','Starting surface',option('','选择预设…','Load preset…')+options(presets,presetsZh,['Flat plane','Gaussian hill','Gaussian well','Saddle','Ridge','Multi-bump']))}</div>
  <label>${text('编辑对象','Brush target')}<select name="target"></select></label>
  ${range('radius','画笔半径','Brush radius',.25,1.6,.05,.7)}${range('intensity','笔触强度','Intensity',.1,2,.05,1)}
  <div class="sc-actions">${button('undo','撤销','Undo')}${button('redo','重做','Redo')}${button('reset','还原平面','Reset plane')}</div></section>
  <section><h2>${text('几何实验','Geometry experiments')}</h2>${select('mode','观察内容','Investigate',options(modes,modesZh,modesEn))}
  <div data-experiment hidden>${range('angle','起始切向角 (°)','Initial tangent angle (°)',-180,180,1,20)}
  <div data-pair>${range('delta','第二方向角差 (°)','Second direction offset (°)',-35,35,.25,4)}${range('offset','初始横向间距','Initial transverse separation',0,.45,.005,.12)}</div>
  <div data-transport>${select('path','输运路径','Transport path',options(['circle','ellipse','arc'],['闭合圆','闭合椭圆','开弧'],['Closed circle','Closed ellipse','Open arc']))}${range('loop','路径半径','Path radius',.15,1.2,.05,.65)}</div>
  <div data-causal>${select('causal','世界线类型','Worldline',options(['timelike','null'],['类时','零 / 光线'],['Timelike','Null ray']))}</div>
  <div class="sc-actions">${button('run','运行','Launch')}${button('play','播放 / 暂停','Play / pause')}${button('clear','清除轨迹','Clear paths')}</div>${range('timeline','实验进度','Trajectory',0,1,.001,0)}<pre data-result></pre></div>
  <p data-guide></p></section><section><details open><summary>${text('P 点的几何','Geometry at P')}</summary><pre data-reading></pre></details>
  <details><summary>${text('联络与曲率张量','Connection & curvature tensors')}</summary><pre data-tensors></pre></details></section>
  <section><h2>${text('我的曲面','My surfaces')}</h2><label>${text('名称','Name')}<input name="name" maxlength="80"></label><select aria-label="Saved surfaces" name="library"></select>
  <div class="sc-actions">${[['save','另存','Save new'],['load','载入','Load'],['rename','改名','Rename'],['duplicate','复制','Duplicate'],['delete','删除','Delete'],['export','导出 JSON','Export JSON'],['import','导入 JSON','Import JSON']].map(x=>action(...x)).join('')}</div><input name="file" type="file" accept=".json,application/json" hidden></section></aside></div>
  <div class="sc-message" role="status" hidden></div><video muted hidden playsinline></video></main>`;
  const $=s=>root.querySelector(s),f=k=>$('[name="'+k+'"]'),b=k=>$('[data-b="'+k+'"]'),set=(sel,value)=>{const e=$(sel);if(e.textContent!==value)e.textContent=value;};
  const abort=new AbortController(),opts={signal:abort.signal},canvas=$('canvas');
  let tool='sculpt',mode='shape',exp=null,playing=false,clock=0,frame=0,dead=false,dirty=true,selected=true,lastInfo=-Infinity;
  let anchorHeight=0,lastAmount=null,timeDirty=true,pointer=null,rt,info,hands,cameraState='off',shapeRef=null,tipTimer=0,runToken=0;
  const activePointers=new Set(),touches=new Map();let pinchSpan=0;
  const span=()=>{const [a,b]=touches.values();return Math.hypot(a[0]-b[0],a[1]-b[1]);};
  const scene=surfaceScene(canvas,request),lib=library();
  function message(msg){const e=$('.sc-message');e.hidden=!msg;e.textContent=msg;clearTimeout(tipTimer);if(msg)tipTimer=setTimeout(()=>e.hidden=true,4500);}
  function rangeText(k){set('[data-out="'+k+'"]',fmt(+f(k).value));}
  function targets(){
    const el=f('target'),old=el.value;
    el.replaceChildren(new Option(lang('新增笔触','New stroke'),'-1'),...work.shape.points.map((p,i)=>new Option('P'+(i+1)+'  '+vec([p.u,p.v]),String(i))));
    el.value=old!==''&&+old<work.shape.points.length?old:'-1';
  }
  function labels(){
    targets();
    const index=language.get()==='en'?1:0;for(const e of root.querySelectorAll('[data-lex]'))e.textContent=dict[e.dataset.lex][index];
    document.title=lang('几何雕塑台','Geometry Sculptor')+' · MANIFOLD';
    set('[data-camera]',cameraState==='off'?lang('摄像头已关闭','Camera off'):cameraState);
    for(const k of ['sculpt','probe','orbit'])b(k).setAttribute('aria-pressed',String(tool===k));
    b('undo').disabled=!work.canUndo;b('redo').disabled=!work.canRedo;
    const brush=work.shape.brush;f('brush').value=brush.mode;
    for(const k of ['radius','intensity'])f(k).value=brush[k];
    for(const el of root.querySelectorAll('input[type=range]'))rangeText(el.name);
    set('[data-tip]',tool==='orbit'?lang('拖动环绕 · 滚轮或双指缩放','Drag to orbit · wheel or two fingers to zoom'):tool==='probe'?lang('点选曲面，设置观察点和实验起点 P','Tap the surface to set the probe and launch point P'):lang('按住网格并上下拖动塑形 · 滚轮缩放','Hold the grid and drag vertically to sculpt · wheel to zoom'));
    set('[data-key]',mode==='K'||mode==='H'?lang('紫蓝 负值  ·  石青 零  ·  琥珀 正值','Violet negative  ·  slate zero  ·  amber positive'):mode==='geodesic'?lang('青：测地线 · 金虚线：端点弦','Teal: geodesic · gold dashes: ambient chord'):mode==='deviation'?lang('青：第一条测地线 · 珊瑚：第二条 · 金虚线：端点弦','Teal: first ray · coral: second · gold dashes: ambient chord'):mode==='transport'?lang('白金：路径 · 青：初始向量 · 金：输运向量','Ivory: path · teal: initial vector · gold: transported vector'):lang('网格间距 ¼  ·  高度 ×1','Grid spacing ¼  ·  height ×1'));
    const guides={shape:['网格是 X=(u,v,f) 的实际形状。金色圆圈标记本次笔触范围。','The mesh is the graph X=(u,v,f). The gold ring marks the brush radius.'],
      K:['K 是两主曲率的乘积。柱形山脊只沿一个方向弯，虽有弯曲，K 仍为零。','K multiplies the two principal curvatures. A ridge bends in only one direction, so its Gaussian curvature is zero.'],
      H:['H 是两主曲率的平均值，符号取决于法线方向。这里始终使用向上的法线。','H averages the principal curvatures. Its sign uses the upward normal.'],
      tangent:['两条切向基沿 u、v 增大的方向。法线垂直切平面。','The basis vectors follow increasing u and v. The normal is perpendicular to their tangent plane.'],
      geodesic:['青色为曲面测地线，金色虚线为空间端点弦。弦可以离开曲面。方程：q̈ᵏ=−Γᵏᵢⱼ q̇ⁱq̇ʲ。','Teal follows the surface geodesic. The dashed gold chord joins its endpoints through space. q̈ᵏ=−Γᵏᵢⱼ q̇ⁱq̇ʲ.'],
      transport:['青色箭头为起始向量，金色箭头为沿路径平行输运的向量。闭合后比较方向，得到和乐角。','Teal marks the initial vector, gold the parallel-transported vector. On a closed loop their signed angle measures holonomy.'],
      deviation:['两条等速测地线独立积分。白线连接同一弧长的采样点。局部小间距近似 |ξ|²=gᵢⱼΔqⁱΔqʲ；横向偏离满足 J″=−KJ。','Two unit-speed geodesics evolve independently. White joins samples at equal arc length. For nearby points |ξ|²≈gᵢⱼΔqⁱΔqʲ; transverse Jacobi separation obeys J″=−KJ.'],
      spacetime:['静态 2+1 乘积 ds²=−dt²+gᵢⱼdqⁱdqʲ。画面显示世界线的空间投影，读数给出时间和因果类型。','Static 2+1 product ds²=−dt²+gᵢⱼdqⁱdqʲ. The curve is the spatial projection of a worldline. The inspector gives time and causal class.']};
    set('[data-guide]',lang(...guides[mode]));
    $('[data-experiment]').hidden=!['geodesic','transport','deviation','spacetime'].includes(mode);
    $('[data-pair]').hidden=mode!=='deviation';$('[data-transport]').hidden=mode!=='transport';$('[data-causal]').hidden=mode!=='spacetime';
    b('play').disabled=!exp;f('timeline').disabled=!exp;status();
  }
  function status(){set('[data-stroke]',(work.active?lang('塑形中','Sculpting'):lang('控制点','Controls'))+'  '+work.shape.points.length+'/48'+(work.active?'   Δh '+fmt(jet(work.shape,...session.q)[0]-anchorHeight):''));}
  function saved(id){const items=lib.list();f('library').replaceChildren(...items.map(x=>new Option(x.name,x.id)));
    if(id)f('library').value=id;for(const k of ['load','rename','duplicate','delete'])b(k).disabled=!items.length;}
  function clear(){runToken++;playing=false;if(exp)scene.paths(null);exp=null;f('timeline').value=0;rangeText('timeline');set('[data-result]','');b('play').disabled=f('timeline').disabled=true;}
  function changed(){clear();dirty=selected=true;request();status();}
  function setProbe(q){session.q=q;selected=true;request();}
  function displayInfo(){
    const q=session.q,start=performance.now();info=rt.inspect(q);const elapsed=performance.now()-start;
    canvas.dataset.curvatureMs=elapsed.toFixed(3);canvas.dataset.k=info.K;canvas.dataset.height=info.position[2];
    set('[data-coord]','P  '+vec(q));set('[data-reading]',[
      'X = '+vec(info.position),'Xᵤ = '+vec(info.basis[0]),'Xᵥ = '+vec(info.basis[1]),'n = '+vec(info.normal),
      'g = '+matrix(info.g),'g⁻¹ = '+matrix(info.inverse),'det g = '+fmt(info.det),
      'K = '+fmt(info.K)+'     H = '+fmt(info.H),'κ₁, κ₂ = '+vec(info.principal)].join('\n'));
    set('[data-tensors]',['Γᵘ = '+matrix(info.gamma[0]),'Γᵛ = '+matrix(info.gamma[1]),'II = '+matrix(info.second),
      'Rᵤᵥᵤᵥ = '+fmt(info.lowered[0][1][0][1]),'Ric = '+matrix(info.ricci),'Scal = '+fmt(info.scalar),
      'K (Riemann) = '+fmt(info.gaussianCurvature),'|ΔK| = '+fmt(Math.abs(info.K-info.gaussianCurvature)),...info.warnings].join('\n'));
  }
  function result(){
    const i=Math.round(+f('timeline').value*(exp.count-1)),r=exp.runs[0],s=r.samples[i];scene.progress(exp,i);
    const rows=[lang('积分状态 ','Integration ')+exp.runs.map(v=>v.status).join(' / '),'q = '+vec(s.coordinates)];
    if(exp.kind==='transport'){rows.push('V₀ = '+vec(r.samples[0].vector),'V = '+vec(s.vector),'|V|g = '+fmt(Math.sqrt(s.normSquared)),
      'Δα ('+lang('整圈','full loop')+') = '+(r.angleClosed===null?'—':fmt(r.angleClosed*180/Math.PI)+'°'));}
    else if(exp.kind==='spacetime')rows.push('t = '+fmt(s.t),'g(U,U) = '+fmt(s.signed),exp.causal);
    else{rows.push('λ = '+fmt(s.time),'T = '+vec(s.velocity),'max |Δg(T,T)| = '+fmt(r.diagnostics.maxAbsoluteSpeedSquaredDrift));
      if(exp.kind==='deviation'){
        const d=separation(rt,s,exp.runs[1].samples[i]),delta=d.length-exp.initial;
        rows.push('Δq = '+vec(d.delta),'|ξ| ≈ '+fmt(d.length)+'   Δ|ξ| = '+fmt(delta),Math.abs(delta)<1e-8?lang('间距稳定','Steady separation'):delta>0?lang('较起点发散','Wider than at launch'):lang('较起点汇聚','Closer than at launch'),
          'K(λ) = '+fmt(exp.curvature[i]));}}
    set('[data-result]',rows.join('\n'));rangeText('timeline');
  }
  function tick(now){frame=0;if(dead)return;
    if(dirty||shapeRef?.base!==work.shape.base||shapeRef?.points!==work.shape.points){const start=performance.now();shapeRef=work.shape;rt=surfaceRuntime(shapeRef);scene.update(shapeRef,+f('target').value);canvas.dataset.updateMs=(performance.now()-start).toFixed(3);dirty=false;selected=true;}
    if(selected){scene.selection(work.shape,session.q,work.shape.brush.radius,mode);
      if(!work.active||now-lastInfo>=90){displayInfo();lastInfo=now;selected=false;}}
    if(playing&&exp){const t=Math.min(1,+f('timeline').value+(now-clock)/5200);clock=now;f('timeline').value=t;playing=t<1;timeDirty=true;}
    if(exp&&timeDirty){result();timeDirty=false;}
    scene.draw();canvas.dataset.ready='true';if(playing||selected)request();
  }
  function request(){if(!frame&&!dead)frame=requestAnimationFrame(tick);}
  function end(){work.end();selected=true;status();b('undo').disabled=!work.canUndo;b('redo').disabled=!work.canRedo;targets();request();}
  function begin(x,y){const q=scene.pick(x,y);if(!q)return false;setProbe(q);
    if(tool==='probe'){clear();return false;}
    const index=+f('target').value,existing=work.shape.points[index];
    if(existing)setProbe([existing.u,existing.v]);
    if(!existing&&work.shape.points.length>=48){message(lang('已到 48 个控制点，可撤销或载入新曲面。','48 controls reached. Undo a stroke or load another shape.'));return false;}
    if(exp)clear();anchorHeight=jet(work.shape,...session.q)[0];lastAmount=null;work.begin(q,index);status();return true;}
  function move(amount,physicalDepth=false){if(!work.active||lastAmount!==null&&Math.abs(lastAmount-amount)<.0005)return;lastAmount=amount;work.move(amount*(!physicalDepth&&work.shape.brush.mode==='lower'?-1:1));changed();}
  const xy=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];};
  canvas.addEventListener('pointerdown',e=>{
    activePointers.add(e.pointerId);
    if(tool==='orbit'||e.button!==0){hands.clear();return;}
    e.stopImmediatePropagation();
    if(e.pointerType==='touch'){
      touches.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);
      if(touches.size>=2){pointer=null;end();pinchSpan=span();scene.zoom.handle({kind:'zoom',phase:'begin'});return;}
    }
    if(pointer!==null)return;hands.clear();const [x,y]=xy(e);
    if(begin(x,y)){pointer={id:e.pointerId,y};canvas.setPointerCapture(e.pointerId);}
  },{...opts,capture:true});
  canvas.addEventListener('pointermove',e=>{
    if(touches.has(e.pointerId)){touches.set(e.pointerId,[e.clientX,e.clientY]);if(touches.size===2&&pinchSpan>0){
      scene.zoom.handle({kind:'zoom',phase:'move',ratio:span()/pinchSpan});return;}}
    if(pointer?.id===e.pointerId)move((pointer.y-xy(e)[1])*6);},opts);
  function lift(e){activePointers.delete(e.pointerId);touches.delete(e.pointerId);if(touches.size<2){pinchSpan=0;scene.zoom.reset();}if(pointer?.id!==e.pointerId)return;pointer=null;end();}
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,lift,opts);
  hands=cameraInput($('video'),devices,{busy:()=>activePointers.size>0||document.hidden,screenDepth:()=>f('depth').value==='screen',
    begin:p=>begin(p.x,p.y),move:a=>move(a,f('depth').value==='depth'),end,orbit:scene.orbit,zoom:scene.zoom,cursor:p=>{const e=$('[data-pointer]');e.hidden=!p;e.classList.toggle('held',!!p?.pinching);
      if(p){e.style.left=100*p.x+'%';e.style.top=100*p.y+'%';}}},(code,msg)=>{cameraState=code==='off'?'off':msg;set('[data-camera]',code==='off'?lang('摄像头已关闭','Camera off'):msg);});
  function cancelInteraction(){pointer=null;touches.clear();pinchSpan=0;scene.zoom.reset();hands.clear();end();}
  async function run(){
    cancelInteraction();clear();const token=runToken,model=surfaceRuntime(work.shape),q=session.q.slice(),angle=+f('angle').value*Math.PI/180;
    let runs,curvature,causal;
    if(mode==='spacetime'){const {worldline}=await import('./spacetime.js');if(dead||token!==runToken)return;
      const r=worldline(model,q,angle,f('causal').value);runs=[r];causal=r.causal;}
    else if(mode==='transport')runs=[transport(model,q,angle,f('path').value,+f('loop').value)];
    else if(mode==='deviation'){runs=neighboring(model,q,angle,+f('offset').value,+f('delta').value*Math.PI/180);
      curvature=runs[0].samples.map(s=>model.inspect(s.coordinates).gaussianCurvature);}
    else runs=[geodesic(model,q,angle)];
    const count=Math.min(...runs.map(r=>r.samples.length));if(!count)throw Error('No accepted samples');
    exp={kind:mode,runs,count,causal,curvature,initial:runs.length>1?separation(model,runs[0].samples[0],runs[1].samples[0]).length:null};
    scene.paths(exp);f('timeline').value=1;timeDirty=true;labels();request();
  }
  root.addEventListener('click',async e=>{const k=e.target.closest('[data-b]')?.dataset.b;if(!k)return;
    try{if(['sculpt','orbit','probe'].includes(k)){cancelInteraction();tool=k;}
      else if(k==='lang')language.set(language.get()==='en'?'zh':'en');
      else if(k==='camera'){await hands.start();return;}else if(k==='off')hands.stop();
      else if(['undo','redo','reset'].includes(k)){cancelInteraction();if(k==='reset')work.replace(preset('flat'));else work[k]();changed();}
      else if(k==='run'){await run();return;}else if(k==='clear'){clear();selected=true;}
      else if(k==='play'&&exp){if(!playing&&+f('timeline').value>=1)f('timeline').value=0;playing=!playing;clock=performance.now();timeDirty=true;}
      else if(k==='import')f('file').click();
      else if(k==='export'){const url=URL.createObjectURL(new Blob([JSON.stringify(work.shape,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='manifold-surface.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
      else if(k==='save')saved(lib.save(f('name').value,work.shape));
      else if(k==='load'){cancelInteraction();work.replace(lib.load(f('library').value));changed();}
      else if(k==='rename'){const id=f('library').value;lib.rename(id,f('name').value);saved(id);}
      else if(k==='duplicate')saved(lib.duplicate(f('library').value));
      else if(k==='delete'){lib.delete(f('library').value);saved();}
      labels();selected=true;timeDirty=true;request();
    }catch(e){message(e.message);}},opts);
  root.addEventListener('input',e=>{const el=e.target;if(el.type!=='range')return;rangeText(el.name);
    if(el.name==='timeline'){playing=false;timeDirty=true;request();}
    else if(['intensity','radius'].includes(el.name)){work.setBrush({...work.shape.brush,[el.name]:+el.value});selected=true;request();}
    else clear();},opts);
  root.addEventListener('change',async e=>{const el=e.target;try{
    if(el.name==='preset'&&el.value){message('');cancelInteraction();f('target').value='-1';work.replace(preset(el.value));session.q=[0,0];el.value='';changed();}
    if(el.name==='mode'){cancelInteraction();clear();mode=el.value;tool=['shape','K','H','tangent'].includes(mode)?'sculpt':'probe';}
    if(el.name==='target'){cancelInteraction();const p=work.shape.points[+el.value];if(p){clear();setProbe([p.u,p.v]);}}
    if(el.name==='brush')work.setBrush({...work.shape.brush,mode:el.value});
    if(el.name==='path'||el.name==='causal')clear();
    if(el.name==='file'&&el.files[0]){const file=el.files[0];el.value='';if(file.size>65536)throw RangeError('64 KiB file limit');
      const raw=JSON.parse(await file.text());if(dead)return;cancelInteraction();work.replace(raw);changed();}
    labels();selected=true;request();
  }catch(err){message(err.message);}},opts);
  const resize=new ResizeObserver(request);resize.observe(canvas);
  f('name').value=lang('我的曲面','My surface');try{saved();}catch(e){message(e.message);}labels();request();
  return {scienceState(){
    const i=exp?Math.round(+f('timeline').value*(exp.count-1)):0;
    return {rt,mode,exp,i};
  },dispose(){dead=true;runToken++;clearTimeout(tipTimer);abort.abort();resize.disconnect();hands.stop();work.end();cancelAnimationFrame(frame);scene.dispose();}};
}
