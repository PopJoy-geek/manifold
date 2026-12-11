import '../tensorCalculator/style.css';
import {presets,findCase} from '../../math/hydrodynamics/presets.js';
import {fluid} from '../../math/hydrodynamics/fluid.js';
import {geometry} from '../../math/hydrodynamics/geometry.js';
import {michel} from '../../math/hydrodynamics/initial.js';
import {exactFrame,position,num,drawField,values,chart} from './plots.js';
import waveRuns from '../../data/hydrodynamics/wave-dgsem.json';
import waveRunURL from '../../data/hydrodynamics/wave-dgsem.json?url';
import {theory} from './theory.js';
export const createSession=()=>({id:'wave',grid:24,field:'ρ',mode:'educational',mapping:'grid',overlays:false,arrows:false,compare:false,custom:{}});
const tabs={foundations:['理论基础','Foundations'],geometries:['几何背景','Geometries'],methods:['数值方法','Methods'],experiments:['论文算例','Experiments'],benchmarks:['基准比较','Benchmarks'],simulation:['交互演化','Simulation']};
const option=(id,label)=>'<option value="'+id+'">'+label+'</option>';
const canvas=(name,h=390)=>'<canvas aria-label="'+name+'" class="hydro-field" width="660" height="'+h+'"></canvas>';
const array=x=>JSON.stringify(x,(_,v)=>typeof v==='number'?Number(v.toPrecision(7)):v);
function handoff(id,x,y,time,m,a){
 let data;
 if(id==='plane')data={id:'cartesian',q:[time,x,y,0]};
 if(id==='cylinder')data={id:'custom',q:[time,x,y,0],axes:['t','r','z','phi'],params:{},expressions:[['-1','0','0','0'],['0','1','0','0'],['0','0','1','0'],['0','0','0','r^2']]};
 if(id==='schwarzschild')data={id:'ks',params:{m},q:[time,x,y,0]};
 if(id==='kerr')data={id:'kerrKS',params:{m,chi:a/m},q:[time,x,Math.PI/2,y]};
 sessionStorage.setItem('manifold.tensor.event',JSON.stringify(data));
}
export function mount(root,{route,session:s,language}){
 let section=route.model??'experiments',jobs=[],timer,play=false,frames=[],history=[],at=0,point,pointCase=0,lookup=[],set=[],target,seeking=false,waiting=false,error='',token=0;
 const t=(zh,en)=>language.get()==='en'?en:zh,$=q=>root.querySelector(q),ctl=new AbortController(),opts={signal:ctl.signal};
 function preset(){const c=structuredClone(findCase(s.id));if(s.custom[s.id])c.parameters.quadrants=s.custom[s.id];return c;}
 function halt(){token++;clearTimeout(timer);jobs.forEach(w=>w.terminate());jobs=[];play=false;waiting=false;seeking=false;}
 function layout(){
  halt();const c=preset();document.title='MANIFOLD · '+t('相对论流体动力学','Relativistic Hydrodynamics');
  root.innerHTML='<main class="research"><header><a href="#/">MANIFOLD</a><button data-directory aria-label="'+t('目录','Menu')+'">☰</button><a href="#/geometry/tensor-calculator">'+t('张量计算','Tensor calculator')+'</a><button data-language>'+t('English','中文')+'</button></header><h1>'+t('相对论流体动力学','Relativistic Hydrodynamics')+'</h1><nav>'+Object.entries(tabs).map(([k,v])=>'<a href="#/hydrodynamics/'+k+'" aria-current="'+(k===section?'page':'false')+'">'+t(...v)+'</a>').join('')+'</nav><div class="research-cols"><aside data-left></aside><section class="hydro-center"></section><aside data-right></aside></div></main>';
  const side=$('[data-left]'),center=$('.hydro-center');
  if(!['experiments','simulation'].includes(section)){
   center.classList.add('wide');$('[data-right]').hidden=true;theory(center,side,section,c,t,handoff);return;
  }
  const columns=side.parentElement;columns.classList.add('flow-workspace');columns.dataset.mobilePanel='left';
  columns.insertAdjacentHTML('beforeend','<div class="mobile-controls"><button data-panel="left" aria-pressed="true">'+t('实验设置','Experiment setup')+'</button><button data-panel="right" aria-pressed="false">'+t('点检查器','Point inspector')+'</button></div>');
  side.innerHTML='<h2>'+t('实验设置','Experiment setup')+'</h2><label>'+t('论文算例','Paper case')+'<select data-case>'+presets.map(p=>option(p.id,p.title[language.get()])).join('')+'</select></label><label>'+t('结果来源','Data source')+'<select data-mode>'+option('educational',t('教学有限体积','Educational finite volume'))+(['wave','michel'].includes(c.id)?option('analytical',t('独立解析解','Independent analytical solution')):'')+option('reference',t('论文参考','Paper reference'))+option('research',t('科研 DGSEM','Research DGSEM'))+'</select></label>';
  $('[data-case]').value=c.id;$('[data-mode]').value=s.mode;
  const desc='<p>'+t(...c.purpose)+'</p><h3>'+t('论文配置','Paper configuration')+'</h3><p>§'+c.paperSection+' · ('+c.equationRefs+') · '+c.figureRefs+'</p><p>'+c.initialCondition[language.get()==='en'?1:0]+'</p><p>'+c.boundaryConditions[language.get()==='en'?1:0]+'</p><pre>Ω = '+array(c.domain)+'\nQ2 · '+c.mesh.join(' × ')+'\nΓ = '+num(c.eos)+'   CFL = '+c.cfl+'\nsOE = '+c.oeStrength.join(', ')+'\nt = '+c.snapshotTimes.join(', ')+'</pre><details><summary>'+t('初始参数','Initial parameters')+'</summary><pre>'+array(c.parameters)+'</pre></details>'+c.referenceAssets.map(url=>'<a target="_blank" rel="noreferrer" href="'+url+'">Fu & Liu · p. '+url.split('page=')[1]+' ↗</a>').join(' · ');
  if(s.mode==='reference'||s.mode==='research'){
   center.innerHTML='<h2>'+c.title[language.get()]+'</h2>'+desc+'<p>'+t('原始参考图见所链接论文页。作者报告原始数据可按要求提供。','See the linked paper page for the original figures. The authors report that data are available on request.')+'</p>'+(['wave','michel'].includes(c.id)?'<a href="#/hydrodynamics/benchmarks">'+t('浏览完整误差表','Browse complete error tables')+' ↗</a>':'');
   $('[data-right]').innerHTML='<h2>'+t('验证范围','Validation scope')+'</h2><p>'+(s.mode==='research'?t('离线平面周期 Q2 算例可运行。完整曲率背景的配对通量与源项、全部高分辨率复现仍待验证。','The offline planar periodic Q2 case is runnable. Matched flux–source terms on curved backgrounds and full-resolution reproductions remain outstanding.'):t('论文图片没有逐点原始量。请切换至教学演化读取独立计算的网格值。','Published figures contain no accessible pointwise state. Switch to educational evolution to inspect independently calculated cells.'))+'</p>';
   if(s.mode==='research'&&c.id==='wave'){
     center.insertAdjacentHTML('beforeend','<h3>'+t('独立运行 · 表 2 的全部网格','Independent runs · all Table 2 grids')+'</h3><table><tr><th>sOE</th><th>N</th><th>E₁</th><th>E₂</th><th>E∞</th><th>ΔM</th></tr>'+waveRuns.map(r=>'<tr><td>'+r.sOE+'</td><td>'+r.mesh+'</td>'+[...r.error,r.massChange].map(x=>'<td>'+num(x)+'</td>').join('')+'</tr>').join('')+'</table><a download="wave-dgsem.json" href="'+waveRunURL+'">'+t('下载完整运行记录','Download full run records')+'</a><pre>node scripts/verify-hydrodynamics-benchmarks.mjs 16,32,64,128 0.02</pre>');
   }
   return;
  }
  const fields=['ρ','ln ρ','p','v₁','v₂','L','Mach','cₛ','η','q(U)'];if(c.geometryId==='kerr')fields.push('log₁₀(ρ/ρ∞)');if(c.id==='wave'||c.id==='michel')fields.push('|Δρ|');if(c.id==='jet')fields.push('Sρ');if(c.parameters.bubble)fields.push('ω');
  if(!fields.includes(s.field))s.field='ρ';
  const comparison=c.parameters.bubble?t('轻、重气泡并排','Compare light and heavy'):c.geometryId==='kerr'?t('四种自旋同步','Compare four spins'):['michel','wave'].includes(c.id)&&s.mode==='educational'?t('并排显示解析解','Compare analytical field'):null;
  side.insertAdjacentHTML('beforeend','<label>'+t('教学网格基准大小','Educational grid size')+'<select data-grid>'+[12,24,40,64].map(n=>option(n,n)).join('')+'</select></label><label>'+t('显示物理量','Field')+'<select data-field>'+fields.map(v=>option(v,v)).join('')+'</select></label><label>'+t('坐标视图','View')+'<select data-map>'+option('grid',c.coordinateSystem)+(c.geometryId==='kerr'?option('ks','KS (x,y)')+option('bl','BL (x,y)'):c.geometryId==='schwarzschild'?option('meridian','(x,z)'):c.id==='jet'?option('mirror',t('对称镜像','Axis mirror')):'')+'</select></label><label><input type="checkbox" data-contour> '+t('等高线','Contours')+'</label><label><input type="checkbox" data-arrows> '+t('局部速度分量（网格视图）','Local velocity components (grid view)')+'</label>'+(comparison?'<label><input type="checkbox" data-compare> '+comparison+'</label>':'')+(c.parameters.quadrants?'<details><summary>'+t('编辑四象限','Edit quadrants')+'</summary><p>(ρ, v₁, v₂, p) · UR, UL, LL, LR</p><textarea data-quad></textarea><button data-apply>'+t('应用并重置','Apply and reset')+'</button></details>':'')+desc);
  $('[data-grid]').value=s.grid;$('[data-field]').value=s.field;$('[data-map]').value=s.mapping;if(!$('[data-map]').value)s.mapping=$('[data-map]').value='grid';
  $('[data-contour]').checked=s.overlays;$('[data-arrows]').checked=s.arrows;if($('[data-compare]'))$('[data-compare]').checked=s.compare;if($('[data-quad]'))$('[data-quad]').value=JSON.stringify(c.parameters.quadrants);
  center.innerHTML='<h2>'+c.title[language.get()]+'</h2><div data-figures></div><div class="toolbar"><button class="primary" data-play></button><button data-step>'+t('单步','Step')+'</button><button data-reset>'+t('重置','Reset')+'</button><label>× <select data-speed>'+[1,2,4].map(v=>option(v,v)).join('')+'</select></label><button data-export>'+t('导出数据','Export data')+'</button></div><label data-time-label></label><input data-time aria-label="'+t('时间帧','Time frame')+'" type="range" min="0" max="0" value="0"><output role="status"></output><h3>'+t('沿选中网格行的剖面','Profile along the selected row')+'</h3>'+canvas('profile',160)+'<div data-history></div>';
  if(s.mode==='educational'){
    const times=s.compare&&c.parameters.bubble?[90,100,180,200,270,300,360,400,450]:c.snapshotTimes;
    const bar=$('.toolbar');bar.insertAdjacentHTML('afterend','<div class="toolbar"><label>'+t('目标时刻','Target time')+'<select data-snapshot>'+times.map(v=>option(v,'t = '+v)).join('')+'</select></label><button data-seek>'+t('计算至此时刻','Evolve to this time')+'</button></div>');
  }
  start();
 }
 function start(stopAt=null){
  halt();error='';frames=[];history=[];at=0;point=null;pointCase=0;const c=preset();target=stopAt??c.finalTime;
  set=s.compare&&c.geometryId==='kerr'?presets.filter(v=>v.geometryId==='kerr'):s.compare&&c.parameters.bubble?['light','heavy'].map(findCase):[c];
  target=Math.min(target,...set.map(v=>v.finalTime));
  const nx=s.grid,ny=c.id==='jet'?Math.min(128,3*nx):c.parameters.bubble?Math.max(4,Math.round(nx*90/325)):c.id==='michel'?Math.max(4,Math.round(nx/4)):nx;
  if(s.mode==='analytical'){accept([exactFrame(c,nx,ny,0)]);return;}
  seeking=stopAt!==null;play=seeking;const generation=token;let pending=Array(set.length).fill(null);
  jobs=set.map((conf,i)=>{const job=new Worker(new URL('./simulation.worker.js',import.meta.url),{type:'module'});
   const fail=message=>{if(generation===token){halt();error=message;status();}};
   job.onerror=e=>fail(e.message);job.onmessage=({data})=>{if(generation!==token)return;if(data.error){fail(data.error);return;}pending[i]=data.frame;
    if(pending.every(Boolean)){
      // Independent solvers may take different CFL steps. Finish each to the same requested time before drawing.
      if(set.length>1&&goal!=null&&pending.some(f=>f.t<goal)){
        pending.forEach((f,k)=>{if(f&&f.t<goal){pending[k]=null;jobs[k].postMessage({type:'advance',target:goal,count:3});}});return;
      }
      const done=pending;pending=Array(set.length).fill(null);accept(done);
    }};
   job.postMessage({type:'init',preset:conf,nx,ny});return job;
  });goal=null;waiting=true;status();
 }
 let goal=null;
 function accept(done){
  waiting=false;frames.push(done);if(frames.length>64)frames.shift();at=frames.length-1;
  if(done[0].stats){history.push([done[0].t,done[0].stats.mass,done[0].stats.entropy]);if(history.length>2048)history=history.filter((_,i)=>i%2===0);}
  if(point===null)point=Math.floor(done[0].ny/2)*done[0].nx+Math.floor(done[0].nx/2);
  if(done[0].t>=target){play=false;seeking=false;}paint();if(play)timer=setTimeout(advance,35);
 }
 function advance(){
  if(waiting||error||!frames.length)return;
  const f=frames.at(-1)[0],count=seeking?16:+$('[data-speed]').value;
  if(f.t>=target){play=false;status();return;}
  if(s.mode==='analytical'){accept([exactFrame(set[0],f.nx,f.ny,Math.min(target,f.t+target*count/100))]);return;}
  waiting=true;goal=set.length===1?target:Math.min(target,f.t+count*Math.min(...set.map(c=>(c.domain[0][1]-c.domain[0][0])/f.nx))*.1);
  jobs.forEach(w=>w.postMessage({type:'advance',target:goal,count}));status();
 }
 function status(){
  if(!$('output'))return;const f=frames[at]?.[0];
  if($('[data-seek]'))$('[data-seek]').disabled=waiting||!!error;
  $('[data-play]').textContent=play?t('暂停','Pause'):t('播放','Play');$('[data-step]').disabled=waiting||!f||!!error;
  $('output').textContent=error||(f?(s.mode==='analytical'?t('解析解','Analytical'):f.method)+' · '+f.nx+' × '+f.ny+' · t = '+num(f.t)+(s.mode==='educational'?' · Δt = '+num(f.dt)+' · CFL '+f.cfl+' · retries '+f.rejections:''):(t('正在初始化…','Initializing…')));
 }
 function paint(){
  if(!frames.length)return;const done=frames[at],figs=done.map((f,i)=>({f,c:set[i],title:set[i].title[language.get()]})),first=done[0];
  if(s.compare&&set.length===1&&['wave','michel'].includes(set[0].id)&&s.mode==='educational')figs.push({c:set[0],f:exactFrame(set[0],first.nx,first.ny,first.t),title:t('解析解','Analytical')});
  const group=$('[data-figures]');group.className=figs.length>1?'hydro-comparison':'';group.innerHTML=figs.map((v,i)=>'<figure data-index="'+i+'">'+canvas(v.title)+'<figcaption>'+v.title+' · '+(v.f.method==='Analytical'?t('解析解','Analytical'):'FV')+' · t = '+num(v.f.t)+' · c = G = 1</figcaption></figure>').join('');
  const scalarFields=figs.map(({c,f})=>values(c,f,s.field));
  const range=[Math.min(...scalarFields.map(v=>Math.min(...v))),Math.max(...scalarFields.map(v=>Math.max(...v)))];
  lookup=figs.map(({c,f},i)=>drawField(group.children[i].querySelector('canvas'),c,f,{field:s.field,data:scalarFields[i],range,mapping:s.mapping,contours:s.overlays,vectors:s.arrows,point:i===pointCase?point:null}));
  if(pointCase>=figs.length)pointCase=0;
  const {c,f}=figs[pointCase],p=f.P[point],i=point%f.nx,j=Math.floor(point/f.nx),[x,y]=position(c,f.nx,f.ny,i+.5,j+.5),g=geometry(c.geometryId,x,y,c.parameters.M??1,c.parameters.a??0),v=fluid(p,c.eos);
  const BH=['kerr','schwarzschild'].includes(c.geometryId),a=c.parameters.a??0,m=c.parameters.M??1;
  const inspector=$('[data-right]');inspector.innerHTML='<h2>'+t('流场点检查器','Flow inspector')+'</h2><p>'+t('点击色块读取单元中心状态。箭头表示正交标架中的速度分量。','Click a cell to inspect its center. Arrows show local orthonormal velocity components.')+'</p><pre>'+c.coordinateSystem+' = '+array([x,y])+'\nρ = '+num(p[0])+'   p = '+num(p[3])+'\nv̂ = '+array(p.slice(1,3))+'\nL = '+num(v.L)+'   Mach = '+num(v.mach)+'\ncₛ = '+num(v.cs)+'   h = '+num(v.h)+'\nÛ = '+array(v.U)+'\nη = '+num(v.eta)+'   q(Û) = '+num(v.margin)+'\ng = '+array(g.metric)+'\nA = '+array(g.A)+'\nC = '+array(g.C)+'\nχ = '+num(g.chi)+(BH?'\nr± = '+array([m+Math.sqrt(m*m-a*a),m-Math.sqrt(m*m-a*a)])+'\nr excision = '+c.domain[0][0]:'')+'</pre><a data-tensor href="#/geometry/tensor-calculator">'+t('此事件的张量推导','Tensor derivation at this event')+' ↗</a>';
  $('[data-tensor]').onclick=()=>handoff(c.geometryId,x,y,f.t,m,a);
  inspector.insertAdjacentHTML('beforeend','<details><summary>'+t('这些量是什么意思？','What do these quantities mean?')+'</summary><p>'+t('ρ 和 p 是与流体一起运动时测得的密度、压强。v̂ 是局部正交标架中的速度，L 衡量相对论时间膨胀。cₛ 是声速，Mach 比较流速与声速的固有速度。','Density ρ and pressure p are measured in the fluid rest frame. The local orthonormal velocity determines time dilation L. The Mach number compares proper flow speed with proper sound speed.')+'</p><p>'+t('Û 储存质量、两个动量分量和总能量。q>0 与 D>0 表示可以恢复物理流体状态。χ 把坐标面积换成物理体积；A 和 C 把局部通量投影到坐标方向。','Û contains mass, both momentum components and total energy. Positive q and D permit physical primitive recovery. χ converts coordinate area to volume. A and C project local fluxes into coordinate directions.')+'</p></details>');
  if(f.stats)inspector.insertAdjacentHTML('beforeend','<h3>'+t('全域诊断','Domain diagnostics')+'</h3><pre>'+Object.entries(f.stats).map(([k,v])=>k+' = '+num(v)).join('\n')+(f.errors?'\nE₁, E₂, E∞ = '+array(f.errors):'')+'</pre>');
  if(c.id==='michel'){const z=michel(x);inspector.insertAdjacentHTML('beforeend','<p>4πr²ρ(−uʳ) = '+num(z.flux)+' · B = '+num(z.bernoulli)+' · r sonic = 8M</p>');}
  if(BH)inspector.insertAdjacentHTML('beforeend','<small>'+t('虚线标出外视界，点线标出切除边界。BL 视图只画完全位于外视界以外的网格单元。','Dashes mark the horizon and dots the excision boundary. BL displays only cells entirely exterior to the outer horizon.')+'</small>');
  if(s.field==='Sρ')inspector.insertAdjacentHTML('beforeend','<p>Sρ = exp(−10|∇ lnρ|/140) · '+t('内部中心差分，边缘单边差分','Centered interior differences, one-sided edges')+'</p>');
  chart($('.hydro-center > canvas'),[{points:lookup[pointCase].data.slice(j*f.nx,(j+1)*f.nx).map((v,k)=>[position(c,f.nx,f.ny,k+.5,j+.5)[0],v]),color:'#6bd9b8'}],c.coordinateSystem.split(',')[0],s.field);
  const hist=$('[data-history]');if(history.length>=2){hist.innerHTML='<h3>'+t('质量与熵的变化（相对首帧的差）','Mass and entropy change from initial frame')+'</h3>'+canvas('mass and entropy change',140);chart(hist.querySelector('canvas'),[1,2].map((k,i)=>({color:i?'#f2be6d':'#6bd9b8',points:history.filter(row=>row[0]<=first.t).map(row=>[row[0],row[k]-history[0][k]])})),'t','ΔM · Δη');}else hist.replaceChildren();
  $('[data-time-label]').textContent=s.mode==='analytical'?t('解析时间','Analytical time'):t('浏览已计算帧','Browse computed frames');$('[data-time]').max=s.mode==='analytical'?100:frames.length-1;$('[data-time]').value=s.mode==='analytical'?Math.round(100*f.t/target):at;status();
 }
 root.addEventListener('change',e=>{const el=e.target;
  if(el.matches('[data-case]')){s.id=el.value;s.compare=false;s.mapping='grid';if(s.mode==='analytical'&&!['wave','michel'].includes(s.id))s.mode='educational';layout();}
  else if(el.matches('[data-mode]')){s.mode=el.value;layout();}
  else if(el.matches('[data-grid]')){s.grid=+el.value;start();}
  else if(el.matches('[data-compare]')){s.compare=el.checked;start();}
  else if(el.matches('[data-field],[data-map],[data-contour],[data-arrows]')){s.field=$('[data-field]').value;s.mapping=$('[data-map]').value;s.overlays=$('[data-contour]').checked;s.arrows=$('[data-arrows]').checked;paint();}
 },opts);
 root.addEventListener('input',e=>{if(!e.target.matches('[data-time]')||!frames.length)return;play=false;clearTimeout(timer);
  if(s.mode==='analytical'){const f=frames[at][0];accept([exactFrame(set[0],f.nx,f.ny,+e.target.value*target/100)]);}else{at=+e.target.value;paint();}
 },opts);
 root.addEventListener('click',e=>{
  const el=e.target;
  if(el.dataset.panel){$('.flow-workspace').dataset.mobilePanel=el.dataset.panel;root.querySelectorAll('[data-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));return;}
  if(el.closest('[data-language]')){language.set(language.get()==='en'?'zh':'en');layout();return;}
  if(el.matches('figure canvas')){const i=+el.closest('figure').dataset.index,b=el.getBoundingClientRect(),k=lookup[i].pick((e.clientX-b.left)*el.width/b.width,(e.clientY-b.top)*el.height/b.height);if(k!==null){pointCase=i;point=k;paint();}return;}
  if(el.matches('[data-reset]'))start();
  if(el.matches('[data-seek]')){
    const time=Number($('[data-snapshot]').value),f=frames.at(-1)?.[0];
    if(!f||f.t>time){start(time);return;}
    target=time;seeking=true;play=true;clearTimeout(timer);advance();
  }
  if(el.matches('[data-step]')){if(frames.at(-1)?.[0].t>=target)target=Math.min(...set.map(v=>v.finalTime));seeking=false;play=false;clearTimeout(timer);advance();}
  if(el.matches('[data-play]')&&!error){if(frames.at(-1)?.[0].t>=target)target=Math.min(...set.map(v=>v.finalTime));seeking=false;play=!play;clearTimeout(timer);if(play)advance();status();}
  if(el.matches('[data-apply]'))try{const q=JSON.parse($('[data-quad]').value);if(!Array.isArray(q)||q.length!==4||q.some(p=>!Array.isArray(p)||p.length!==4))throw Error('4 × (ρ,v₁,v₂,p)');q.forEach(p=>fluid(p,preset().eos));s.custom[s.id]=q;layout();}catch(e){$('output').textContent=e.message;}
  if(el.matches('[data-export]')&&frames.length){
   const blob=new Blob([JSON.stringify({source:s.mode,presets:set,frames:frames[at],cellOrder:'x fastest; primitive = [rho,v1,v2,p]'})],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='manifold-'+s.id+'-'+s.mode+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
 },opts);
 layout();return {updateRoute(next){section=next.model;layout();},dispose(){halt();ctl.abort();}};
}
