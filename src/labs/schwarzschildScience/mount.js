import './style.css';
import {blackHoleMass} from '../schwarzschild/massState.js';
import {observerEvent,skyRadii,massScale,dustBall} from '../../math/lorentzian/schwarzschildScience.js';
import {schwarzschildRuntime} from '../../math/lorentzian/spacetimes/schwarzschild.js';
import {unwrap} from '../../math/lorentzian/results.js';
import {calculationTrace,traceRanks} from '../../math/lorentzian/schwarzschildTrace.js';
import {diagrams,collapsePlots} from './plots.js';

export const createSession=()=>({tab:'cross',r:6,start:20,R0:8,eta:0,mode:'high',si:false,markers:true,collapse:'split',radii:[...skyRadii],compare:null,fix:'normalized'});
const number=x=>x==null?'—':Number(x.toPrecision(9)).toString();
const names={metric:['度规','Metric'],inverse:['逆度规','Inverse metric'],derivative:['度规导数','Metric derivative'],christoffel:['克氏符号','Christoffel'],riemann:['黎曼张量','Riemann'],ricci:['里奇张量','Ricci'],scalar:['标量曲率','Ricci scalar'],einstein:['爱因斯坦张量','Einstein'],kretschmann:['曲率平方','Kretschmann'],geodesic:['测地线加速度','Geodesic acceleration'],transport:['平行移动','Parallel transport'],gaussian:['对称球面高斯曲率','Symmetry sphere curvature']};
export function mount(root,{session:s,language}){
  const $=q=>root.querySelector(q), t=(zh,en)=>language.get()==='en'?en:zh;
  const abort=new AbortController(),on={signal:abort.signal},cache=new Map(),benchmarks=new Map();
  let diagnosticWorker,diagnosticKey,traceTimer,traceVersion, running,worker,pending,traceKind='christoffel',indices=[1,0,0],traceChart='auto',measure=8;
  const scale=()=>massScale(blackHoleMass.metres), ball=()=>dustBall(s.R0), selected=()=>observerEvent(s.r,s.start);
  const btn=(id,label)=>'<button type="button" data-do="'+id+'">'+label+'</button>';
  const option=(v,label)=>'<option value="'+v+'">'+label+'</option>';
  const num=(id,value)=>'<input type="number" step="any" name="'+id+'" value="'+value+'">';
  const label=(name,input)=>'<label>'+name+input+'</label>';
  const sel=(name,options)=>'<select name="'+name+'">'+options+'</select>';
  const field=k=>$('[name="'+k+'"]');
  function shell(){
    const directory=$('[data-directory]'),brand=$('.ss-lab header b a');
    root.innerHTML='<main class="ss-lab"><header><b>MANIFOLD</b><nav><a href="#/spacetime/schwarzschild">'+t('史瓦西实验','Schwarzschild experiments')+'</a><a href="#/spacetime/schwarzschild/appearance">'+t('外部静止相机','Exterior static camera')+'</a><button data-action="language">'+t('English','中文')+'</button></nav></header><div class="ss-body"><section class="ss-stage"><div class="ss-nav">'+btn('cross',t('观察者穿越','Horizon crossing'))+btn('dust',t('引力坍缩','Dust collapse'))+'</div><h1></h1><div data-cross><div class="ss-views"><figure class="ss-sky"><figcaption>'+t('自由落体观察者的全天光学图','Full sky of the falling observer')+'</figcaption><canvas data-sky></canvas><small>'+t('从左到右为径向向外至向内（0°–180°）。纵轴为绕径向的方位角。','Left to right spans outward to inward (0°–180°). Vertical position is azimuth around the radial axis.')+'</small><pre data-ray></pre><div data-pinned hidden><canvas></canvas><output></output></div></figure><div class="ss-charts"></div></div><div class="ss-tools">'+btn('prev','◀')+btn('play',t('播放 / 暂停','Play / pause'))+btn('next','▶')+btn('horizon',t('跳到视界','Jump to horizon'))+btn('compare',t('固定 / 取消对照','Pin / unpin comparison'))+'</div><label>τ<input type="range" min="0" max="1000" step="1" name="timeline"></label><div class="ss-gallery"></div></div><div data-dust><div class="ss-tools">'+sel('collapse',['split','shell','interior','exterior','diagram','penrose'].map((v,i)=>option(v,[t('同步对照','Split view'),t('壳层','Shells'),t('内部几何','Interior geometry'),t('外部几何','Exterior geometry'),t('时空图','Spacetime'),t('彭罗斯图','Penrose')][i])).join(''))+btn('initial',t('初始','Initial'))+btn('birth',t('视界形成','Horizon formation'))+btn('surface',t('表面穿越','Surface crossing'))+btn('dustPlay','▶ / Ⅱ')+'</div><div class="ss-collapse"></div><label>η<input type="range" name="eta" min="0" step="any"></label><p>'+t('金色实线为物质表面，红实线为事件视界，紫虚线为边缘俘获球，灰点线为 2m 参考球。蓝虚线为入射光，青实线为出射光。','Gold solid: surface. Red solid: event horizon. Violet dashed: marginal sphere. Gray dotted: 2m reference. Blue dashed: ingoing light. Teal solid: outgoing light.')+'</p><pre data-dust-read></pre></div></section><aside class="ss-side"><p role="alert"></p><details open data-settings><summary>'+t('质量与实验条件','Mass and initial conditions')+'</summary>'+label(t('黑洞质量','Black hole mass'),num('mass',scale().m))+sel('unit',option('metres','GM/c² (m)')+option('solar','M☉')+option('kg','kg'))+label(t('保持','Hold'),sel('fix',option('normalized','r/m')+option('physical','r (m)')))+btn('mass',t('应用质量','Apply mass'))+'<pre data-scale></pre><div data-cross-input>'+label(t('起始半径','Start r/m'),num('start',s.start))+label('r/m',num('radius',s.r))+btn('jump',t('选取半径','Select radius'))+'</div><div data-dust-input>'+label('R₀/m',num('R0',s.R0))+btn('R0',t('更新恒星','Update star'))+'</div>'+label('SI','<input type="checkbox" name="si">')+label(t('视界标记','Horizon markers'),'<input type="checkbox" name="markers">')+'</details><details open data-inspect><summary>'+t('当前事件','Selected event')+'</summary><pre data-event></pre></details><div data-cross-math><details data-precision><summary>'+t('数值精度与收敛','Numerical diagnostics and convergence')+'</summary>'+sel('mode',option('interactive',t('交互','Interactive'))+option('high',t('高精度','High precision'))+option('verification',t('独立验证','Verification')))+'<pre data-diag></pre>'+label(t('收敛步长','Convergence step'),sel('refine',[1,2,4,8].map(k=>option(k,k===1?'h':'h/'+k)).join('')))+'<div data-study></div></details><details data-trace><summary>'+t('展开计算过程','Show calculation')+'</summary>'+sel('kind',Object.entries(names).map(([k,v])=>option(k,t(...v))).join(''))+sel('chart',option('auto',t('自动坐标','Auto chart'))+option('static','Schwarzschild')+option('ef','EF'))+'<div data-indices></div><pre data-expanded></pre>'+btn('copy',t('复制计算结果','Copy trace'))+'</details></div></aside></div></main>';
    if(brand)$('.ss-lab header b').replaceChildren(brand);
    if(directory)$('.ss-lab header b').after(directory);
    field('fix').value=s.fix;field('mode').value=s.mode;field('kind').value=traceKind;field('chart').value=traceChart;
    field('refine').value=measure/8;
    field('collapse').value=s.collapse;field('si').checked=s.si;field('markers').checked=s.markers;
    render();buildGallery();nextImage();
  }
  function buildGallery(){
    $('.ss-gallery').innerHTML=s.radii.map(r=>'<button data-radius="'+r+'" aria-pressed="'+(r===s.r)+'"><canvas></canvas>'+'r/m = '+number(r)+'</button>').join('');
    for(const b of root.querySelectorAll('[data-radius]'))paint(b.querySelector('canvas'),+b.dataset.radius);
  }
  function paint(canvas,r){
    const img=cache.get(r);if(!img)return false;
    canvas.width=img.width;canvas.height=img.height;canvas.getContext('2d').putImageData(new ImageData(img.pixels,img.width,img.height),0,0);return true;
  }
  function sky(){
    const ready=paint($('[data-sky]'),s.r);
    if(!ready)$('[data-sky]').getContext('2d').clearRect(0,0,$('[data-sky]').width,$('[data-sky]').height);
    const img=cache.get(s.r);
    $('[data-ray]').textContent=ready?'r/m = '+number(s.r)+'   g = νobs/νsrc ∈ '+(img.shift??[]).map(number).join(' … ')+'\n'+t('方向采样：来自光源 / 无对应光源 / 未解','Angular samples: sourced / no source / unresolved')+'  '+Object.values(img.counts).join(' / '):t('正在追踪过去零测地线…','Tracing past null geodesics…');
    const pinned=$('[data-pinned]');pinned.hidden=s.compare===null;
    if(!pinned.hidden){paint(pinned.querySelector('canvas'),s.compare);pinned.querySelector('output').textContent=t('对照','Comparison')+'  r/m = '+s.compare;}
  }
  function nextImage(){
    if(pending!=null||s.tab!=='cross')return;
    const r=[s.r,s.compare,...s.radii].find(r=>r!=null&&!cache.has(r));if(r==null)return;
    if(!worker){
      worker=new Worker(new URL('../schwarzschild/sky.worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{pending=null;if(data.error){error(data.error);return;}
        if(cache.size>48){for(const key of cache.keys())if(![s.r,s.compare,...s.radii].includes(key)){cache.delete(key);break;}}
        cache.set(data.r,data);sky();const b=root.querySelector('[data-radius="'+data.r+'"] canvas');if(b)paint(b,data.r);nextImage();};
      worker.onerror=e=>{pending=null;error(e.message);};
    }
    pending=r;worker.postMessage({r,width:400,height:180});
  }
  function error(msg){$('[role=alert]').textContent=msg;}
  function trace(){
    if(!$('[data-trace]').open)return;
    const e=selected(),staticChart=traceChart==='static'||traceChart==='auto'&&e.r>2.00001;
    const out=$('[data-expanded]');
    try{
      const rt=unwrap(schwarzschildRuntime()).inChart(staticChart?'static':'ingoing-ef');
      const u=staticChart?[1/(1-2/e.r),e.u[1],0,0]:e.u;
      const tr=calculationTrace(rt,[staticChart?e.t:e.v,e.r,Math.PI/2,0],traceKind,indices,u,u);
      const matrix=m=>m.map(row=>row.map(number).join('  ')).join('\n');
      out.textContent=[t('1 定义','1 Definition')+'  '+tr.definition,t('2 输入','2 Input')+'  '+tr.chart+'   q = '+tr.q.map(number)+'   m = '+number(scale().m)+' m; G=c=m=1'+(['geodesic','transport'].includes(traceKind)?'   U = '+u.map(number)+(traceKind==='transport'?'   V = U':''):''),t('3 所需分量','3 Components')+'\ng\n'+matrix(tr.g)+'\ng⁻¹\n'+matrix(tr.inverse),t('4 指标展开','4 Index expansion')+'  '+traceKind+'['+indices+']',
        t('5 数值代入','5 Substitution')+'\n'+tr.terms.map(x=>x.label+' = '+number(x.value)).join('\n'),t('6 中间项之和','6 Sum of terms')+'  '+tr.terms.map(x=>number(x.value)).join(' + '),
        t('7 结果','7 Result')+'  '+number(tr.value)+'  [m^'+tr.unitPower+']  Float64',t('8 核验','8 Verification')+'  Δengine = '+number(tr.engine===null?null:tr.value-tr.engine)+(tr.reference!==null?'   ref = '+number(tr.reference)+'   |Δ| = '+number(Math.abs(tr.value-tr.reference)):'')].join('\n\n');
    }catch(err){out.textContent=err.message;}
  }
  function setIndices(){
    const lab=['a','b','c','d'];$('[data-indices]').innerHTML=indices.map((i,j)=>label(lab[j],'<select data-index="'+j+'">'+['t/v','r','θ','φ'].map((a,k)=>'<option value="'+k+'" '+(k===i?'selected':'')+'>'+a+'</option>').join('')+'</select>')).join('');
  }
  function diagnostics(){
    if(!$('[data-precision]').open)return;
    const key=[s.start,s.r,s.mode].join('/');
    if(!benchmarks.has(key)){
      $('[data-diag]').textContent=t('正在独立积分当前事件…','Integrating to the selected event…');
      if(!diagnosticWorker){
        diagnosticWorker=new Worker(new URL('./diagnostics.worker.js',import.meta.url),{type:'module'});
        diagnosticWorker.onmessage=({data})=>{
          diagnosticKey=null;
          if(data.error){error(data.error);return;}
          if(benchmarks.size>=40)benchmarks.clear();benchmarks.set(data.key,data.b);study=data.study;
          if(s.tab==='cross')diagnostics();
        };
        diagnosticWorker.onerror=e=>{diagnosticKey=null;error(e.message);};
      }
      if(!diagnosticKey){
        diagnosticKey=key;diagnosticWorker.postMessage({key,mode:s.mode,n:Math.max(8,Math.ceil(selected().tau/(s.mode==='interactive'?.07:.65))),start:s.start,r:s.r});
      }
      return;
    }
    const b=benchmarks.get(key),d=b.diagnostics;
    $('[data-diag]').textContent=['RK4 ×2 · CPU Float64 · '+(d.adaptive?t('自适应，Richardson 校正','adaptive, Richardson corrected'):t('固定步长','fixed grid')),
      'rtol '+d.relativeTolerance+'   atol '+d.absoluteTolerance.q[0],t('接受 / 拒绝','Accepted / rejected')+'  '+d.acceptedSteps+' / '+d.rejectedSteps,'h min/max  '+(d.stepRange??[]).map(number).join(' / '),
      t('最大局部归一化误差估计','Max normalized local estimate')+'  '+number(d.maxNormalizedError),'max |ΔE| '+number(b.energy)+'   L = 0','max |g(U,U)+1| '+number(d.maxAbsoluteDrift)+'   |g g⁻¹−I| '+number(b.inverse),
      'κ∞(g) = '+number(b.condition)+'   K ('+b.curvatureMethod+') = '+number(b.K)+'   |K/Kref−1| = '+number(Math.abs(b.K*s.r**6/48-1))+'   max |Ric| = '+number(b.ricciMax),
      'r = '+number(b.result)+'   |r−ref| '+number(b.error),'τ ∈ '+b.covered.map(number).join(' … ')+'   '+b.reason].join('\n');
    const rows=study;
    $('[data-study]').innerHTML='<p>'+t('独立算例：从 6m 落到 3m 的解析固有时刻。','Independent case: analytic proper time for infall from 6m to 3m.')+'</p><table><tr><th>h</th><th>r (ref 3)</th><th>|Δ|</th><th>|Δ|/3</th><th>p</th></tr>'+rows.map((b,i)=>'<tr style="color:'+(measure===b.n?'#ffe1a0':'inherit')+'"><td>'+number(b.stepSize)+'</td><td>'+b.result.toPrecision(12)+'</td><td>'+b.error.toExponential(2)+'</td><td>'+b.relative.toExponential(2)+'</td><td>'+ (b.order===null?'—':b.order.toFixed(3))+'</td></tr>').join('')+'</table><small>'+t('局部估计用于选择步长。误差接近舍入极限时不报告阶数。','Local estimates control step size. Order is omitted near the roundoff floor.')+'</small>';
  }
  let study;
  function render(){
    const dust=s.tab==='dust',m=scale();
    $('[data-cross]').hidden=dust;$('[data-cross-input]').hidden=dust;$('[data-cross-math]').hidden=dust;$('[data-dust]').hidden=!dust;$('[data-dust-input]').hidden=!dust;
    $('.ss-lab h1').textContent=dust?t('奥本海默–斯奈德尘埃球坍缩','Oppenheimer–Snyder dust collapse'):t('穿越史瓦西未来视界','Crossing the Schwarzschild horizon');
    for(const v of ['dust','cross'])$('[data-do='+v+']').setAttribute('aria-pressed',s.tab===v);
    $('[data-scale]').textContent='M = '+number(m.solar)+' M☉ = '+number(m.kg)+' kg\nm = '+number(m.m)+' m    tM = '+number(m.seconds)+' s\nrH / rph / rISCO (m) = '+[m.horizon,m.photon,m.isco].map(number).join(' / ');
    if(dust){
      const b=ball(),v=b.at(s.eta),j=b.matching(s.eta);
      field('eta').max=b.stop;field('eta').value=s.eta;
      $('.ss-collapse').innerHTML=collapsePlots(b,s.eta,s.collapse,t);
      $('[data-event]').textContent='η = '+number(s.eta)+'   τ/tM = '+number(v.tau)+'\na/m = '+number(v.a)+'   R/m = '+number(v.R)+'\nρ m² = '+number(v.rho)+'   p = 0\nKint m⁴ = '+number(v.K)+'   Kext m⁴ = '+number(v.exteriorK)+'\nR_EH/m = '+number(v.horizon)+'   R_marg/m = '+number(v.marginal);
      $('[data-dust-read]').textContent=t('初始均匀尘埃从静止释放。剖面显示面积半径。','Initially homogeneous dust falls from rest. The slice shows areal radii.')+'\n'+(b.formation<0?t('初始切片已与事件视界相交。','The initial slice intersects the event horizon.'):'')+'ηcenter = '+number(b.formation)+'   ηsurface = '+number(b.crossing)+'   ηstop = '+number(b.stop)+' < π\n'+t('边缘俘获球依赖切片，出射光膨胀率为零。','Marginal spheres depend on the slicing and have zero outgoing expansion.')+'   Θ₊ = '+number(v.marginal===null?null:b.at(s.eta,Math.min(b.chi0,v.ahChi)).expansion)+'\n'+t('内外匹配残差','Junction residuals')+'   '+Object.entries(j).map(([k,x])=>k+' '+number(x)).join('  ');
      return;
    }
    const e=selected();field('radius').value=s.r;field('start').value=s.start;
    field('timeline').value=Math.round(1000*e.tau/observerEvent(.55,s.start).tau);
    $('.ss-charts').innerHTML=diagrams(e,s.start,m,s.si,s.markers);
    $('[data-event]').textContent='E = '+number(e.E)+'   L = 0   g(U,U) = '+number(e.norm)+'\nr/m = '+number(e.r)+'   r = '+number(e.r*m.m)+' m\nτ/tM = '+number(e.tau)+'   v/m = '+number(e.v)+'   t/m = '+(e.t===null?t('静态坐标边界','static chart boundary'):number(e.t))+'\nU(EF) = '+e.u.map(number)+'\n'+t('径向外向标架','Outward tetrad vector')+' = '+e.outward.map(number)+'\nK = '+number(48/e.r**6/m.m**4)+' m⁻⁴\n'+t('白点为当前事件。H 是事件视界（2m），ph 是光子球（3m），ISCO 是最内稳定圆轨道（6m）。阴影取决于观察者接收光的方向。τ 属于这位观察者。光源为 60m 的静止发光球壳。黑暗方向未接收到所设光源，紫色方向未解，包括临界光线和绕行预算耗尽。','White marks the selected event. H is the event horizon (2m), ph the photon sphere (3m), and ISCO the innermost stable circular orbit (6m). The optical shadow depends on the ray direction. τ belongs to this observer. The static emitting shell is at 60m. Dark directions miss that source. Purple marks unresolved critical or winding-limited rays.');
    sky();nextImage();setIndices();
    const traceKey=[s.r,s.start,m.m,traceKind,traceChart,...indices].join('/');
    if(traceVersion!==traceKey){clearTimeout(traceTimer);traceVersion=traceKey;
      if($('[data-trace]').open){$('[data-expanded]').textContent=t('正在更新…','Updating…');traceTimer=setTimeout(trace,190);}}
    diagnostics();
    for(const b of root.querySelectorAll('[data-radius]'))b.setAttribute('aria-pressed',+b.dataset.radius===s.r);
  }
  function pick(r,add=false){
    if(!Number.isFinite(r)||r<.55||r>s.start)throw RangeError('0.55 ≤ r/m ≤ r₀/m');
    s.r=r;if(add&&!s.radii.includes(r)){s.radii=[...s.radii,r].sort((a,b)=>b-a);buildGallery();}render();
  }
  function stop(){clearInterval(running);running=null;}
  function timePick(frac){const r=(s.start**1.5-frac*(s.start**1.5-.55**1.5))**(2/3);pick(Math.min(s.start,Math.max(.55,r)));}
  root.addEventListener('click',async ev=>{
    const b=ev.target.closest('button');if(!b)return;
    const action=b.dataset.do;
    try{
      error('');
      if(b.hasAttribute('data-action')){if(b.dataset.action==='language'){language.set(language.get()==='en'?'zh':'en');shell();}return;}
      if(b.dataset.radius){stop();pick(+b.dataset.radius);return;}
      if(!action)return;
      if(action==='play'||action==='dustPlay'){if(running){stop();return;}
        if(action==='play'&&s.r<=.551)pick(s.start);if(action==='dustPlay'&&s.eta>=ball().stop)s.eta=0;
        running=setInterval(()=>{if(s.tab==='dust'){s.eta=Math.min(ball().stop,s.eta+.023);render();if(s.eta>=ball().stop)stop();}
          else{const frac=Math.min(1,+field('timeline').value/1000+.012);timePick(frac);if(frac===1)stop();}},160);return;}
      stop();
      if(action==='cross'||action==='dust'){s.tab=action;render();return;}
      if(action==='mass'){
        const old=scale(),m=massScale(field('mass').valueAsNumber,field('unit').value);
        const ratio=old.m/m.m;
        const fixed=s.fix==='physical';
        const r=fixed&&s.tab==='cross'?s.r*ratio:s.r;
        const R0=fixed&&s.tab==='dust'?dustBall(s.R0*ratio).R0:s.R0;
        if(r<.55||r>s.start)throw RangeError(t('固定距离超出当前世界线。请调整起始半径或选择固定 r/m。','Fixed radius falls outside this worldline. Adjust the start or hold r/m.'));
        s.R0=R0;s.eta=Math.min(s.eta,ball().stop);field('R0').value=R0;
        blackHoleMass.setMetres(m.m);pick(r,true);
      }else if(action==='jump'){
        const start=field('start').valueAsNumber,r=field('radius').valueAsNumber;
        if(!(start>=3&&start<60&&r>=.55&&r<=start))throw RangeError('3 ≤ r₀/m < 60; 0.55 ≤ r/m ≤ r₀/m');
        s.start=start;s.radii=[...new Set([start,...skyRadii,...s.radii])].filter(x=>x<=start).sort((a,b)=>b-a);if(s.compare>start)s.compare=null;pick(r,true);buildGallery();
      }else if(action==='R0'){const b= dustBall(field('R0').valueAsNumber);s.R0=b.R0;s.eta=0;render();}
      else if(['initial','birth','surface'].includes(action)){const b=ball();s.eta={initial:0,birth:Math.max(0,b.formation),surface:b.crossing}[action];render();}
      else if(action==='horizon')pick(2);
      else if(action==='next'||action==='prev'){const rs=action==='next'?s.radii:s.radii.toReversed();pick(rs.find(r=>action==='next'?r<s.r:r>s.r)??s.r);}
      else if(action==='compare'){s.compare=s.compare===null?s.r:null;render();}
      else if(action==='copy'){await navigator.clipboard.writeText($('[data-expanded]').textContent);}
    }catch(err){error(err.message);}
  },on);
  root.addEventListener('input',ev=>{if(ev.target.name==='timeline'){stop();timePick(+ev.target.value/1000);}if(ev.target.name==='eta'){stop();s.eta=+ev.target.value;render();}},on);
  root.addEventListener('change',ev=>{
    const el=ev.target,k=el.name;
    if(k==='unit'){field('mass').value=scale()[{metres:'m',kg:'kg',solar:'solar'}[el.value]];return;}
    if(k==='fix'){s.fix=el.value;return;}
    if(k==='kind'){traceKind=el.value;indices=({christoffel:[1,0,0],riemann:[1,0,1,0]})[traceKind]??Array(traceRanks[traceKind]).fill(0);}
    else if(k==='chart')traceChart=el.value;else if(el.dataset.index!=null)indices[+el.dataset.index]=+el.value;
    else if(k==='mode')s.mode=el.value;else if(k==='refine')measure=8*Number(el.value);
    else if(k==='collapse')s.collapse=el.value;else if(k==='markers'||k==='si')s[k]=el.checked;else return;
    render();
  },on);
  root.addEventListener('toggle',ev=>{if(ev.target.open&&ev.target.matches('[data-precision]'))diagnostics();if(ev.target.open&&ev.target.matches('[data-trace]'))trace();},{...on,capture:true});
  shell();
  return {dispose(){stop();clearTimeout(traceTimer);diagnosticWorker?.terminate();worker?.terminate();abort.abort();cache.clear();benchmarks.clear();}};
}
