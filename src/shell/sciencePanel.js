import './sciencePanel.css';

// Use the same lazy module boundary as the lab host. The landing page only
// needs the trigger. A single user action loads the adapters and math code.
const loadReview=import.meta.glob('./scienceReadings.js')['./scienceReadings.js'];

const loadDerivation=import.meta.glob('../labs/tensorCalculator/embedded.js')['../labs/tensorCalculator/embedded.js'];
const loadCapabilities=import.meta.glob('./geometryCapabilities.js')['./geometryCapabilities.js'];

const names={
  metric:['度规分量','Metric component','gᵢⱼ(q)'],
  inverseComponent:['逆度规分量','Inverse metric component','gⁱʲ = Cⱼᵢ / det(g)'],
  gaussian:['高斯曲率','Gaussian curvature','K = Σₖ g₀ₖ Rᵏ₁₀₁ / det(g)'],
  kretschmann:['曲率平方不变量','Kretschmann scalar','K = Σₐᵦ𝒸𝒹 Rₐᵦ𝒸𝒹 Rᵃᵦ𝒸𝒹'],
  inverse:['逆矩阵校验','Inverse matrix check','Σₖ gᵢₖ gᵏʲ = δᵢʲ'],
  derivative:['度规导数','Metric derivative','∂ₐ gᵦ𝒸'],
  connection:['克氏符号','Christoffel symbol','Γᵃᵦ𝒸 = ½ Σₖ gᵃᵏ(∂ᵦgₖ𝒸 + ∂𝒸gₖᵦ − ∂ₖgᵦ𝒸)'],
  riemann:['黎曼曲率','Riemann curvature','Rᵃᵦ𝒸𝒹 = ∂𝒸Γᵃ𝒹ᵦ − ∂𝒹Γᵃ𝒸ᵦ + Σₖ(Γᵃ𝒸ₖΓᵏ𝒹ᵦ − Γᵃ𝒹ₖΓᵏ𝒸ᵦ)'],
  ricci:['里奇曲率','Ricci tensor','Ricᵢⱼ = Σₖ Rᵏᵢₖⱼ'],
  scalar:['标量曲率','Scalar curvature','R = Σᵢⱼ gⁱʲ Ricᵢⱼ'],
  einstein:['爱因斯坦张量','Einstein tensor','Gᵢⱼ = Ricᵢⱼ − ½ gᵢⱼ R'],
  norm:['切向量范数平方','Squared tangent norm','g(u,u) = Σᵢⱼ gᵢⱼuⁱuʲ'],
  acceleration:['测地线方程右端','Geodesic equation RHS','−Σᵢⱼ Γᵃᵢⱼuⁱuʲ'],
  transport:['平行移动方程右端','Transport equation RHS','−Σᵢⱼ ΓᵃᵢⱼuⁱVʲ']
};
const num=v=>Number.isFinite(v)?Number(v.toPrecision(12)).toString():'—';
export function bindSciencePanel(lab,ctx,mounted){
  const {language}=ctx,t=(zh,en)=>language.get()==='en'?en:zh;
  const trigger=document.createElement('button'),panel=document.createElement('dialog');
  trigger.className='calc-trigger';trigger.dataset.calculations='';trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');
  panel.className='calc-panel';panel.dataset.calculationPanel='';panel.setAttribute('aria-labelledby','calc-title');
  document.body.append(trigger,panel);
  const $=q=>panel.querySelector(q);
  let report,compute,spacing,ranks,dead=false,request=0,indices=[],topic='0';
  const ctl=new AbortController(),opt={signal:ctl.signal};
  const display=()=>trigger.textContent=t('精度与过程','Precision & workings');
  let geometryPanel,interval,generation=0;
  function endGeometry(){generation++;clearInterval(interval);geometryPanel?.dispose();geometryPanel=null;}
  async function beginGeometry(){
    endGeometry();const id=generation;
    const [{embedGeometry},{geometryCapabilities}]=await Promise.all([loadDerivation(),loadCapabilities()]);
    if(dead||id!==generation||!panel.open)return;
    geometryPanel=embedGeometry($('[data-geometry-slot]'),language,lab==='geometry'?{onPick(c,[a,b]){
      ctx.session.dispatch(c.id==='sphere'?{type:'point/set',theta:a,phi:b}:c.id==='stereo'?{type:'point/stereographic',u:a,v:b}:{type:'point/coordinates',coordinates:[a,b]});sync();
    }}:{flatCharts:['spacetime','navigator'].includes(lab)});
    let stamp;
    function follow(next){
      if(stamp!==undefined&&stamp!==next)read();
      stamp=next;
    }
    function sync(){
      try{const c=geometryCapabilities[lab]?.(ctx.session.getState?.()??ctx.session,mounted.scienceState?.()??{});
        follow(JSON.stringify(c));
        if($('[data-geometry]').open)geometryPanel.update(c,c?'':lab==='waves'?t('此事件尚未接收到波形。','No waveform has arrived at this event.'):t('请在场景中选择一个有效点。','Select a valid point in the scene.'));
      }catch(e){follow(e.message);geometryPanel.update(null,e.message);}
    }
    sync();$('[data-geometry]').addEventListener('toggle',sync);interval=setInterval(sync,250);
  }
  function view(){
    panel.innerHTML='<header><h2 id="calc-title"></h2><button data-close></button></header><div class="calc-content"><div data-geometry-slot></div><p data-help></p><nav><a data-tensor-link href="#/geometry/tensor-calculator"></a> · <a data-hydro-link href="#/hydrodynamics"></a></nav><pre data-input></pre><label><span data-quantity></span><select data-topic></select></label><div data-indices></div><label data-method><span></span><select><option value="high"></option><option value="standard"></option></select></label><h3 data-formula-label></h3><p class="calc-equation"></p><pre data-steps></pre><h3 data-results-label></h3><pre data-results aria-live="polite"></pre><p data-note></p><details data-study><summary></summary><pre data-grid></pre></details></div><footer><button data-refresh></button><button data-copy></button><output></output></footer>';
    $('#calc-title').textContent=t('计算精度与过程','Precision and calculation');
    $('[data-study] summary').textContent=t('多步长核验（展开可见核验量）','Step refinement study (shows quantity tested)');
    $('[data-study]').addEventListener('toggle',()=>{if(report&&$('[data-study]').open)study();});
    $('[data-close]').textContent=t('关闭','Close');
    $('[data-help]').textContent=t('读数跟随当前场景事件。选择计算量可查看公式、数值代入和精度。','Readings follow the current scene event. Select a quantity to inspect its formula, substitution and precision.');
    $('[data-tensor-link]').textContent=t('自定义度规工作台','Custom metric workbench');$('[data-hydro-link]').textContent=t('相对论流体动力学','Relativistic hydrodynamics');
    $('[data-refresh]').textContent=t('读取当前事件','Read current event');$('[data-copy]').textContent=t('复制推导','Copy calculation');
    $('[data-method] span').textContent=t('差分复算方式','Difference scheme');
    $('[value=high]').textContent=t('半步与 Richardson 外推','Half step + Richardson extrapolation');
    $('[value=standard]').textContent=t('半步差分','Half-step difference');
    $('[data-quantity]').textContent=t('查看计算量','Quantity');
    $('[data-formula-label]').textContent=t('公式与代入','Formula and substitution');
    $('[data-results-label]').textContent=t('结果与精度','Result and precision');
  }
  function makeIndices(){
    const field=report?.field,rank=ranks?.[topic]??0;
    if(indices.length!==rank)indices=topic==='connection'?[1,0,0]:topic==='riemann'?[1,0,1,0]:Array(rank).fill(0);
    const group=$('[data-indices]');group.replaceChildren();
    indices.forEach((i,k)=>{
      const label=document.createElement('label'),select=document.createElement('select');
      label.textContent=['a','b','c','d'][k];select.dataset.index=k;
      for(const [j,axis] of field.axes.entries())select.add(new Option(axis,j));select.value=i;
      label.append(select);group.append(label);
    });
  }
  function study(){
    const out=$('[data-grid]');
    try{
      const selected=['riemann','ricci','scalar','einstein','gaussian','kretschmann','connection','derivative'].includes(topic);
      const k=selected?topic:'scalar',idx=selected?indices:[];
      const experiment=selected?null:report.study;
      const rows=[],reference=experiment?.reference;
      const title=experiment?.formula??names[k][2];
      for(const n of [8,16,32,64]){
        if(experiment){rows.push({h:1/n,value:experiment.run(n),ref:reference});}
        else{
          const h=.008/n,data=compute(report.field,k,idx,false,h);
          rows.push({h,value:data.value,ref:data.reference});
        }
      }
      const lines=[title,experiment?t('h 为积分区间的比例','h is a fraction of the integration interval'):t('h 为相对坐标差分间距','h is the relative coordinate spacing')];
      for(const [i,row] of rows.entries()){
        const delta=i?Math.abs(row.value-rows[i-1].value):null;
        const err=Number.isFinite(row.ref)?Math.abs(row.value-row.ref):null;
        lines.push('h = '+num(row.h)+'    '+num(row.value)+'    |Δgrid| = '+num(delta)+(err!==null?'    |Δref| = '+num(err):''));
      }
      if(Number.isFinite(rows[0].ref))lines.push('ref = '+num(rows[0].ref));
      out.textContent=lines.join('\n');
    }catch(e){out.textContent=e.message;}
  }
  function render(){
    if(!report)return;
    const tensor=Object.hasOwn(names,topic);
    $('[data-study]').hidden=!report.field&&!report.study;
    const method=$('[data-method]');method.hidden=!['derivative','connection','riemann','ricci','scalar','einstein','gaussian','kretschmann'].includes(topic);
    $('[data-note]').textContent='';
    try{
      const field=report.field;
      const header=Object.entries(report.params??{}).map(([k,v])=>k+' = '+v);
      if(field?.units)header.push(t('坐标采用模型内部几何单位。图中换算单位','Coordinates use internal geometric units. Display units')+' = '+field.units.join(', '));
      if(field?.lengthUnitMeters)header.push('L₀ = '+num(field.lengthUnitMeters)+' m');
      if(field)header.push(field.chart+'   ('+field.axes.join(', ')+') = ('+field.q.map(num).join(', ')+')');
      $('[data-input]').textContent=header.join('\n');
      const data=tensor?compute(field,topic,indices,method.querySelector('select').value==='high'):report.items[Number(topic)];
      $('.calc-equation').textContent=tensor?names[topic][2]:data.formula;
      $('[data-steps]').textContent=(tensor?[...(data.notes??[]),...data.terms]:data.steps).join('\n');
      if(!Number.isFinite(data.value))throw Error(t('此事件的计算量未定义','Quantity undefined at this event'));
      const rows=[data.gpu?t('GPU 光学取样，对照 CPU 双精度积分','GPU optical sample, compared with CPU binary64 integration'):t('CPU 计算：IEEE 754 双精度','CPU arithmetic: IEEE 754 binary64'),
        t('结果','Result')+'   '+num(data.value)+' '+(data.unit??'')];
      if(!data.gpu)rows.push(t('此数值处的浮点间距','Floating-point spacing at this value')+'   '+num(spacing(data.value)));
      if(!Number.isFinite(data.reference))rows.push(t('独立参考误差：此读数未提供','Independent reference error: unavailable for this reading'));
      if(Number.isFinite(data.reference)){
        const delta=Math.abs(data.value-data.reference);
        rows.push(t('对照值','Comparison value')+'   '+num(data.reference),'|Δ|   '+num(delta));
        if(data.reference!==0)rows.push('|Δ/ref|   '+num(delta/Math.abs(data.reference)));
      }
      if(data.difference!=null)rows.push(t('两级网格结果之差','Change on mesh refinement')+'   '+num(data.difference));
      if(tensor)rows.push('max |g g⁻¹ − I|   '+num(data.inverseResidual),'κ∞(g)   '+num(data.condition));
      $('[data-results]').textContent=rows.join('\n');
      $('[data-note]').textContent=t('浮点间距表示机器在这个数值附近能区分多小的变化。判断计算误差时，请看与参考值的差、守恒量漂移或步长减半后的变化。','Floating-point spacing describes representable values. Compare reference differences, conserved quantities or step refinements to assess numerical error.');
      if($('[data-study]').open)study();
    }catch(e){$('.calc-equation').textContent='';$('[data-steps]').textContent='';$('[data-results]').textContent=e.message;}
  }
  async function read(){
    const id=++request;
    try{
      const adapters=await loadReview();
      if(dead||id!==request||!panel.open)return;
      compute=adapters.componentReview;spacing=adapters.binary64Spacing;ranks=adapters.components;
      report=adapters.experimentReadings(lab,ctx.session,mounted.scienceState?.());
      const menu=$('[data-topic]');menu.replaceChildren();const lang=language.get()==='en'?1:0;
      report.items.forEach((item,i)=>menu.add(new Option(item.title[lang],i)));
      if(report.field)for(const [k,v] of Object.entries(names)){
        if(k==='gaussian'&&report.field.q.length!==2)continue;
        if(['norm','acceleration'].includes(k)&&!report.field.u||k==='transport'&&!report.field.vector)continue;
        menu.add(new Option(v[lang],k));
      }
      if(!Array.from(menu.options).some(o=>o.value===topic))topic=menu.options[0]?.value;
      menu.value=topic;makeIndices();render();
    }catch(e){
      if(dead||id!==request)return;
      report=null;$('[data-topic]').replaceChildren();$('[data-input]').textContent='';$('[data-steps]').textContent='';$('.calc-equation').textContent='';$('[data-method]').hidden=true;$('[data-study]').hidden=true;$('[data-results]').textContent=e.message;
    }
  }
  display();window.addEventListener('manifold-language',()=>{display();if(panel.open){view();beginGeometry();read();}},opt);
  trigger.addEventListener('click',()=>{view();panel.show();document.body.classList.add('with-calculations');beginGeometry();read();},opt);
  panel.addEventListener('close',()=>{endGeometry();document.body.classList.remove('with-calculations');request++;report=null;trigger.focus();},opt);
  panel.addEventListener('change',e=>{
    if(e.target.closest('[data-geometry-slot]'))return;
    if(e.target.matches('[data-topic]')){topic=e.target.value;indices=[];makeIndices();}
    if(e.target.hasAttribute('data-index'))indices[Number(e.target.dataset.index)]=Number(e.target.value);
    render();
  },opt);
  panel.addEventListener('click',async e=>{
    if(e.target.closest('[data-tensor-link]')&&report?.field){
      const f=report.field,id=({schwarzschild:f.chart,minkowski:f.chart,'morris-thorne':'ellis'})[f.model]??f.model;
      if(id)try{sessionStorage.setItem('manifold.tensor.event',JSON.stringify({id,q:f.q,params:f.parameters??{},scale:f.lengthUnitMeters??1}));}catch{}
    }
    if(e.target===panel||e.target.closest('[data-close]'))panel.close();
    if(e.target.closest('[data-refresh]'))await read();
    if(e.target.closest('[data-copy]')){
      const text=[$('[data-input]'),$('.calc-equation'),$('[data-steps]'),$('[data-results]')].map(el=>el.textContent).join('\n\n');
      try{await navigator.clipboard.writeText(text);if(!dead)$('footer output').textContent=t('已复制','Copied');}catch{if(!dead)$('footer output').textContent=t('可选中面板文字复制','Select the panel text to copy');}
    }
  },opt);
  return ()=>{dead=true;endGeometry();document.body.classList.remove('with-calculations');ctl.abort();panel.remove();trigger.remove();};
}
