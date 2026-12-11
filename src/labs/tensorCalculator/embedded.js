import {initial} from './models.js';
import {chart} from '../hydrodynamics/plots.js';
import {mount,createSession} from './panel.js';
import {availableQuantities} from '../../shell/geometryCapabilities.js';
const num=v=>Number(v.toPrecision(6)).toString();
const names={scalar:'R',gaussian:'K',kretschmann:'Rₐᵦ𝒸𝒹 Rᵃᵦ𝒸𝒹',riemann:'Rⁱⱼₖₗ',ricci:'Ricᵢⱼ',einstein:'Gᵢⱼ',energy:'T_eff(n,n)'};
export function embedGeometry(root,language,{onPick,spatialAxes,flatCharts=false}={}){
 const t=(zh,en)=>language.get()==='en'?en:zh;
 root.innerHTML='<details data-geometry><summary>'+t('几何推导 · 度规到爱因斯坦张量','Geometry derivation · metric to Einstein tensor')+'</summary><label data-chart-control hidden>'+t('同一事件的坐标表示','Chart for this event')+' <select data-event-chart><option value="scene">'+t('场景坐标','Scene coordinates')+'</option><option value="polar">'+t('当前惯性系的球坐标','Spherical in current inertial frame')+'</option></select></label><p data-event></p><div data-local></div><details data-slice><summary>'+t('坐标切片 · 曲率场与探针','Coordinate slice · curvature field and probe')+'</summary><label>'+t('物理量','Quantity')+' <select data-scalar></select></label><span data-components></span><p data-domain></p><canvas width="350" height="178"></canvas><div data-colorbar aria-hidden="true"></div><p data-legend></p><canvas data-profile width="350" height="135"></canvas><button data-follow>'+t('返回场景选点','Follow scene selection')+'</button></details></details>';
 const $=q=>root.querySelector(q),box=$('[data-geometry]'),slice=$('[data-slice]'),host=$('[data-local]'),label=$('[data-event]');
 let raw,config,description,key,engine,job,selection,parameters,chartKey,indices=[],cells,bounds,axes;
 const n=10,m=7,menu=$('[data-scalar]'),canvas=$('canvas');
 function stop(){job?.terminate();job=null;}
 function tensor(){
   if(!box.open)return;
   if(!config||config.linear){
     engine?.dispose();engine=null;host.replaceChildren();slice.hidden=true;
     label.textContent=config?t('线性 TT 近似 · 潮汐矩阵与一阶真空方程','Linear TT approximation · tidal matrix and first-order vacuum equations')+' · t = '+num(config.t):description;
     if(config){const p=document.createElement('pre');p.textContent='Rⁱ₀ⱼ₀ = '+JSON.stringify(config.tidal)+'\nR⁽¹⁾ = '+num(config.scalar)+'\nG⁽¹⁾ = '+JSON.stringify(config.einstein);host.append(p);
       const detail=document.createElement('details'),summary=document.createElement('summary');summary.textContent=t('线性化分量 · TT 直角坐标基','Linear components · TT Cartesian basis');
       const pre=document.createElement('pre');detail.append(summary,pre);host.append(detail);
       detail.ontoggle=()=>{if(detail.open)pre.textContent=['h','dg','gamma','riemann','ricci'].map(k=>k+' = '+JSON.stringify(config[k])).join('\n');};
     }
     return;
   }
   slice.hidden=false;
   const c=selection?{...config,q:selection}:config;
   label.textContent=(selection?t('切片探针','Slice probe'):t('场景事件','Scene event'))+' · '+c.id+' · ('+c.axes.join(', ')+') = ('+c.q.map(num).join(', ')+')'+(c.q.length===2?t(' · 二维恒有 G=0，高斯曲率仍可非零。',' · In 2D G vanishes identically while Gaussian curvature can be nonzero.'):'');
   engine??=mount(host,{language,embedded:true,session:createSession()});engine.update(c);
 }
 function field(){
   stop();cells=null;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);const profileCanvas=$('[data-profile]');profileCanvas.getContext('2d').clearRect(0,0,profileCanvas.width,profileCanvas.height);
   if(!config||config.linear||!box.open||!slice.open)return;
   const opts=availableQuantities(config),previous=menu.value;menu.replaceChildren(...opts.map(k=>new Option(names[k],k)));
   if(opts.includes(previous))menu.value=previous;
   const k=menu.value,rank={riemann:4,ricci:2,einstein:2}[k]??0,dim=config.q.length;
   indices=Array.from({length:rank},(_,i)=>indices[i]<dim?indices[i]:0);
   const group=$('[data-components]');group.replaceChildren();indices.forEach((index,i)=>{const pick=document.createElement('select');pick.ariaLabel='Index '+(i+1);config.axes.forEach((a,j)=>pick.add(new Option(a,j)));pick.value=index;pick.onchange=()=>{indices[i]=+pick.value;field();};group.append(pick);});
   axes=dim===2||['flrw','schwarzschild-extension'].includes(config.id)?[0,1]:[1,2];
   axes=spatialAxes?.(config)??axes;
   bounds=axes.map(a=>{const q=config.q[a],w=Math.max(.4,Math.abs(q)*.65);return [q-w,q+w];});
   $('[data-domain]').textContent=axes.map((a,i)=>config.axes[a]+' ∈ ['+bounds[i].map(num).join(', ')+']').join(' · ')+(rank?t(' · 坐标基分量',' · coordinate basis'):'')+(k==='energy'?t(' · 切片单位法向观测者',' · unit slice-normal observer'):'');
   const legend=$('[data-legend]');legend.textContent=t('采样中…','Sampling…');
   const w=new Worker(new URL('./slice.worker.js',import.meta.url),{type:'module'});job=w;
   w.onerror=e=>{if(job===w){legend.textContent=e.message;stop();}};
   w.onmessage=({data})=>{if(job!==w)return;stop();cells=data;const valid=data.filter(Number.isFinite);
     if(!valid.length){legend.textContent=t('该切片没有有效样点','No valid samples in this slice');return;}
     const lo=Math.min(...valid),hi=Math.max(...valid),W=canvas.width/n,H=canvas.height/m;
     data.forEach((v,id)=>{const f=hi===lo?.5:(v-lo)/(hi-lo);ctx.fillStyle=v===null?'#253039':'hsl('+(245-195*f)+' 65% '+(27+33*f)+'%)';ctx.fillRect(id%n*W,(m-1-Math.floor(id/n))*H,W+1,H+1);});
     const axis=axes[0],mid=Math.floor(m/2),profile=data.slice(mid*n,(mid+1)*n).map((v,i)=>[bounds[0][0]+(i+.5)*(bounds[0][1]-bounds[0][0])/n,v]);
     chart($('[data-profile]'),[{color:'#82d7c5',points:profile.filter(p=>p[1]!==null)}],config.axes[axis],names[k]);
     const bh=['static','ks','ingoing-ef','kerr','kerrKS'].includes(config.id);
     if(bh&&axis===1){const rh=config.params.m*(1+Math.sqrt(1-(config.params.chi??0)**2)),x=(rh-bounds[0][0])*canvas.width/(bounds[0][1]-bounds[0][0]);
       if(x>=0&&x<canvas.width){ctx.strokeStyle='white';ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,canvas.height);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='white';ctx.fillText('r₊',x+2,14);}}
     ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(canvas.width/2,canvas.height/2,3,0,Math.PI*2);ctx.stroke();
     legend.textContent=names[k]+' · '+num(lo)+' → '+num(hi)+' · '+t('灰色为坐标域外；点击色块检查该点。','Gray marks unavailable samples. Click a cell to inspect it.');
   };w.postMessage({config,quantity:k,indices,axes,bounds,nx:n,ny:m});
 }
 canvas.onclick=e=>{if(!cells)return;const b=canvas.getBoundingClientRect(),i=Math.floor(n*(e.clientX-b.left)/b.width),j=m-1-Math.floor(m*(e.clientY-b.top)/b.height);
   if(cells[j*n+i]==null)return;selection=[...config.q];[i,j].forEach((v,k)=>selection[axes[k]]=bounds[k][0]+(v+.5)*(bounds[k][1]-bounds[k][0])/[n,m][k]);if(onPick){const q=selection;selection=null;onPick(config,q);}else tensor();};
 $('[data-follow]').onclick=()=>{selection=null;tensor();};menu.onchange=field;slice.ontoggle=field;
 box.ontoggle=()=>{if(box.open){tensor();field();}else{stop();engine?.dispose();engine=null;host.replaceChildren();}};
 function update(c,msg=''){
   raw=c;$('[data-chart-control]').hidden=!(flatCharts&&c&&['cartesian','boosted'].includes(c.id));
   if(!$('[data-chart-control]').hidden&&$('[data-event-chart]').value==='polar'){
     const [t,x,y,z]=c.q;
     c={...initial('polar'),scale:c.scale,q:[t,Math.hypot(x,y,z),Math.atan2(Math.hypot(x,y),z),Math.atan2(y,x)]};
   }
   const next=JSON.stringify(c)+msg;if(next===key)return;key=next;config=c;description=msg;selection=null;
   const newChart=c?.id;if(chartKey!==newChart){indices=[];chartKey=newChart;}
   tensor();
   // Only resample when coordinates affecting the slice change.
   const sliceKey=c&&!c.linear?JSON.stringify([c.id,c.params,c.shape,c.sampleBounds,c.q.map((v,i)=>i===0&&(c.id==='custom'&&c.axes.join(',')==='t,r,z,phi'||['cartesian','boosted','ks','kerrKS','static','ingoing-ef','ellis','kerr'].includes(c.id))?0:v)]):null;
   if(parameters!==sliceKey){parameters=sliceKey;field();}
 }
 $('[data-event-chart]').onchange=()=>update(raw,description);
 return {update,dispose(){stop();engine?.dispose();box.ontoggle=slice.ontoggle=null;}};
}
