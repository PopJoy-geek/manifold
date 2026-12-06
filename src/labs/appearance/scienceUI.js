import { sourceAtlas, centerArrival, interpolateEmission, arrivalWindow, receivePixel, apparentCenter } from './emitters.js';
import {starRadius} from './lightTransfer.js';
import { advanced } from '../schwarzschild/session.js';
import { experiments, orbitalDefaults, circularParticleLaunch, motionObjects, motionSample, runMotion,
  removeMotion, seekMotion, tickMotion, reading, emitMotion } from './motion.js';
import { scienceLayer } from './scienceLayer.js';

const copy = {
  order:['像阶（0 为直接像）','Image order (0 is direct)'], arrive:['定位到所选事件的抵达时刻','Receive light from selected event'],
  unavailable:['该事件无可解析的外部发射像','No resolved exterior emission image for this event'],
  observer:['接收坐标时 tₒ/M','Reception coordinate time tₒ/M'], stamp:['发射坐标时 tₑ/M','Emission time tₑ/M'],
  clock:['发射固有时 τₑ/M','Clock at emission τₑ/M'], travel:['光行时 Δt/M','Flight time Δt/M'],
  opticalNote:['静止相机 · 有限发光体 · 中心发射半径 ≥ 2.0001M，追踪至 5π。测试光线请在三维坐标视图查看。','Static camera · Finite emitters · Emitter centres ≥ 2.0001M, winding limit 5π. Inspect test rays in 3D coordinates.'],
  noImage:['当前接收时刻未选中可见发射像','No received image selected at this time'],
  view:['观察方式','View'], optical:['光学观测','Optical observer'], spatial:['三维坐标轨迹','3D coordinate trajectories'],
  visibility:['显示所选对象','Show selected object'],
  science:['科学实验','Experiments'], motion:['运动与时钟','Motion and clocks'], experiment:['实验','Experiment'],
  newScene:['用新质量重建场景','Run with new mass'], add:['添加到场景','Add to scene'], run:['运行实验','Run experiment'], apply:['重新计算','Recalculate'],
  remove:['移除选中实验','Remove selected experiment'], edit:['编辑初始位置','Edit launch position'],
  editHint:['拖动黄色启动手柄，或修改数值，再点「重新计算」或「运行实验」。','Drag the yellow launch handle or edit the fields, then run or recalculate.'],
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
  hand:['手势控制','Hand controls'], handHelp:['单掌移动转视角；双掌分开放大、靠拢缩小；食指指向光标位置；拇食指捏合选择，在时间轴上横拖可回放。在编辑模式下可捏住黄色手柄改起点。','Move one open palm to orbit. Spread or close two open palms to zoom. Point with the index finger. Pinch to select or drag the timeline. In launch edit mode, pinch the yellow launch handle to move it.'],
  off:['摄像头已关闭','Camera off'], loading:['正在加载本地手部模型…','Loading the local hand model…'],
  permission:['等待摄像头授权…','Waiting for camera permission…'], tracking:['摄像头已开启','Camera on'],
  lost:['等待手部进入画面','Waiting for a hand'], active:['已识别手部','Hand detected'],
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
  panel.innerHTML=`<h2>${label('motion')}</h2><label>${label('view')}<select data-space-view><option value="optical"></option><option value="coordinate"></option></select></label>
    <div class="bh-science-buttons">${button('startCam')}${button('stopCam')}</div><output class="bh-camera-status" role="status"></output>
    <label>${label('experiment')}<select data-kind></select></label>
    <form><details><summary>${label('settings')}</summary><div class="bh-input-grid">
    ${fields.map(([key])=>`<label data-spec-field="${key}">${label(key)}<input name="${key}" type="number" step="any" required></label>`).join('')}
    <label data-spec-field="direction">${label('direction')}<select name="direction"></select></label></div>
    <div class="bh-science-buttons">${button('radial')}${button('circular')}${button('edit')}</div><p data-edit-note hidden>${label('editHint')}</p></details>
    <div class="bh-science-buttons"><button type="submit" data-run>${label('run')}</button>${button('add')}${button('newScene')}</div>
    <p role="alert" data-motion-error hidden></p></form>
    <label>${label('object')}<select data-object-menu></select></label><div class="bh-science-buttons">${button('remove')}${button('emit')}</div>
    <div data-branch-controls><label>${label('order')}<select data-order>${[0,1,2,3,4].map(i=>'<option>'+i+'</option>').join('')}</select></label>${button('arrive')}<output data-arrival-message></output></div>
    <label data-reception-field>${label('observer')}<input type="number" step="any" data-reception></label>
    <label class="bh-check"><input type="checkbox" data-visible checked>${label('visibility')}</label>
    <label class="bh-check"><input type="checkbox" data-paths>${label('paths')}</label>
    <section><h2>${label('inspector')}</h2><dl class="bh-readings"></dl></section>
    <details><summary>${label('hand')}</summary><p>${label('handHelp')}</p></details><video hidden muted playsinline></video>`;
  timeline.innerHTML=`<div class="bh-timeline-tools">${button('play')}${button('reset')}<label>${label('rate')} <select data-speed>
    <option>.25</option><option>.5</option><option>1</option><option>2</option><option>4</option></select></label></div>
    <label class="bh-timeline-readout">${label('timeline')} <output data-shared-time></output>
      <input type="range" min="0" max="10000" value="0" step="1" data-motion-time></label>`;
  const explanation=root.querySelector('.bh-science-caption');
  explanation.innerHTML=`${label('diagram')}<br>${label('colors')}`;
  const find=selector=>root.querySelector(selector);
  const form=panel.querySelector('form'), kind=find('[data-kind]'), menu=find('[data-object-menu]');
  const slider=find('[data-motion-time]'), display=find('.bh-readings'), playing=find('[data-science-action=play]');
  const abort=new AbortController(), listeners={signal:abort.signal};
  const ctrl=key=>find(`[data-science-action="${key}"]`);
  const query=key=>form.elements.namedItem(key);
  const tr=key=>copy[key]?.[language.get()==='en'?1:0] ?? key;
  let open=Boolean(state.open), editing=null, dragMode=false, hovered=null, dirty=true, draftDirty=false;
  let objects=[], samples=new Map(), previousTime=NaN, lastPaint=-Infinity, error=null;
  let lastReadTime=NaN;
  let visibilityKey=null, atlas=null, atlasRevision=-1, frameCamera=null, received=null, pendingPick=null;
  let pinnedRay=null, branch=0, observer=null, lastInspection='', previousView=null;
  const optical=()=>state.view==='optical';
  let camStatus='off', camMessage='';
  const current=()=>objects.find(object=>object.id===state.selected);
  const group=id=>state.groups.find(g=>g.id===id);
  const title=experiment=>experiments.find(item=>item.id===experiment)?.name[language.get()] ?? experiment;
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
    ctrl('newScene').hidden=editing==null || Number(query('m').value)===state.mass;
    ctrl('edit').disabled=state.view!=='coordinate' || !relevant.includes('r') || (relevant.includes('theta') && Math.abs(Number(query('theta').value)-Math.PI/2)>.00001);
    if(ctrl('edit').disabled) dragMode=false;
    ctrl('edit').setAttribute('aria-pressed',String(dragMode));
    find('[data-edit-note]').hidden=!dragMode;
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
    const busy=['loading','permission','tracking','lost','active'].includes(code);
    find('.bh-camera-status').textContent=tr(code)+(message && code==='error'?' '+message:'');
    ctrl('startCam').disabled=busy;
    ctrl('stopCam').disabled=!busy;
  }
  function updateMenu() {
    objects=motionObjects(state);
    menu.replaceChildren(...objects.map(o=>new Option(objectName(o)+' · '+(group(o.group).emission?tr('emitted'):title(group(o.group).spec.experiment)),o.id)));
    menu.value=state.selected ?? '';
    find('[data-run]').textContent=tr(editing!=null?'apply':'run');
    dirty=true;
  }
  function translate() {
    for(const [key,zh,en] of fields) copy[key]=[zh,en];
    copy.direction=['传播方向','Direction'];
    for(const el of root.querySelectorAll('[data-science-copy]')) el.textContent=tr(el.dataset.scienceCopy);
    const views=find('[data-space-view]');views.options[0].text=tr('optical');views.options[1].text=tr('spatial');views.value=state.view;
    const prev=kind.value || 'clocks', lastDirection=query('direction').value || '-1';
    kind.replaceChildren(...experiments.map(item=>new Option(item.name[language.get()],item.id)));
    kind.value=prev;
    query('direction').replaceChildren(new Option(tr('inward'),-1),new Option(tr('outward'),1));
    query('direction').value=lastDirection;
    status(camStatus,camMessage); specFields(); updateMenu();
  }
  function select(id) {
    const object=objects.find(item=>item.id===id);
    if(!object) return;
    const selected=group(object.group);
    state.selected=id; menu.value=id;
    pinnedRay=pendingPick?.id===id?{hit:pendingPick,frame:frameCamera}:null;
    if(pendingPick?.id===id){branch=Math.floor(pendingPick.psi/Math.PI);received=pendingPick;lastInspection='';}
    else branch=0;
    pendingPick=null;find('[data-order]').value=branch;
    if(!selected.emission && editing!==selected.id) {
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
  function commit(add, newScene=false) {
    if(!form.reportValidity()) return;
    try{
      const next=runMotion(state,settings(),{add,replace:add || newScene ? null : editing});
      editing=next.id; setFields(next.spec); feedback(null); updateMenu();
      state.playing=true;
    }catch(err){feedback(err);}
  }
  function show(next) {
    state.open=open=next;
    root.querySelector('.bh-observation').classList.toggle('bh-with-science',open);
    panel.hidden=timeline.hidden=explanation.hidden=!open;
    root.querySelector('[data-action=science]').setAttribute('aria-pressed',String(open));
    layer.show(open);
    if(!open){state.playing=false;options.stopCamera();}
    if(open && !state.groups.length && state.sequence===0) {
      const first=runMotion(state,orbitalDefaults('clocks',state.mass));
      editing=first.id;setFields(first.spec);updateMenu();
    }
    dirty=true;
  }
  function scrub(fraction) {
    if(!open) return;
    state.playing=false;
    if(optical() && observer)observer.time=observer.start+fraction*(observer.end-observer.start);
    else seekMotion(state,state.start+fraction*(state.end-state.start));
    dirty=true;
  }
  function read() {
    const object=current(), sample=samples.get(state.selected);
    const rows=[];
    if(optical()){
      rows.push([tr('timeline')+' '+state.timeAxis,number(state.time)]);
      if(received)rows.push([tr('observer'),number(received.arrival)],[tr('stamp'),number(received.emit)],
        [tr('clock'),number(received.tau)],[tr('travel'),number(received.delay)],
        ['νₒ / νₑ',number(received.g)],['ψ / π',number(received.psi/Math.PI)]);
      else rows.push(['',tr('noImage')]);
    }else if(!object) rows.push(['',tr('noSelection')]);
    else {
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
    display.replaceChildren(...rows.flatMap(([name,value])=>{
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=name; dd.textContent=value; return [dt,dd];
    }));
  }

  find('[data-order]').addEventListener('change',e=>{branch=Number(e.target.value);pinnedRay=null;dirty=true;},listeners);
  find('[data-reception]').addEventListener('change',e=>{
    if(observer && Number.isFinite(e.target.valueAsNumber)){observer.time=e.target.valueAsNumber;state.playing=false;dirty=true;}
  },listeners);
  find('[data-space-view]').addEventListener('change',e=>{state.view=e.target.value;state.playing=false;dirty=true;specFields();},listeners);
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
      const obj=current(),src=atlas?.sources.find(s=>s.object.id===obj?.id);
      const event=obj && motionSample(obj,state.time,state.timeAxis)?.event;
      let hit=null;
      if(src && event && event.q[1]/state.mass>=2.0001){
        const t=event.q[0]/state.mass-(event.chartId==='ingoing-ef'?starRadius(event.q[1]/state.mass):0);
        const row=interpolateEmission(src.track,t);
        if(row) hit=centerArrival(frameCamera.table,frameCamera,src,row,branch);
      }
      if(hit){observer.time=hit.arrival;state.playing=false;}
      find('[data-arrival-message]').textContent=hit?'':tr('unavailable');
    }
    if(key==='add') commit(true);
    if(key==='newScene') commit(false,true);
    if(key==='edit'){dragMode=!dragMode;specFields();}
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

  translate();
  const savedGroup=group(current()?.group);
  editing=savedGroup && !savedGroup.emission ? savedGroup.id : null;
  setFields(editing==null ? orbitalDefaults(kind.value,state.mass) : savedGroup.spec);
  updateMenu();show(open);
  return {
    translate, status, toggle(){ show(!open); }, slider, select, scrub,
    pick(x,y){ const rect=canvas.getBoundingClientRect(); if(!open)return null;
      if(!optical())return layer.pick(x-rect.left,y-rect.top);
      pendingPick=frameCamera?.diagnosticMode===0 && atlas && observer && frameCamera && receivePixel(atlas,frameCamera.table,frameCamera,observer.time,x-rect.left,y-rect.top);
      return pendingPick?.id ?? null; },
    hover(id){ hovered=id; },
    moveLaunch(x,y){
      if(!open || !dragMode) return;
      const rect=canvas.getBoundingClientRect(), m=Number(query('m').value), position=layer.moveLaunch(x-rect.left,y-rect.top,m);
      if(!position || !Number.isFinite(m) || m<=0) return;
      const floor=advanced(kind.value)?(kind.value==='bending'?3:.5):2.2;
      query('r').value=Math.max((floor+.001)*m,position.r).toFixed(5);
      query('phi').value=position.phi.toFixed(5);draftDirty=true;
    },
    frame(camera,dt,now){
      if(!open){
        if(previousView==='coordinate'){
          explanation.hidden=false;
          layer.draw(camera,state,objects,samples,null,null);
          return layer;
        }
        return atlas && observer ? {atlas,time:observer.time} : undefined;
      }
      frameCamera=camera;
      find('[data-reception-field]').hidden=find('[data-branch-controls]').hidden=!optical();
      if(optical()){
        if(previousView==='coordinate')layer.releaseTracks();
        const rebuild=atlasRevision!==state.revision;
        const key=[...state.hidden].join('|');
        if(rebuild || key!==visibilityKey){
          visibilityKey=key;
          atlas=sourceAtlas(objects,state.hidden);atlasRevision=state.revision;
          if(rebuild || !observer)observer=arrivalWindow(atlas,camera.table,camera);lastInspection='';
        }
        if(state.playing && observer){
          observer.time=Math.min(observer.end,observer.time+dt*state.speed*(observer.end-observer.start)/8);
          if(observer.time>=observer.end)state.playing=false;
        }
        const t=observer.time;
        const stamp=[t,camera.distance,camera.inclination,camera.azimuth,camera.width,camera.height,camera.field,state.selected,branch,camera.diagnosticMode].join('/');
        if(stamp!==lastInspection || dirty){
          const src=atlas.sources.find(s=>s.object.id===state.selected);
          const center=camera.diagnosticMode===0 && src && apparentCenter(src,camera.table,camera,t,branch);
          received=center && center.x>=0 && center.x<camera.width && center.y>=0 && center.y<camera.height &&
            receivePixel(atlas,camera.table,camera,t,center.x,center.y);
          if(pinnedRay){
            const ref=pinnedRay.frame;
            if(src && pinnedRay.hit.arrival===t && camera.distance===ref.distance &&
                camera.inclination===ref.inclination && camera.azimuth===ref.azimuth &&
                camera.diagnosticMode===0 && !rebuild)received=pinnedRay.hit;
            else pinnedRay=null;
          }
          if(received?.id!==state.selected)received=null;
          if(document.activeElement!==find('[data-reception]'))find('[data-reception]').value=number(t);
          slider.value=10000*(t-observer.start)/(observer.end-observer.start);
          find('[data-shared-time]').textContent='tₒ/M = '+number(t)+' · τₒ/M = '+number(t*Math.sqrt(1-2/camera.distance));
          slider.title=tr('observer');slider.setAttribute('aria-valuetext','tₒ/M = '+number(t));
          read();lastInspection=stamp;
        }
        explanation.hidden=false;explanation.textContent=tr('opticalNote');
        find('[data-paths]').closest('label').hidden=true;
        find('[data-visible]').checked=!state.hidden.has(state.selected);
        ctrl('emit').disabled=true;ctrl('remove').disabled=!current();
        playing.disabled=slider.disabled=!atlas.sources.length;
        playing.textContent=tr(state.playing?'stop':'play');
        previousView=state.view;dirty=false;
        return {atlas,time:t};
      }
      if(previousView!==state.view){
        explanation.innerHTML=tr('diagram')+'<br>'+tr('colors');previousView=state.view;dirty=true;
      }
      tickMotion(state,dt);
      if(dirty || previousTime!==state.time) {
        samples=new Map(objects.map(object=>[object.id,motionSample(object,state.time,state.timeAxis)]));
        previousTime=state.time;
        slider.value=state.end>state.start ? Math.round((state.time-state.start)/(state.end-state.start)*Number(slider.max)) : 0;
        find('[data-shared-time]').textContent=`${state.timeAxis} = ${number(state.time)}`;
        slider.title=tr(state.timeAxis==='T'?'regularTime':'equalTime');
        slider.setAttribute('aria-valuetext',find('[data-shared-time]').textContent);
      }
      playing.textContent=tr(state.playing?'stop':'play');
      playing.disabled=slider.disabled=!(state.end>state.start);
      ctrl('emit').disabled=!samples.get(state.selected) || draftDirty;
      ctrl('remove').disabled=!current();
      if(dirty || (state.playing && now-lastPaint>=65) || (!state.playing && lastReadTime!==state.time)) {
        read(); lastPaint=now; lastReadTime=state.time;
      }
      find('[data-visible]').checked=!state.hidden.has(state.selected);
      explanation.hidden=state.view!=='coordinate';
      find('[data-paths]').closest('label').hidden=state.view!=='coordinate';
      if(state.view==='coordinate')layer.draw(camera,state,objects,samples,dragMode?settings():null,hovered);
      if(state.view==='coordinate'){dirty=false;return layer;}
      dirty=false;
    },
    dispose(){state.playing=false;layer.dispose();abort.abort();}
  };
}
