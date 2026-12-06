import { sourceAtlas, centerArrival, interpolateEmission, arrivalWindow, receivePixel, apparentCenter } from './emitters.js';
import {experimentsGuide,explainQuantities,quantities} from './guide.js';
import {velocityFromEndpoint} from './projection.js';
import {starRadius} from './lightTransfer.js';
import { advanced } from '../schwarzschild/session.js';
import { experiments, orbitalDefaults, circularParticleLaunch, motionObjects, motionSample, runMotion,
  removeMotion, seekMotion, tickMotion, reading, emitMotion } from './motion.js';
import { scienceLayer } from './scienceLayer.js';

const copy = {
  editCoordinates:['切至坐标视图编辑','Edit in coordinate view'],tools:['手势菜单','Hand menu'],nextKind:['下一实验','Next setup'],cycleView:['切换视图','Switch view'],togglePaths:['轨迹显隐','Toggle paths'],toggleObject:['所选对象显隐','Toggle object'],restore:['恢复原始实验','Restore original run'],cancel:['取消编辑','Cancel edits'],confirm:['确认并重算','Confirm and solve'],
  working:['正在积分新轨迹…','Integrating the new trajectory…'],solved:['已更新轨迹','Trajectory updated'],restored:['已恢复原始初值并重新积分','Original launch restored and integrated'],drafting:['正在编辑初值 · 改动尚未提交','Editing initial conditions · draft'],
  'aim-control':['已对准菜单控件 · 捏合执行','Menu control targeted · pinch to activate'],'aim-velocity':['已对准速度手柄','Velocity handle targeted'],heldVelocity:['正在拖动初始速度','Dragging initial velocity'],heldControl:['已操作菜单 · 松开可继续','Control activated · release to continue'],
  Idle:['待命','Idle'],TrackingLost:['跟踪中断 · 重新入镜后先分开两指','Tracking lost · separate fingers after returning'],CameraPaused:['握拳 · 相机已暂停','Fist · camera paused'],CameraOrbit:['单掌旋转','Orbiting'],CameraZoom:['双掌缩放','Zooming'],Pointing:['指向','Pointing'],HoverObject:['已对准对象','Hovering over object'],ControlPressed:['操作控件','Using control'],TimelineScrub:['拖动时间轴','Scrubbing time'],EditPosition:['拖动起点','Dragging launch'],EditVelocity:['拖动速度','Dragging velocity'],ObjectSelected:['对象已选中','Object selected'],Pinch:['捏合','Pinching'],
  compactGuide:['单掌旋转 · 双掌缩放 · 握拳停镜 · 指向后捏合操作','Palm to orbit · two palms to zoom · fist to stop camera · point and pinch'],
  compare:['双视图对照','Compare views'], compareNote:['坐标图显示发射事件，光学图显示光抵达相机时的像。','The coordinate pane shows emission. The optical pane shows the image at reception.'],
  background:['所选事件没有可配对的外部光像，光学图仅显示背景。','No exterior image for this event. The optical pane shows the background.'],
  nullNote:['测试光线本身不发光。请在坐标图跟随菱形。','The test ray has no emission. Follow its diamond in the coordinate pane.'],
  draft:['选择实验只预览说明。单独运行会替换场景，叠加运行会保留已有实验。','Choosing an experiment previews its setup. Run alone replaces the scene. Overlay keeps existing runs.'],
  circularName:['圆轨道（8M）','Circular orbit (8M)'], radialName:['径向落体','Radial free fall'],
  readHelp:['点读数名称查看定义和读法。','Select a reading name for its definition and interpretation.'],
  reference:['光学接收时刻按此发光对象配对','Reception time is paired to this emitter'],
  guide:['这些输入和读数是什么意思？','What do the inputs and readings mean?'],
  locate:['标出所选光像','Locate selected image'], repeat:['循环播放','Loop'], summary:['场景中的实验','Experiments in scene'],
  order:['像阶（0 为直接像）','Image order (0 is direct)'], arrive:['定位到所选事件的抵达时刻','Receive light from selected event'],
  unavailable:['该事件无可解析的外部发射像','No resolved exterior emission image for this event'],
  observer:['接收坐标时 tₒ/M','Reception coordinate time tₒ/M'], stamp:['发射坐标时 tₑ/M','Emission time tₑ/M'],
  clock:['发射固有时 τₑ/M','Clock at emission τₑ/M'], travel:['光行时 Δt/M','Flight time Δt/M'],
  opticalNote:['静止相机 · 有限发光体 · 中心发射半径 ≥ 2.0001M，追踪至 5π。测试光线请在三维坐标视图查看。','Static camera · Finite emitters · Emitter centres ≥ 2.0001M, winding limit 5π. Inspect test rays in 3D coordinates.'],
  noImage:['当前接收时刻未选中可见发射像','No received image selected at this time'],
  view:['观察方式','View'], optical:['光学观测','Optical observer'], spatial:['三维坐标轨迹','3D coordinate trajectories'],
  visibility:['显示所选对象','Show selected object'],
  science:['科学实验','Experiments'], motion:['运动与时钟','Motion and clocks'], experiment:['实验','Experiment'],
  add:['叠加运行','Overlay run'], run:['单独运行','Run alone'], apply:['更新选中实验','Update selected run'],
  remove:['移除选中实验','Remove selected experiment'], edit:['编辑初始条件','Edit initial conditions'],
  editHint:['黄色手柄移动起点，青色圆环改变自由落体粒子的初速度。确认后重算；按 Esc 可取消。','Drag the gold launch handle or the teal velocity ring for free fall. Confirm to integrate. Escape cancels.'],
  radial:['设为径向落体','Set radial fall'], circular:['设为圆轨道（8M）','Set circular orbit (8M)'], inward:['向内','Ingoing'], outward:['向外','Outgoing'],
  play:['开始 / 继续','Play / Resume'], stop:['暂停实验','Pause experiment'], reset:['回到起点','Back to start'],
  rate:['播放速度','Playback speed'], timeline:['实验时间轴','Experiment timeline'], paths:['显示轨迹','Show paths'],
  object:['选中对象','Selected object'], inspector:['检查器','Inspector'], live:['积分区间内','Within integration interval'],
  before:['尚未到达初始事件','Before initial event'], after:['超出已验证区间','Beyond accepted interval'],
  approx:['近似插值未通过因果校验，显示上一个已接受样本。','Showing the previous accepted sample after an interpolation failed the causal check.'],
  diagram:['欧氏坐标映射 · 实心视界 2M，网格光子球 3M。空间距离为显示尺度。','Euclidean coordinate map · Opaque horizon at 2M, photon sphere grid at 3M.'],
  colors:['球形为类时对象，菱形为光线，箭头为未来方向。','Spheres mark timelike bodies, diamonds light, arrows future motion.'],
  settings:['初始条件','Initial conditions'], horizon:['视界内部','Inside horizon'], exterior:['视界外部','Outside horizon'],
  startCam:['启用摄像头','Start camera'], stopCam:['关闭摄像头','Stop camera'],
  unarmed:['先分开拇指和食指，再捏合','Separate thumb and index finger before pinching'],
  closing:['正在合拢 · 让两指尖短暂停留','Closing · hold fingertips together briefly'],
  'aim-empty':['移动食指，对准对象、播放键或时间轴','Point at an object, playback button or timeline'],
  'aim-object':['已对准对象 · 捏合选择','Object targeted · pinch to select'],
  'aim-timeline':['已对准时间轴 · 捏住横拖','Timeline targeted · pinch and drag'],
  'aim-play':['已对准播放键 · 捏合切换播放','Playback targeted · pinch to toggle'],
  'aim-launch':['已对准起点 · 捏住拖动','Launch handle targeted · pinch and drag'],
  heldEmpty:['已识别捏合 · 松开后对准目标再捏','Pinch detected · release, aim and pinch again'],
  heldObject:['捏合已选中','Pinch selected'],heldTimeline:['已捏住时间轴 · 横向移动食指','Holding timeline · move your finger sideways'],
  heldLaunch:['已捏住起点 · 移动食指拖动','Holding launch handle · move your finger to drag'],
  heldPlay:['已切换播放状态 · 松开可再次操作','Playback toggled · release to use again'],
  hand:['手势控制','Hand controls'], handHelp:['单掌移动转视角；双掌分开放大、靠拢缩小；食指指向光标位置；先分开拇指和食指，用食指移动光圈。对准对象或播放键后，两指尖轻碰并停顿一下；捏住时间轴横拖可回放。在编辑模式下可捏住黄色手柄改起点。','Move one open palm to orbit. Spread or close two open palms to zoom. Point with the index finger. Separate thumb and index finger to aim. Touch their tips briefly over an object or the playback button. Hold and drag on the timeline to scrub. In launch edit mode, pinch the yellow launch handle to move it.'],
  off:['摄像头已关闭','Camera off'], loading:['正在加载本地手部模型…','Loading the local hand model…'],
  permission:['等待摄像头授权…','Waiting for camera permission…'], tracking:['摄像头已开启','Camera on'],
  lost:['等待手部进入画面','Waiting for a hand'], active:['已识别手部 · 分开两指，伸出食指瞄准','Hand detected · separate fingers and point to aim'],
  error:['摄像头或手部追踪不可用。','Camera or hand tracking unavailable.'],
  massConflict:['同一个场景只能有一个质量 m。要使用新质量，请选择实验并重新运行整个场景。','The scene has one mass m. To change it, select an experiment and run a new scene.'],
  badInput:['输入无效或积分未产生可播放的区间。','The inputs are invalid or integration produced no playable interval.'],
  noSelection:['从画面或列表选一个对象。','Select an object from the scene or list.'],
  coord:['积分坐标','Native coordinates'], velocity:['四速度 U / 光线仿射切向量 k','Four-velocity U / affine tangent k'],
  initial:['初始 U / k','Initial U / k'], measured:['当地静止观察者测得速度 / c','Local static observer speed / c'],
  proper:['经过的固有时 τ','Elapsed proper time τ'], constants:['守恒量 (E, L)','Constants (E, L)'],
  drift:['最大漂移 (|ΔE|, |ΔL|)','Maximum drift (|ΔE|, |ΔL|)'], outcome:['传播结果','Ray outcome'],
  inbound:['仍在向内传播','Still inbound'], outbound:['已转向外部','Scattered outward'],
  captured:['已越过视界','Horizon crossed'], escape:['沿外向分支逃逸','Escaping on outward branch'], orbit:['光子球附近','Near the photon sphere'], causal:['因果分类','Causal class'],
  timelike:['类时','Timelike'], null:['类光','Null'], region:['当前位置','Current region'],
  result:['积分终止','Integration end'], completed:['已完成','Completed'], boundary:['数值边界','Numerical boundary'],
  emit:['在当前事件发射双向光线','Emit both radial rays here'], emitted:['双向发射','Radial emission'],
  equalTime:['外部对象共用 Schwarzschild t。','Exterior objects share Schwarzschild t.'],
  regularTime:['场景含入射 EF 轨迹，共用 T = v − r。','An ingoing EF track is present. All objects share T = v − r.'],
};
const fields = [
  ['m','几何质量 m','Geometric mass m'], ['r','初始半径 r','Launch radius r'], ['rB','钟 B 半径','Clock B radius'],
  ['theta','极角 θ（弧度）','Polar angle θ (rad)'], ['phi','方位角 φ（弧度）','Azimuth φ (rad)'],
  ['ur','径向分量 Uʳ','Radial Uʳ'], ['uphi','角向分量 Uᵠ','Angular Uᵠ'],
  ['impact','碰撞参数 b/m','Impact b/m'], ['perturb','半径偏移 Δr/m','Radius offset Δr/m'],
  ['t','起始坐标时 t₀','Initial coordinate time t₀'], ['duration','积分区间','Integration interval']
];
const label = key => `<span data-science-copy="${key}"></span>`;
const button = key => `<button type="button" data-science-action="${key}">${label(key)}</button>`;
const number = value => Number.isFinite(value) ? Number(value.toFixed(5)).toString() : '—';
const format = values => '('+values.map(number).join(', ')+')';

export function mountScience(root, state, language, options) {
  const canvas=root.querySelector('.bh-field canvas');
  const panel=root.querySelector('.bh-science'), timeline=root.querySelector('.bh-timeline');
  const layer=scienceLayer();
  state.view ??= "optical";
  state.hidden ??= new Set();
  panel.innerHTML=`<h2>${label('motion')}</h2><label>${label('view')}<select data-space-view><option value="optical"></option><option value="coordinate"></option><option value="compare"></option></select></label>
    <div class="bh-science-buttons">${button('startCam')}${button('stopCam')}</div><output class="bh-camera-status" role="status"></output><output class="bh-pinch-status" role="status" hidden></output>
    <label>${label('experiment')}<select data-kind></select></label>
    <p class="bh-experiment-guide" data-experiment-guide></p><p>${label('draft')}</p>
    <form><details><summary>${label('settings')}</summary><div class="bh-input-grid">
    ${fields.map(([key])=>`<label data-spec-field="${key}">${label(key)}<input name="${key}" type="number" step="any" required></label>`).join('')}
    <label data-spec-field="direction">${label('direction')}<select name="direction"></select></label></div>
    <div class="bh-science-buttons">${button('radial')}${button('circular')}</div><p data-edit-note hidden>${label('editHint')}</p></details>
    <div class="bh-science-buttons"><button type="submit" data-run>${label('run')}</button>${button('add')}${button('apply')}</div>
    <p role="alert" data-motion-error hidden></p></form>
    <div class="bh-science-buttons">${button('edit')}${button('confirm')}${button('cancel')}${button('restore')}</div><output data-solve-status role="status"></output><p data-gesture-guide>${label('compactGuide')}</p><output data-gesture-state></output>
    <output class="bh-scene-summary" data-scene-summary></output><label>${label('object')}<select data-object-menu></select></label><div class="bh-science-buttons">${button('remove')}${button('emit')}</div>
    <div data-branch-controls><label>${label('order')}<select data-order>${[0,1,2,3,4].map(i=>'<option>'+i+'</option>').join('')}</select></label>${button('arrive')}<output data-arrival-message></output></div>
    <label data-reception-field>${label('observer')}<input type="number" step="any" data-reception></label>
    <label class="bh-check"><input type="checkbox" data-visible checked>${label('visibility')}</label>
    <label class="bh-check"><input type="checkbox" data-locate checked>${label('locate')}</label>
    <label class="bh-check"><input type="checkbox" data-paths>${label('paths')}</label>
    <section><h2>${label('inspector')}</h2><p>${label('readHelp')}</p><dl class="bh-readings"></dl></section>
    <details class="bh-guide"><summary>${label('guide')}</summary><dl data-quantities></dl></details><details><summary>${label('hand')}</summary><p>${label('handHelp')}</p></details><video hidden muted playsinline></video>`;
  timeline.innerHTML=`<div class="bh-timeline-tools">${button('play')}${button('reset')}<label>${label('rate')} <select data-speed>
    <option>.25</option><option>.5</option><option>1</option><option>2</option><option>4</option></select></label><label><input type="checkbox" data-loop>${label('repeat')}</label></div>
    <label class="bh-timeline-readout">${label('timeline')} <output data-shared-time></output>
      <input type="range" min="0" max="10000" value="0" step="1" data-motion-time></label>`;
  const tools=document.createElement('div');
  tools.className='bh-hand-tools';tools.hidden=true;
  const command=(key)=>'<button type="button" data-hand-command="'+key+'">'+label(key)+'</button>';
  tools.innerHTML=command('tools')+'<div hidden>'+['cycleView','nextKind','run','reset','togglePaths','toggleObject','edit','confirm','cancel','restore'].map(command).join('')+'</div>';
  root.querySelector('.bh-field').append(tools);
  const drawer=tools.lastElementChild;
  const explanation=root.querySelector('.bh-science-caption');
  explanation.innerHTML=`${label('diagram')}<br>${label('colors')}`;
  const find=selector=>root.querySelector(selector);
  const form=panel.querySelector('form'), kind=find('[data-kind]'), menu=find('[data-object-menu]');
  const slider=find('[data-motion-time]'), display=find('.bh-readings'), playing=find('[data-science-action=play]');
  const abort=new AbortController(), listeners={signal:abort.signal};
  const ctrl=key=>find(`[data-science-action="${key}"]`);
  const query=key=>form.elements.namedItem(key);
  const tr=key=>copy[key]?.[language.get()==='en'?1:0] ?? key;
  let solveFrame=0,solving=false,gesture='Idle';
  let open=Boolean(state.open), editing=null, dragMode=false, hovered=null, dirty=true, draftDirty=false;
  let objects=[], samples=new Map(), previousTime=NaN, lastPaint=-Infinity, error=null;
  let lastReadTime='';
  let visibilityKey=null, atlas=null, atlasRevision=-1, frameCamera=null, received=null, pendingPick=null;
  let pinnedRay=null, branch=0, observer=null, lastInspection='', previousView=null;
  const target=find('.bh-source-target'),sceneName=find('.bh-view-name');
  let windowKey='',windowRevision=-1,nextReception=null,modeBeforeCompare='optical';
  const optical=()=>state.view==='optical';
  let camStatus='off', camMessage='';
  const current=()=>objects.find(object=>object.id===state.selected);
  const group=id=>state.groups.find(g=>g.id===id);
  const title=experiment=>experiments.find(item=>item.id===experiment)?.name[language.get()] ?? experiment;
  function runTitle(run){
    if(run.emission)return tr('emitted');
    const spec=run.spec;
    if(spec.experiment==='particle'){
      if(spec.uphi===0)return tr('radialName');
      if(spec.r===8*spec.m && spec.ur===0 && Math.abs(spec.uphi-circularParticleLaunch(spec.m).uphi)<1e-12)return tr('circularName');
    }
    return title(spec.experiment);
  }
  const objectName=object=>`${object.line.name}${object.group>1?'·'+object.group:''}`;
  function specFields() {
    const experiment=kind.value;
    const common=['m','phi','t','duration'];
    const relevant={
      clocks:['r','rB','theta'], light:['r','theta','direction'], particle:['r','ur','uphi'],
      horizon:['r'], 'radial-ef':['r','direction'], photon:['perturb'], bending:['r','impact']
    }[experiment] ?? [];
    for(const field of form.querySelectorAll('[data-spec-field]')){
      const key=field.dataset.specField;
      query(key).disabled=![...common,...relevant].includes(key);
      field.hidden=query(key).disabled;
    }
    find('[data-spec-field=t] span').textContent=advanced(experiment)
      ? (language.get()==='en'?'Initial advanced time v₀':'起始入射时间 v₀') : tr('t');
    find('[data-spec-field=duration] span').textContent=experiment==='clocks'?'Δt':
      ['particle','horizon'].includes(experiment)?'Δτ':'Δλ';
    ctrl('radial').hidden=ctrl('circular').hidden=experiment!=='particle';
    ctrl('apply').disabled=editing==null;
    find('[data-experiment-guide]').textContent=experimentsGuide[experiment]?.[language.get()==='en'?1:0] ?? '';
    const guideFor={m:'m',r:'position',rB:'position',theta:'position',phi:'position',t:'time',duration:'parameter',ur:'velocity',uphi:'velocity',direction:'velocity',perturb:'impact',impact:'impact'};
    for(const [field,key] of Object.entries(guideFor))query(field).title=quantities[key][language.get()==='en'?3:2];
    ctrl('edit').disabled=editing==null || !relevant.includes('r') || (relevant.includes('theta') && Math.abs(Number(query('theta').value)-Math.PI/2)>.00001);
    if(ctrl('edit').disabled)dragMode=false;
    ctrl('edit').textContent=tr(optical()?'editCoordinates':'edit');
    ctrl('edit').setAttribute('aria-pressed',String(dragMode));
    find('[data-edit-note]').hidden=!dragMode;
    for(const key of ['confirm','cancel'])ctrl(key).hidden=!dragMode;
    ctrl('restore').disabled=editing==null;
    tools.querySelector('[data-hand-command=edit]').disabled=ctrl('edit').disabled;
    for(const key of ['confirm','cancel','restore'])tools.querySelector('[data-hand-command='+key+']').disabled=key==='restore'?editing==null:!dragMode;
  }
  function setFields(spec) {
    kind.value=spec.experiment;
    for(const [key,value] of Object.entries(spec)) query(key) && (query(key).value=value);
    dragMode=false; draftDirty=false; specFields();
  }
  function settings() {
    return Object.fromEntries([['experiment',kind.value],...Array.from(form.elements)
      .filter(input=>input.name && input.value!=='').map(input=>[input.name,Number(input.value)])]);
  }
  function status(code,message='') {
    camStatus=code; camMessage=message;
    tools.hidden=!open || !['active','tracking','lost'].includes(code);
    if(tools.hidden)drawer.hidden=true;
    find('[data-gesture-state]').hidden=tools.hidden;
    const busy=['loading','permission','tracking','lost','active'].includes(code);
    find('.bh-camera-status').textContent=tr(code)+(message && code==='error'?' '+message:'');
    ctrl('startCam').disabled=busy;
    ctrl('stopCam').disabled=!busy;
  }
  function updateMenu() {
    objects=motionObjects(state);
    menu.replaceChildren(...objects.map(o=>new Option(objectName(o)+' · '+runTitle(group(o.group)),o.id)));
    menu.value=state.selected ?? '';
    find('[data-scene-summary]').textContent=tr('summary')+' · '+state.groups.length+'  /  '+(language.get()==='en'?objects.length+' objects':objects.length+' 个对象');
    const obj=current();
    const sceneTitle=obj?objectName(obj)+' · '+runTitle(group(obj.group)):tr('noSelection');
    sceneName.textContent=sceneTitle+(obj?' · '+tr(obj.line.role==='light'?'null':'timelike'):'');
    tools.querySelector('[data-hand-command=nextKind]').title=title(kind.value);
    if(obj){sceneName.style.setProperty('--object-color',obj.color);target.firstElementChild.textContent=objectName(obj);}
    for(const id of state.hidden)if(!objects.some(o=>o.id===id))state.hidden.delete(id);
    dirty=true;
  }
  function translate() {
    for(const [key,zh,en] of fields) copy[key]=[zh,en];
    copy.direction=['传播方向','Direction'];
    for(const el of root.querySelectorAll('[data-science-copy]')) el.textContent=tr(el.dataset.scienceCopy);
    const views=find('[data-space-view]');views.options[0].text=tr('optical');views.options[1].text=tr('spatial');views.options[2].text=tr('compare');views.value=state.view;
    find('.bh-pane-opt').textContent=tr('optical');find('.bh-pane-coord').textContent=tr('spatial');
    explainQuantities(find('[data-quantities]'),Object.keys(quantities),language.get());
    const prev=kind.value || 'clocks', lastDirection=query('direction').value || '-1';
    kind.replaceChildren(...experiments.map(item=>new Option(item.name[language.get()],item.id)));
    kind.value=prev;
    query('direction').replaceChildren(new Option(tr('inward'),-1),new Option(tr('outward'),1));
    query('direction').value=lastDirection;
    gestureState(gesture);status(camStatus,camMessage); specFields(); updateMenu();
  }
  function select(id,ray=pendingPick) {
    const object=objects.find(item=>item.id===id);
    if(!object) return;
    const selected=group(object.group);
    state.selected=id; menu.value=id;
    pinnedRay=ray?.id===id?{hit:ray,frame:frameCamera}:null;
    if(ray?.id===id){
      branch=Math.floor(ray.psi/Math.PI);received=ray;lastInspection='';
      if(state.view==='compare'){
        const t=received.emit+(state.timeAxis==='T'?starRadius(received.r)-received.r:0);
        seekMotion(state,t*state.mass);
      }
    }
    else branch=0;
    pendingPick=null;find('[data-order]').value=branch;
    if(selected.emission){editing=null;dragMode=false;draftDirty=false;specFields();}
    else if(editing!==selected.id) {
      editing=selected.id; setFields(selected.spec);
    }
    updateMenu();
  }
  function feedback(err) {
    error=err;
    const feedback=find('[data-motion-error]');
    feedback.hidden=!error;
    feedback.textContent=error ? tr(error.message==='mass-conflict'?'massConflict':'badInput') : '';
    feedback.title=error?.message ?? '';
  }
  function commit(add, update=false, spec=settings()) {
    if(!form.reportValidity()) return;
    try{
      const next=runMotion(state,spec,{add,replace:update ? editing : null});
      seekMotion(state,next.objects[0].times[0][0]);
      editing=next.id; setFields(next.spec); feedback(null); updateMenu();
      branch=0;find('[data-order]').value='0';
      if(next.lines.every(line=>line.role==='light') && optical())setView('compare');
      state.playing=true;return next;
    }catch(err){feedback(err);}
  }
  function gestureState(next){
    gesture=next;
    const output=find('[data-gesture-state]');
    output.dataset.gestureState=next;output.textContent=tr(next);
    output.hidden=!['tracking','active','lost'].includes(camStatus);
  }
  function stopPendingSolve(){
    cancelAnimationFrame(solveFrame);solveFrame=0;solving=false;
  }
  function cancelEdit(){
    stopPendingSolve();
    if(group(editing))setFields(group(editing).spec);
    dragMode=false;draftDirty=false;specFields();feedback(null);
    find('[data-solve-status]').textContent='';dirty=true;
  }
  function editLaunch(){
    if(ctrl('edit').disabled)return;
    if(dragMode){cancelEdit();return;}
    if(optical())setView('coordinate');
    state.playing=false;dragMode=true;find('[data-solve-status]').removeAttribute('data-result');
    specFields();dirty=true;find('[data-solve-status]').textContent=tr('drafting');
  }
  function solveEdit(restore){
    const run=group(editing);
    if(!run || solving || (!restore && !form.reportValidity()))return;
    const spec=restore?run.baseline:settings(),revision=state.revision;
    const output=find('[data-solve-status]');
    output.textContent=tr('working');solving=true;
    // Allow the status to paint before the existing synchronous solver runs.
    function integrate(){
      solving=false;solveFrame=0;
      if(run!==group(editing) || state.revision!==revision || (!restore && !dragMode)){output.textContent='';return;}
      if(restore)setFields(spec);
      const updated=commit(false,true,spec);
      output.textContent=updated?tr(restore?'restored':'solved')+' · '+updated.lines.map(l=>l.termination.reason).join(', '):tr('badInput');
      output.dataset.result=updated?'accepted':'rejected';
    }
    solveFrame=requestAnimationFrame(()=>{solveFrame=requestAnimationFrame(integrate);});
  }
  function gestureCommand(key){
    if(key==='tools'){drawer.hidden=!drawer.hidden;return;}
    if(key==='nextKind'){
      kind.selectedIndex=(kind.selectedIndex+1)%kind.options.length;kind.dispatchEvent(new Event('change'));
      tools.querySelector('[data-hand-command=run]').textContent=tr('run')+' · '+title(kind.value);
      return;
    }
    drawer.hidden=true;
    if(key==='run'){form.requestSubmit();return;}
    if(key==='cycleView'){
      const modes=['optical','coordinate','compare'];setView(modes[(modes.indexOf(state.view)+1)%3]);return;
    }
    if(key==='toggleObject'){find('[data-visible]').click();return;}
    if(key==='togglePaths'){if(optical())setView('coordinate');find('[data-paths]').click();return;}
    ctrl(key)?.click();
  }
  tools.addEventListener('click',event=>{const btn=event.target.closest('[data-hand-command]');if(btn)gestureCommand(btn.dataset.handCommand);},listeners);
  window.addEventListener('keydown',event=>{if(event.key==='Escape'){drawer.hidden=true;if(dragMode)cancelEdit();options.releaseHands?.();}},listeners);
  function show(next) {
    state.open=open=next;
    root.querySelector('.bh-observation').classList.toggle('bh-with-science',open);
    panel.hidden=!open;timeline.hidden=false;
    root.querySelector('[data-action=science]').setAttribute('aria-pressed',String(open));
    layer.show(true);
    if(!open){options.stopCamera();if(dragMode)cancelEdit();}
    if(!state.groups.length && state.sequence===0){
      const first=runMotion(state,{...orbitalDefaults('particle',state.mass),...circularParticleLaunch(state.mass)});
      state.loop=true;state.playing=true;editing=first.id;setFields(first.spec);updateMenu();
    }
    find('[data-loop]').checked=Boolean(state.loop);
    dirty=true;
  }
  function scrub(fraction) {
    state.playing=false;
    if(optical() && observer)observer.time=observer.start+fraction*(observer.end-observer.start);
    else seekMotion(state,state.start+fraction*(state.end-state.start));
    dirty=true;
  }
  function readingKey(name){
    if(!name)return null;
    if(name.startsWith(tr('coord')) || name.startsWith('Schwarzschild ('))return 'event';
    if(name.startsWith(tr('timeline')))return 'time';
    const meanings={
      [tr('observer')]:'arrival',[tr('stamp')]:'arrival',[tr('clock')]:'arrival',[tr('travel')]:'arrival',
      'νₒ / νₑ':'shift','ψ / π':'order','λ':'parameter',[tr('region')]:'region',[tr('proper')]:'parameter',
      [tr('velocity')]:'velocity',[tr('initial')]:'velocity',[tr('measured')]:'speeds',[tr('causal')]:'causal',
      'dr/dt':'speeds','dr/dv':'speeds','dτ/dt':'speeds',[tr('result')]:'result',[tr('outcome')]:'causal',
      [tr('constants')]:'constants',[tr('drift')]:'constants'
    };
    return meanings[name];
  }
  function read() {
    const object=current(), sample=samples.get(state.selected);
    const rows=[];
    if(state.view!=='coordinate'){
      rows.push([tr('timeline')+' '+state.timeAxis,number(state.time)]);
      if(received)rows.push([tr('observer'),number(received.arrival)],[tr('stamp'),number(received.emit)],
        [tr('clock'),number(received.tau)],[tr('travel'),number(received.delay)],
        ['νₒ / νₑ',number(received.g)],['ψ / π',number(received.psi/Math.PI)]);
      else rows.push(['',tr('noImage')]);
    }
    if(state.view!=='optical' && !object) rows.push(['',tr('noSelection')]);
    else if(state.view!=='optical'){
      const line=object.line, coords=sample?.event.q;
      const data=reading(object,sample);
      const first=line.segments[0].samples[0];
      rows.push(['',!sample ? tr(state.time<object.times[0][0]?'before':'after') : tr(sample.heldSample?'approx':'live')]);
      if(data) {
        rows.push(['λ',number(sample.lambda)]);
        const time=sample.event.chartId==='static'?'t':'v';
        rows.push([tr('coord')+` (${time}, r, θ, φ)`, format(coords)],
          [tr('region'),tr(coords[1]<=2*state.mass?'horizon':'exterior')]);
        if(time==='v' && data.outside) rows.push(['Schwarzschild (t, r, θ, φ)',format(data.outside.event.q)]);
        rows.push([tr('proper'),number(data.elapsed)],
          [tr('velocity'),format(data.u)],[tr('measured'),number(data.localSpeed)],
          [tr('causal'),tr(data.causal)]);
        if(data.radialSpeed!=null) rows.push(['dr/dt',number(data.radialSpeed)]);
        if(time==='v') rows.push(['dr/dv',sample.u[0] ? number(sample.u[1]/sample.u[0]) : 'dv = 0']);
      }
      rows.push([tr('initial'),format(line.U ?? first.u)],
        [tr('result'),tr(line.termination.reason)+ (line.termination.details?.boundaryId ? ' · '+line.termination.details.boundaryId : '')]);
      if(line.first) rows.push([tr('constants'),format([line.first.E,line.first.L])],
        [tr('drift'),[line.energyDrift,line.momentumDrift].map(v=>v.toExponential(2)).join(' / ')]);
      if(line.role==='light') {
        const end=line.segments.at(-1).samples.at(-1);
        const r=end.event.q[1]/state.mass;
        const fate=r<=2?'captured':r>3 && end.u[1]>1e-9?'escape':
          line.outcome ?? (Math.abs(r-3)<1e-8?'orbit':'inbound');
        rows.push([tr('outcome'),tr(fate)]);
      }
      if(line.rate!=null) rows.push(['dτ/dt',number(line.rate)]);
    }
    const structure=rows.map(([name])=>name).join('|')+language.get();
    if(display.dataset.structure!==structure){
      display.dataset.structure=structure;
      display.replaceChildren(...rows.flatMap(([name])=>{
        const term=document.createElement('dt'),value=document.createElement('dd'),entry=quantities[readingKey(name)];
        if(entry){
          const details=document.createElement('details'),summary=document.createElement('summary'),note=document.createElement('p');
          summary.textContent=name;note.textContent=entry[language.get()==='en'?3:2];
          details.append(summary,note);term.append(details);
        }else term.textContent=name;
        return [term,value];
      }));
    }
    rows.forEach((row,i)=>{const dd=display.children[2*i+1];if(dd.textContent!==row[1])dd.textContent=row[1];});
  }

  find('[data-order]').addEventListener('change',e=>{branch=Number(e.target.value);pinnedRay=null;dirty=true;},listeners);
  find('[data-reception]').addEventListener('change',e=>{
    if(observer && Number.isFinite(e.target.valueAsNumber)){observer.time=e.target.valueAsNumber;state.playing=false;dirty=true;}
  },listeners);
  function setView(view){
    if(view===state.view)return;
    if(dragMode && view==='optical')cancelEdit();
    if(view==='compare')modeBeforeCompare=state.view;
    if(optical() && received){
      const t=received.emit+(state.timeAxis==='T'?starRadius(received.r)-received.r:0);
      seekMotion(state,t*state.mass);
    }
    if(view==='optical' && Number.isFinite(linkedTime))nextReception=linkedTime;
    state.view=view;dirty=true;pinnedRay=pendingPick=null;
    find('[data-space-view]').value=view;
    find('[data-action=compare]').setAttribute('aria-pressed',String(view==='compare'));
    specFields();
  }
  find('[data-space-view]').addEventListener('change',e=>setView(e.target.value),listeners);
  find('[data-loop]').addEventListener('change',e=>{state.loop=e.target.checked;},listeners);
  find('[data-locate]').addEventListener('change',()=>{dirty=true;},listeners);
  find('[data-visible]').addEventListener('change',e=>{if(e.target.checked)state.hidden.delete(state.selected);else state.hidden.add(state.selected);dirty=true;},listeners);
  kind.addEventListener('change',()=>{editing=null;setFields(orbitalDefaults(kind.value,state.mass));feedback(null);updateMenu();},listeners);
  menu.addEventListener('change',()=>select(menu.value),listeners);
  form.addEventListener('input',()=>{draftDirty=true;specFields();},listeners);
  form.addEventListener('submit',event=>{event.preventDefault();commit(false);},listeners);
  slider.addEventListener('input',()=>scrub(Number(slider.value)/Number(slider.max)),listeners);
  find('[data-speed]').value=String(state.speed).replace(/^0\./,'.');
  find('[data-speed]').addEventListener('change',e=>{state.speed=Number(e.target.value);},listeners);
  find('[data-paths]').checked=state.paths;
  find('[data-paths]').addEventListener('change',e=>{state.paths=e.target.checked;},listeners);
  root.addEventListener('click',event=>{
    const key=event.target.closest('[data-science-action]')?.dataset.scienceAction;
    if(!key) return;
    if(key==='arrive'){
      const obj=current(),sample=obj && motionSample(obj,state.time,state.timeAxis);
      const hit=eventImage(frameCamera,sample);
      if(hit){observer.time=hit.arrival;state.playing=false;}
      find('[data-arrival-message]').textContent=hit?'':tr('unavailable');
    }
    if(key==='add') commit(true);
    if(key==='apply') commit(false,true);
    if(key==='edit')editLaunch();
    if(key==='cancel')cancelEdit();
    if(key==='confirm' || key==='restore')solveEdit(key==='restore');
    if(key==='radial'){query('uphi').value=0;draftDirty=true;}
    if(key==='circular'){
      const mass=Number(query('m').value);
      if(Number.isFinite(mass) && mass>0) {
        for(const [field,value] of Object.entries(circularParticleLaunch(mass))) query(field).value=value;
        draftDirty=true;
      }
    }
    if(key==='remove' && current()){removeMotion(state,current().group);editing=null;updateMenu();if(state.selected)select(state.selected);}
    if(key==='emit' && current() && samples.get(state.selected)){
      try { emitMotion(state,current(),samples.get(state.selected));feedback(null);updateMenu(); }
      catch(err){feedback(err);}
    }
    if(key==='reset') scrub(0);
    if(key==='play'){
      if(optical() && observer && !state.playing && observer.time>=observer.end)observer.time=observer.start;
      if(!optical() && !state.playing && state.time>=state.end) seekMotion(state,state.start);
      state.playing=!state.playing;
    }
    if(key==='startCam') options.startCamera();
    if(key==='stopCam') options.stopCamera();
    dirty=true;
  },listeners);

  let linkedTime=null;
  function eventImage(camera,sample,id=state.selected){
    const source=atlas?.sources.find(s=>s.object.id===id);
    if(!camera || !source || !sample)return null;
    const event=sample.event,r=event.q[1]/state.mass;
    if(r<=2)return null;
    const t=event.q[0]/state.mass-(event.chartId==='ingoing-ef'?starRadius(r):0);
    const row=interpolateEmission(source.track,t);
    return row && centerArrival(camera.table,camera,source,row,branch);
  }
  function cursorPoint(x,y){
    const rect=canvas.getBoundingClientRect();
    const px=x-rect.left,py=y-rect.top;
    const {offsetX,offsetY}=frameCamera;
    const coordinate=state.view==='coordinate' || (state.view==='compare' && (offsetX?px>=offsetX:py>=offsetY));
    return {coordinate,x:px-(coordinate?offsetX:0),y:py-(coordinate?offsetY:0)};
  }
  function hitAt(p){
    if(p.x<0 || p.y<0 || p.x>=frameCamera.width || p.y>=frameCamera.height)return null;
    if(p.coordinate){
      const id=layer.pick(p.x,p.y);
      return id?{id:dragMode && id===state.selected?'launch':id,ray:null}:null;
    }
    const t=optical()?observer?.time:linkedTime;
    if(frameCamera.diagnosticMode!==0 || !atlas || !Number.isFinite(t))return null;
    const ray=receivePixel(atlas,frameCamera.table,frameCamera,t,p.x,p.y);
    return ray?{id:ray.id,ray}:null;
  }
  const handOffsets=[[0,0]];
  for(const radius of [6,12]){
    for(let angle=0;angle<8;angle++){
      handOffsets.push([radius*Math.cos(angle*Math.PI/4),radius*Math.sin(angle*Math.PI/4)]);
    }
  }
  function handFeedback(phase,object){
    const output=find('.bh-pinch-status');
    output.hidden=!phase;
    output.dataset.handTarget=object ?? '';output.dataset.handPhase=phase ?? '';
    if(!phase)return;
    const held={empty:'heldEmpty',object:'heldObject',timeline:'heldTimeline',launch:'heldLaunch',velocity:'heldVelocity',control:'heldControl',play:'heldPlay'};
    const item=phase==='object' && objects.find(o=>o.id===object);
    const name=item?objectName(item):['control','aim-control'].includes(phase)?tr(object):'';
    const message=tr(held[phase] ?? phase)+(name?' · '+name:'');
    if(output.textContent!==message)output.textContent=message;
  }
  translate();
  const savedGroup=group(current()?.group);
  editing=savedGroup && !savedGroup.emission ? savedGroup.id : null;
  setFields(editing==null ? orbitalDefaults(kind.value,state.mass) : savedGroup.spec);
  updateMenu();show(open);
  return {
    translate, status, toggle(){ show(!open); },compare(){setView(state.view==='compare'?modeBeforeCompare:'compare');}, slider, select, scrub,
    handFeedback,gestureState,gestureCommand,
    pick(x,y){
      const hit=frameCamera && hitAt(cursorPoint(x,y));
      pendingPick=hit?.ray ?? null;
      return hit?.id ?? null;
    },
    handPick(x,y){
      if(!frameCamera)return null;
      const p=cursorPoint(x,y);
      for(const [dx,dy] of handOffsets){
        const hit=hitAt({...p,x:p.x+dx,y:p.y+dy});
        if(hit)return hit;
      }
      return null;
    },
    hover(id){ hovered=id; },
    moveLaunch(x,y,handle='launch'){
      if(!open || !dragMode) return;
      const p=cursorPoint(x,y),m=Number(query('m').value),position=p.coordinate && layer.moveLaunch(p.x,p.y,m);
      if(!position || !Number.isFinite(m) || m<=0) return;
      if(handle==='velocity'){
        const velocity=velocityFromEndpoint(settings(),position);
        if(Number.isFinite(velocity.ur) && Number.isFinite(velocity.uphi)){
          query('ur').value=velocity.ur.toFixed(6);query('uphi').value=velocity.uphi.toFixed(6);draftDirty=true;
        }
        return;
      }
      const floor=advanced(kind.value)?(kind.value==='bending'?3:.5):2.2;
      const radiusField=kind.value==='clocks' && current()?.line.id==='B'?'rB':'r';
      query(radiusField).value=Math.max((floor+.001)*m,position.r).toFixed(5);
      query('phi').value=position.phi.toFixed(5);draftDirty=true;
    },
    frame(camera,dt,now){
      frameCamera=camera;
      const compare=state.view==='compare', hasOptics=state.view!=='coordinate', hasCoordinates=!optical();
      if(previousView!==state.view){
        if(optical())layer.releaseTracks();
        previousView=state.view;dirty=true;
      }
      if(hasOptics){
        const visibility=[...state.hidden].join('|');
        const rebuild=atlasRevision!==state.revision;
        if(rebuild || visibilityKey!==visibility){
          atlas=sourceAtlas(objects,state.hidden);atlasRevision=state.revision;visibilityKey=visibility;dirty=true;
        }
        const key=[state.revision,visibility,branch,camera.distance,camera.azimuth,camera.inclination].join('/');
        if(optical() && key!==windowKey){
          const next=arrivalWindow(atlas,camera.table,camera,branch);
          if(observer && windowRevision===state.revision){
            const fraction=Math.min(1,Math.max(0,(observer.time-observer.start)/(observer.end-observer.start)));
            next.time=state.playing?next.start+fraction*(next.end-next.start):observer.time;
          }else{
            const source=atlas.sources.find(s=>s.object.id===state.selected);
            const hit=source && centerArrival(camera.table,camera,source,source.track[0],branch);
            if(hit)next.time=hit.arrival;
          }
          observer=next;windowKey=key;windowRevision=state.revision;
        }
      }
      if(optical() && nextReception!=null){observer.time=nextReception;nextReception=null;}
      if(hasCoordinates){
        if(state.loop && state.playing && state.time>=state.end)seekMotion(state,state.start);
        const wasPlaying=state.playing;
        tickMotion(state,dt);
        if(wasPlaying && state.loop && state.end>state.start)state.playing=true;
        if(dirty || previousTime!==state.time){
          samples=new Map(objects.map(o=>[o.id,motionSample(o,state.time,state.timeAxis)]));
          previousTime=state.time;
        }
        let draft=dragMode && open?settings():null;
        if(draft?.experiment==='clocks' && current()?.line.id==='B')draft.r=draft.rB;
        if(draft && !(draft.r>0 && draft.m>0 && Number.isFinite(draft.phi)))draft=null;
        layer.draw(camera,state,objects,samples,draft,hovered);
      }else if(state.playing && observer && atlas.sources.length){
        if(state.loop && observer.time>=observer.end)observer.time=observer.start;
        observer.time=Math.min(observer.end,observer.time+dt*state.speed*(observer.end-observer.start)/8);
        if(!state.loop && observer.time>=observer.end)state.playing=false;
      }
      let linked=compare?eventImage(camera,samples.get(state.selected)):null,reference=null;
      if(compare && !linked){
        for(const source of atlas.sources){
          const obj=source.object;
          if(obj.id===state.selected)continue;
          linked=eventImage(camera,samples.get(obj.id),obj.id);
          if(linked){reference=obj;break;}
        }
      }
      linkedTime=linked?.arrival ?? null;
      const time=optical()?observer.time:linkedTime;
      const stamp=[state.time,time,camera.distance,camera.inclination,camera.azimuth,camera.width,camera.height,camera.field,state.selected,branch,camera.diagnosticMode].join('/');
      if(dirty || stamp!==lastInspection){
        received=null;target.hidden=true;
        if(hasOptics && Number.isFinite(time) && camera.diagnosticMode===0){
          const source=atlas.sources.find(s=>s.object.id===state.selected);
          const center=linked ?? (source && apparentCenter(source,camera.table,camera,time,branch));
          if(center && center.x>=0 && center.x<camera.width && center.y>=0 && center.y<camera.height){
            const hit=receivePixel(atlas,camera.table,camera,time,center.x,center.y);
            if(hit?.id===state.selected){
              received=hit;target.hidden=!find('[data-locate]').checked;
              target.style.left=center.x+'px';target.style.top=center.y+'px';
            }
          }
          if(pinnedRay?.hit.arrival===time && source && pinnedRay.frame.distance===camera.distance &&
              pinnedRay.frame.inclination===camera.inclination && pinnedRay.frame.azimuth===camera.azimuth)received=pinnedRay.hit;
          else pinnedRay=null;
        }
        if(optical() && document.activeElement!==find('[data-reception]'))find('[data-reception]').value=number(time);
        const axis=optical()?observer:{start:state.start,end:state.end,time:state.time};
        slider.value=axis.end>axis.start?10000*(axis.time-axis.start)/(axis.end-axis.start):0;
        const label=optical()?'tₒ/M = '+number(time)+' · τₒ/M = '+number(time*Math.sqrt(1-2/camera.distance)):
          state.timeAxis+' = '+number(state.time)+(compare && linked?' · tₒ/M = '+number(time):'');
        find('[data-shared-time]').textContent=label;slider.setAttribute('aria-valuetext',label);
        slider.title=tr(optical()?'observer':state.timeAxis==='T'?'regularTime':'equalTime');
        lastInspection=stamp;
      }
      if(open && (dirty || (now-lastPaint>=100 && (lastReadTime!==stamp || state.playing)))){
        read();lastPaint=now;lastReadTime=stamp;
      }
      const nullRay=current()?.line.role==='light';
      const note=compare?(reference?tr('reference')+' · '+objectName(reference):linked?tr('compareNote'):tr(nullRay?'nullNote':'background')):
        optical()?tr(nullRay?'nullNote':'opticalNote'):tr('diagram')+' '+tr('colors');
      explanation.hidden=!open && !compare;
      if(explanation.textContent!==note)explanation.textContent=note;
      find('[data-reception-field]').hidden=!optical();
      find('[data-branch-controls]').hidden=!hasOptics;
      ctrl('arrive').hidden=!optical();
      find('[data-paths]').closest('label').hidden=!hasCoordinates;
      find('[data-locate]').closest('label').hidden=!hasOptics;
      find('[data-visible]').checked=!state.hidden.has(state.selected);
      ctrl('emit').disabled=!hasCoordinates || !samples.get(state.selected) || draftDirty;
      ctrl('remove').disabled=!current();
      playing.disabled=slider.disabled=optical()?!atlas.sources.length:state.end<=state.start;
      const playText=tr(state.playing?'stop':'play');if(playing.textContent!==playText)playing.textContent=playText;
      dirty=false;
      if(!hasOptics)return layer;
      return {atlas:compare && !linked?null:atlas,time:time ?? 0,render:compare?layer.render:undefined};
    },
    dispose(){stopPendingSolve();state.playing=false;layer.dispose();abort.abort();}
  };
}
