import katex from 'katex';
import 'katex/dist/katex.min.css';
import './style.css';
import {models,initial} from './models.js';
import {metricExpression} from './metricExpressions.js';
import {lessons} from './comparisons.js';
import {stages,dependencies,meaning} from './stages.js';
import {determinant} from '../../math/matrix.js';
export const createSession=()=>({config:initial(),stage:'einstein',indices:[0,0]});
const fmt=x=>Number(x.toPrecision(9)).toString();
const math=s=>katex.renderToString(s,{throwOnError:false,output:'htmlAndMathml'});
const at=(d,k,idx)=>idx.reduce((x,i)=>x[i],d[k]);
const mat=m=>math('\\begin{pmatrix}'+m.map(row=>row.map(fmt).join('&')).join('\\\\')+'\\end{pmatrix}');
function inputContext(){
  try{const data=JSON.parse(sessionStorage.getItem('manifold.tensor.event'));sessionStorage.removeItem('manifold.tensor.event');return data;}catch{return null;}
}
export function mount(root,{session:s,language,embedded=false}){
  const handoff=!embedded&&inputContext();
  if(handoff&&Object.hasOwn(models,handoff.id))s.config={...initial(handoff.id),...handoff};
  const ctl=new AbortController(),opts={signal:ctl.signal},t=(a,b)=>language.get()==='en'?b:a;
  let debounce,revision=0,eventKey='',openStages=new Set(),lessonWorker,lessonResults,worker,traceWorker,last,config,busy=false,expand=false,nonzero=false,formulas=true;
  const $=q=>root.querySelector(q);
  let concealTerms=false,hideValues=false;const cache=new Map();
  function layout(){
    if(embedded){
      root.innerHTML='<div class="geometry-derivation"><output role="status"></output><label><input type="checkbox" data-detail> '+t('研究视图 · 逐项追溯','Research view · trace components')+'</label><div data-controls hidden></div><div data-chain></div><section data-inspector hidden></section></div>';
      draw();return;
    }
    root.innerHTML='<main class="research"><header><a href="#/">MANIFOLD</a><button data-directory aria-label="Menu / 目录">☰</button><a data-fluid href="#/hydrodynamics">'+t('流体动力学','Hydrodynamics')+'</a><button data-language>'+t('English','中文')+'</button></header><h1>'+t('度规与爱因斯坦张量实验室','Metric & Einstein Tensor Laboratory')+'</h1><div class="research-cols"><aside><h2>'+t('度规配置','Metric configuration')+'</h2><label>'+t('模型与坐标图','Model and chart')+'<select name="model"></select></label><form><div data-config></div><label>Λ <input name="lambda" type="number" step="any"></label><label>'+t('相对差分步长','Relative difference step')+' <input name="h" type="number" step="any"></label><button type="submit">'+t('重新计算','Calculate')+'</button> <button type="button" data-reset>'+t('重置','Reset')+'</button></form><button data-cancel>'+t('取消计算','Cancel calculation')+'</button><details><summary>'+t('对比实验','Comparison experiments')+'</summary><select data-lesson>'+lessons.map((v,i)=>'<option value="'+i+'">'+t(...v.title)+'</option>').join('')+'</select><button data-compare>'+t('比较','Compare')+'</button><div data-comparison></div></details><output role="status"></output></aside><section><h2>'+t('推导过程','Derivation pipeline')+'</h2><div data-controls></div><div data-chain></div></section><aside><h2>'+t('分量检查器','Component inspector')+'</h2><div data-inspector></div></aside></div></main>';
    const select=$('[name=model]');for(const [id,m] of Object.entries(models))select.add(new Option(t(...m.title),id));select.value=s.config.id;
    $('form').addEventListener('submit',e=>{e.preventDefault();apply();});
    fields();draw();
  }
  function fields(){
    const c=s.config,custom=c.id==='custom',el=$('[data-config]');el.replaceChildren();
    function add(name,label,val,multi=false){const l=document.createElement('label'),a=document.createElement(multi?'textarea':'input');a.name=name;a.value=val;l.append(label,a);el.append(l);}
    if(custom){add('axes',t('坐标名（逗号分隔）','Coordinate names (comma separated)'),c.axes.join(','));add('expr',t('2–4 维矩阵表达式 · JSON','2–4D matrix expressions · JSON'),JSON.stringify(c.expressions),true);}
    add('q',t('坐标','Coordinates')+' ('+c.axes.join(', ')+')',c.q.join(', '));
    if(custom)add('params',t('参数 · JSON','Parameters · JSON'),JSON.stringify(c.params));
    else for(const [k,v] of Object.entries(c.params)){
      add('par-'+k,k,v);
      const domain={radius:[.1,5],chi:[-1,1],beta:[-.99,.99],a:c.id==='ellis'?[.1,5]:null,m:['static','ks','ingoing-ef','kerr','kerrKS','schwarzschild-extension'].includes(c.id)?[.1,10]:null}[k];
      if(domain){const slider=document.createElement('input');slider.type='range';slider.min=Math.min(domain[0],v);slider.max=Math.max(domain[1],v);slider.step=.01;slider.value=v;slider.dataset.parameter=k;slider.setAttribute('aria-label',k+' · '+t('调节','adjust'));el.append(slider);}
    }
    $('[name=h]').value=c.h;$('[name=lambda]').value=c.lambda;
  }
  function apply(){
    try{const c=structuredClone(s.config);const list=$('[name=q]').value.split(',');if(list.some(x=>!x.trim()))throw Error('坐标缺失 / Missing coordinate');c.q=list.map(Number);
      if(c.id==='custom'){c.axes=$('[name=axes]').value.split(',').map(v=>v.trim());c.expressions=JSON.parse($('[name=expr]').value);c.params=JSON.parse($('[name=params]').value);}
      else for(const k in c.params)c.params[k]=Number($('[name=par-'+k+']').value);
      c.h=$('[name=h]').valueAsNumber;c.lambda=$('[name=lambda]').valueAsNumber;run(c);
    }catch(e){$('output').textContent=e.message;}
  }
  function run(c){
    const view=embedded&&root.closest('.calc-content,[data-right]'),scroll=view?.scrollTop;
    function deliver(value){
      busy=false;s.config=c;config=structuredClone(c);last=value;root.removeAttribute('aria-busy');
      $('output').textContent=t('已计算 · 双精度','Computed · binary64')+(embedded?' · #'+revision:'');draw();if(view)view.scrollTop=scroll;
    }
    clearTimeout(debounce);worker?.terminate();traceWorker?.terminate();last=null;busy=true;if(embedded){root.setAttribute('aria-busy','true');if(cache.has(eventKey)){worker=null;deliver(cache.get(eventKey));return;}}else draw();$('output').textContent=t('计算中…','Computing…');
    const job=new Worker(new URL('./calculator.worker.js',import.meta.url),{type:'module'});worker=job;
    job.onmessage=({data})=>{if(job!==worker)return;job.terminate();busy=false;
      if(data.error){root.removeAttribute('aria-busy');draw();$('output').textContent=data.error;return;}
      if(embedded){cache.set(eventKey,data.value);if(cache.size>12)cache.delete(cache.keys().next().value);}deliver(data.value);};
    job.onerror=e=>{job.terminate();if(job!==worker)return;busy=false;root.removeAttribute('aria-busy');draw();$('output').textContent=e.message;};job.postMessage({config:c});
  }
  function pick(k,idx){s.stage=k;s.indices=idx;draw();}
  function draw(){
    const el=$('[data-chain]'),ins=$('[data-inspector]');el.replaceChildren();ins.replaceChildren();traceWorker?.terminate();
    $('[data-controls]').innerHTML='<button data-prev>←</button> <button data-next>→</button> <button data-all>'+t('展开或折叠全部','Expand / collapse all')+'</button> <button data-filter aria-pressed="'+nonzero+'">'+t('仅显示非零','Nonzero only')+'</button> <button data-formula aria-pressed="'+formulas+'">'+t('显示公式','Show formulas')+'</button>';
    if(embedded)$('[data-controls]').insertAdjacentHTML('beforeend',' <button data-sums aria-pressed="'+!concealTerms+'">'+t('完整求和','Full summation')+'</button> <button data-substitute aria-pressed="'+!hideValues+'">'+t('数值代入','Substitution')+'</button>');
    if(!last)return;
    const n=config.q.length,L=language.get()==='en'?2:1;
    for(const [key,zh,en,formula,rank] of stages){
      if(last[key]==null)continue;
      const block=document.createElement('details');block.open=expand||s.stage===key||openStages.has(key);const heading=document.createElement('summary');
      heading.textContent=t(zh,en);block.append(heading);el.append(block);
      const body=document.createElement('div');block.append(body);
      function fill(){
        if(body.childElementCount)return;
        if(formulas)body.innerHTML=math(formula);
        const explanation=document.createElement('p');explanation.textContent=t(...meaning[key]);body.append(explanation);
        if(key==='g')body.innerHTML+=mat(last.g)+math('ds^2='+config.line)+'<p>dim = '+n+' · signature ('+last.signature+') · det g = '+fmt(last.determinant)+'</p>';
        if(key==='einstein'&&embedded&&!$('[data-detail]').checked)body.innerHTML+=mat(last.einstein);
        else if(key==='einstein')body.innerHTML+=math('G=\\mathrm{Ric}-H')+mat(last.ricci)+' − '+mat(last.half)+' = '+mat(last.einstein);
        if(key==='half')body.innerHTML+=math('R='+fmt(last.scalar))+mat(last.g);
        if(key==='scalar')body.innerHTML+=mat(last.inverse)+mat(last.ricci);
        if(key==='inverse')body.innerHTML+=mat(last.inverse)+'<p>g g⁻¹</p>'+mat(last.identity);
        const grid=document.createElement('div');grid.className='tensor-grid';grid.style.setProperty('--n',n);body.append(grid);
        for(let code=0;code<n**rank;code++){const I=Array.from({length:rank},(_,k)=>Math.floor(code/n**(rank-k-1))%n),value=at(last,key,I);
          if(nonzero&&value===0)continue;const b=document.createElement('button');b.dataset.k=key;b.dataset.i=I.join(',');b.textContent=(rank?'['+I+'] ':'')+fmt(value);grid.append(b);}
      }
      if(block.open)fill();block.ontoggle=()=>{if(!block.isConnected)return;if(block.open){openStages.add(key);fill();}else openStages.delete(key);};
    }
    if(last[s.stage]==null)s.stage='einstein';
    const record=stages.find(x=>x[0]===s.stage),[key,,,formula,rank]=record;
    if(s.indices.length!==rank||s.indices.some(i=>i>=n))s.indices=Array(rank).fill(0);
    const I=s.indices,output=at(last,key,I);
    ins.innerHTML='<h3>'+record[L]+'</h3>'+math(formula)+'<p>'+t(...meaning[key])+'</p>';
    I.forEach((v,k)=>{const a=document.createElement('select');a.dataset.index=k;a.setAttribute('aria-label','index '+(k+1));config.axes.forEach((ax,i)=>a.add(new Option(i+' · '+ax,i)));a.value=v;ins.append(a);});
    const val=document.createElement('p');val.className='tensor-result';val.textContent=key+'['+I+'] = '+fmt(output);ins.append(val);
    if((key==='g'||key==='dg')&&config.id==='custom'){const p=document.createElement('p');p.textContent=config.expressions[I.at(-2)][I.at(-1)];ins.append(p);}
    if((key==='g'||key==='dg')&&!['custom','sculpted','dust'].includes(config.id)){
      const i=I.at(-2),j=I.at(-1),expr=metricExpression(config.id,i,j);
      ins.insertAdjacentHTML('beforeend',math('g_{'+i+j+'}='+expr.formula)+(expr.definitions?'<div>'+math(expr.definitions)+'</div>':''));
    }
    if(key==='dg')ins.insertAdjacentHTML('beforeend','<small>'+ (last.analyticDerivatives?t('上方分量取自解析导数。下方列出独立差分校验。','The component uses an analytical derivative. An independent finite-difference check follows.'):t('上方分量取自数值导数。下方列出步长细化校验。','The component uses a numerical derivative. Step refinement is shown below.'))+'</small>');
    if(key==='inverse'){const [i,j]=I,minor=last.g.filter((_,a)=>a!==j).map(row=>row.filter((_,b)=>b!==i));ins.insertAdjacentHTML('beforeend',mat(minor)+math('g^{'+i+j+'}=(-1)^{'+i+'+'+j+'}('+fmt(determinant(minor,0))+')/('+fmt(last.determinant)+')'));}
    if(key==='stress'){ins.insertAdjacentHTML('beforeend','<label>'+t('几何长度单位 L₀（米）','Geometric length unit L₀ (metres)')+'<input data-scale type="number" min="0" step="any" value="'+config.scale+'"></label><p data-si></p>');si();}
    for(const [m,row] of dependencies(key,I,n).entries()){
      if(concealTerms&&m>0)break;
      const line=document.createElement('div');line.className='tensor-terms';ins.append(line);
      const values=row.map(({k,v})=>at(last,k,v));
      const a=values;
      const term=key==='gamma'?.5*a[0]*(a[1]+a[2]-a[3]):key==='riemann'?(m?a[0]*a[1]-a[2]*a[3]:a[0]-a[1]):key==='stress'?(a[0]+config.lambda*a[1])/(8*Math.PI):key==='half'?.5*a[0]*a[1]:key==='einstein'?a[0]-a[1]:['scalar','lowered'].includes(key)?a[0]*a[1]:key==='ricci'?a[0]:null;
      for(const {k,v} of row){const b=document.createElement('button');b.dataset.k=k;b.dataset.i=v.join(',');b.textContent=k+'['+v+']'+(hideValues?'':' = '+fmt(at(last,k,v)));line.append(b);}
      if(term!==null&&!hideValues)line.append(' → '+fmt(term));
    }
    if(['dg','dGamma'].includes(key)){
      const pre=document.createElement('pre');ins.append(pre);
      const job=new Worker(new URL('./calculator.worker.js',import.meta.url),{type:'module'});traceWorker=job;
      job.onmessage=({data})=>{job.terminate();if(traceWorker!==job)return;const v=data.value;
        pre.textContent=data.error??(v.rows?v.rows.map(r=>'h='+fmt(r.step)+'  Γ('+r.hi.map(fmt)+')='+fmt(r.b)+'  Γ('+r.lo.map(fmt)+')='+fmt(r.a)+'  D='+fmt(r.d)).join('\n')+'\nRichardson = '+fmt(v.richardson):v.notes.join('\n'));};job.postMessage({config,stage:key,indices:I});
    }
    if(last.warnings.length)ins.insertAdjacentHTML('beforeend','<p>'+t('曲率引擎提示精度受限，请对照下方对称性与步长残差。','The curvature engine reports limited precision. Inspect the symmetry and step-refinement residuals below.')+'</p>');
    const pre=document.createElement('pre');pre.textContent=Object.entries(last.checks).map(([k,v])=>k+' = '+fmt(v)).join('\n')+'\n'+last.refs.map(r=>r.label+' = '+fmt(r.actual)+' · ref '+fmt(r.expected)+' · |Δ| '+fmt(r.error)).join('\n');ins.append(pre);
  }
  function si(){const scale=$('[data-scale]').valueAsNumber;config.scale=scale;
    $('[data-si]').textContent=Number.isFinite(scale)&&scale>0?'T(∂ᵢ/L₀, ∂ⱼ/L₀) = '+fmt(at(last,'stress',s.indices)*299792458**4/(6.67430e-11*scale**2))+' Pa':t('长度必须为正','Positive scale required');}
  root.addEventListener('input',e=>{
    const key=e.target.dataset.parameter;if(!key)return;
    $('[name=par-'+key+']').value=e.target.value;
    clearTimeout(debounce);worker?.terminate();worker=null;traceWorker?.terminate();last=null;draw();
    $('output').textContent=t('计算中…','Computing…');debounce=setTimeout(apply,90);
  },opts);
  root.addEventListener('change',e=>{const target=e.target;if(target.hasAttribute('data-detail')){for(const q of ['[data-inspector]','[data-controls]'])$(q).hidden=!target.checked;draw();}if(target.name==='model'){s.config=initial(target.value);fields();run(s.config);}
    if(target.dataset.index!==undefined){s.indices[+target.dataset.index]=+target.value;draw();}if(target.hasAttribute('data-scale'))si();},opts);
  root.addEventListener('click',e=>{if(e.target.closest('[data-fluid]')&&last){
      const {id,params,q}=config,geometry={ks:'schwarzschild',kerrKS:'kerr',cartesian:'plane'}[id];
      if(geometry&&(id!=='kerrKS'||Math.abs(q[2]-Math.PI/2)<1e-12)){
        try{sessionStorage.setItem('manifold.hydro.event',JSON.stringify({id:geometry,x:q[1],y:id==='kerrKS'?q[3]:q[2],time:q[0],m:params.m??1,spin:params.chi??0}));e.target.closest('a').href='#/hydrodynamics/geometries';}catch{}
      }
    }
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-language')){language.set(language.get()==='en'?'zh':'en');layout();}
    if(b.hasAttribute('data-compare')){
      lessonWorker?.terminate();const id=+$('[data-lesson]').value,el=$('[data-comparison]');el.textContent=t('计算中…','Computing…');
      const job=new Worker(new URL('./calculator.worker.js',import.meta.url),{type:'module'});lessonWorker=job;
      job.onmessage=({data})=>{job.terminate();if(job!==lessonWorker||!el.isConnected)return;if(data.error){el.textContent=data.error;return;}
        lessonResults=data.value;el.textContent=t(...lessons[id].note);lessonResults.forEach((v,i)=>{const p=document.createElement('pre'),b=document.createElement('button');
          p.textContent=Object.entries(v.values).map(([k,x])=>k+' = '+fmt(x)).concat(v.refs.map(r=>r.label+' = '+fmt(r.actual)+' / ref '+fmt(r.expected))).join('\n');
          b.textContent=t(...models[v.id].title)+' '+JSON.stringify(v.config.params)+' →';b.dataset.use=i;el.append(p,b);});};job.postMessage({lesson:id});
    }
    if(b.dataset.use!==undefined){s.config=lessonResults[+b.dataset.use].config;$('[name=model]').value=s.config.id;fields();run(s.config);}
    if(embedded&&b.dataset.k){$('[data-detail]').checked=true;$('[data-inspector]').hidden=false;$('[data-controls]').hidden=false;}
    if(b.dataset.k)pick(b.dataset.k,b.dataset.i?b.dataset.i.split(',').map(Number):[]);
    if(b.hasAttribute('data-reset')){s.config=initial(s.config.id);fields();run(s.config);}
    if(b.hasAttribute('data-cancel')){clearTimeout(debounce);worker?.terminate();traceWorker?.terminate();lessonWorker?.terminate();lessonWorker=null;worker=null;busy=false;$('output').textContent=t('已取消','Cancelled');}
    if(b.hasAttribute('data-all')){expand=!expand;openStages.clear();draw();}
    if(b.hasAttribute('data-sums')){concealTerms=!concealTerms;draw();}if(b.hasAttribute('data-substitute')){hideValues=!hideValues;draw();}
    if(b.hasAttribute('data-filter')){nonzero=!nonzero;draw();}
    if(b.hasAttribute('data-formula')){formulas=!formulas;draw();}
    if(last&&(b.hasAttribute('data-next')||b.hasAttribute('data-prev'))){const available=stages.filter(x=>last[x[0]]!=null),i=available.findIndex(x=>x[0]===s.stage),v=available[(i+(b.hasAttribute('data-next')?1:-1)+available.length)%available.length];pick(v[0],Array(v[4]).fill(0));}
  },opts);
  layout();if(!embedded)run(s.config);
  return {update(c,message=''){
    if(!embedded)return;
    const stationary=c&&(['cartesian','boosted','ks','kerrKS','static','ingoing-ef','ellis','kerr','polar'].includes(c.id)||(c.id==='custom'&&c.axes.join(',')==='t,r,z,phi'));
    const key=c?JSON.stringify(stationary?{...c,q:[0,...c.q.slice(1)]}:c):'!'+message;
    if(key===eventKey)return;eventKey=key;revision++;
    if(!c){worker?.terminate();worker=null;last=null;root.removeAttribute('aria-busy');draw();$('output').textContent=message;return;}
    run(c);
  },dispose(){clearTimeout(debounce);ctl.abort();lessonWorker?.terminate();worker?.terminate();traceWorker?.terminate();}};
}
