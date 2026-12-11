import katex from 'katex';
import 'katex/dist/katex.min.css';
import tables from '../../data/hydrodynamics/convergence.json';
import {geometry,toADM,stressEnergy} from '../../math/hydrodynamics/geometry.js';
import {fluid,recover,dot,entropyPair,flux,cone} from '../../math/hydrodynamics/fluid.js';
import {geometricSource,geometryDerivatives} from '../../math/hydrodynamics/simulation.js';
import {gll,weightedPCP,axisRepair} from '../../math/hydrodynamics/methods.js';
import {dampElements} from '../../math/hydrodynamics/oe.js';
import {num,chart} from './plots.js';
export const math=s=>katex.renderToString(s,{throwOnError:false});
const list=a=>a.map(v=>Array.isArray(v)?'['+list(v)+']':num(v)).join(', ');
const field=(name,val)=>'<label>'+name+'<input data-val="'+name+'" type="number" step="any" value="'+Number(val)+'"></label>';
const read=(el,name)=>el.querySelector('[data-val="'+name+'"]').valueAsNumber;
const plot='<canvas class="hydro-field" width="660" height="215"></canvas>';
export function theory(el,side,mode,c,t,event,onGeometry){
 const fbox=html=>{side.innerHTML=html;};
 if(mode==='benchmarks'){
  const table=c.id==='michel'?3:2;fbox('<h2>'+t('论文基准','Paper benchmarks')+'</h2><label>'+t('表格','Table')+'<select data-tab><option value="2">2 · '+t('行波','Wave')+'</option><option value="3">3 · Michel</option></select></label><label>sOE<select data-oe>'+[0,.01,.02,.05].map(v=>'<option>'+v+'</option>').join('')+'</select></label>');side.querySelector('[data-tab]').value=table;
  function draw(){
   const tab=+side.querySelector('[data-tab]').value,oe=+side.querySelector('[data-oe]').value,rows=tables[tab],subset=rows.filter(v=>v.sOE===oe),colors=['#6bd6bd','#f9be60','#b29ae5','#b7c4cf'];el.innerHTML='<h2>'+t('论文报告的密度收敛阶','Published density convergence')+'</h2>'+plot+'<p>L₁ · L₂ · L∞ · N⁻³</p><p>'+t('误差按原文的物理体积归一化。表中每个误差后列出加密网格得到的阶数。','Relative density errors use the paper’s volume measure. Each error is followed by its mesh-refinement order.')+'</p><table><thead><tr><th>sOE</th><th>Nᵣ/x</th><th>L₁</th><th>p₁</th><th>L₂</th><th>p₂</th><th>L∞</th><th>p∞</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r.sOE+'</td><td>'+r.mesh+'</td>'+r.error.map((v,i)=>'<td>'+num(v)+'</td><td>'+(r.order[i]??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table><a target="_blank" rel="noreferrer" href="https://arxiv.org/pdf/2608.29229v1#page='+(tab===2?36:43)+'">Fu & Liu · Table '+tab+' ↗</a>';
   chart(el.querySelector('canvas'),colors.map((color,k)=>({color,points:subset.map(r=>[Math.log2(r.mesh),Math.log10(k===3?subset[0].error[0]*(r.mesh/16)**-3:r.error[k])])})),'log₂ N','log₁₀ E');
  }side.onchange=draw;draw();return;
 }
 if(mode==='methods'){
  fbox('<h2>'+t('离散参数','Discretization')+'</h2>'+field('N',2)+field('Δx',.2)+field('m₁',3)+field('sOE',.02));
  function draw(){try{
   const N=read(side,'N'),width=read(side,'Δx'),oe=read(side,'sOE');if(!(width>0&&oe>=0))throw Error('Δx > 0, sOE ≥ 0');
   const {nodes,weights,D,Q,residual}=gll(N),U=[[1,read(side,'m₁'),0,2],[2,-.2,0,4],[2,.3,0,4]],chi=[1,2,1],ws=[1/3,4/3,1/3];
   const pcp=weightedPCP(U,chi,ws),sum=W=>W[0].map((_,b)=>dot(ws,W.map(u=>u[b])));
   const p=[1,.2,.1,.5],q=[.4,-.25,.3,.25],a=fluid(p,5/3),b=fluid(q,5/3),ec=entropyPair(p,q,5/3,0);
   const psi=f=>dot(f.V,flux(f.P,5/3,0))-f.eta*f.P[1],tadmor=dot(b.V.map((x,i)=>x-a.V[i]),ec)-(psi(b)-psi(a));
   const elements=Array.from({length:9},(_,k)=>({chi:Array.from({length:9},(_,l)=>1+.03*l),U:Array.from({length:9},(_,l)=>[1+.1*(k%3)+.09*(l%3===1?1:-1)+(Math.floor(k/3)===2?4:0)])}));
   const options={nx:3,ny:3,widths:[width,width],dt:.02,strength:oe},cross=dampElements(elements,options)[4],global=dampElements(elements,{...options,normalization:'global'})[4];
   const ax=axisRepair([[.02,0],[1,0],[2,0]],[0,1,2],ws,gll(2).D);
   el.innerHTML='<h2>'+t('节点与数值通量','Nodes and numerical fluxes')+'</h2>'+math('Q=MD,\\quad Q+Q^T=B')+'<pre>ξ = '+list(nodes)+'\nMᵢᵢ = '+list(weights)+'\nD = '+list(D)+'\nQ = '+list(Q)+'\nmax |Q+Qᵀ−B| = '+num(residual)+'\nΔx/(2N+1) = '+num(width/(2*N+1))+'</pre><h3>'+t('熵守恒双点通量','Entropy-conservative two-point flux')+'</h3>'+math('[V]^TF^{ec}=[\\psi]')+'<pre>Pᴸ = '+list(p)+'\nPᴿ = '+list(q)+'\nFᵉᶜ = '+list(ec)+'\nΔ = '+num(tadmor)+'</pre><p>'+t('论文定理要求匹配的体积通量与几何源项，以及指定的半离散周期条件。教学演化采用 LLF 面通量。','The paper’s theorem assumes a matched volume flux and geometric source under semidiscrete periodic conditions. Educational evolution uses LLF interface fluxes.')+'</p><h3>'+t('守恒的物理约束限制器','Conservative physical-constraint limiter')+'</h3>'+math('q(U)=E-\\sqrt{D^2+|m|^2}')+'<pre>q₀ = '+num(cone(U[0]))+'\nanchor = '+list(pcp.anchor)+'\n(θD, θq, θδ) = '+list(pcp.theta)+'\nΣ μW = '+list(sum(U))+' → '+list(sum(pcp.W))+'</pre><h3>'+t('方向跳跃和加权模态阻尼','Directional jumps and weighted modal damping')+'</h3><p>'+t('同一 Q2 标量测试场，横向含有远处大振幅。三条线依次为原始、全局归一化和交叉线归一化后的中心单元节点。','One Q2 scalar fixture has a distant transverse jump. The lines show the central element before damping, with global scaling, and with cross-line scaling.')+'</p>'+plot+'<pre>δ(global) = '+list(global.delta)+'\nδ(cross) = '+list(cross.delta)+'</pre><h3>'+t('极轴正则迹','Regular axis trace')+'</h3><pre>χ = 0, 1, 2\nW* = '+list(ax.repaired)+'\nDξW*/Dξχ = '+list(ax.traces)+'</pre>';
   const diagram=document.createElement('div');diagram.innerHTML='<h3>'+t('物理可容许截面','Admissible cross-section')+'</h3>'+plot+'<p>'+t('固定 D=1、m₂=0。曲线上方满足 q>0。橙色十字标出编辑的 (m₁,E)。','At fixed D=1 and m₂=0, points above the curve satisfy q>0. The orange cross marks the edited (m₁,E).')+'</p>';
   const graph=diagram.querySelector('canvas'),ctx=graph.getContext('2d'),range=Math.max(4,Math.abs(U[0][1])+1),scale=Math.hypot(1,range)*1.25,px=x=>58+(graph.width-70)*(x+range)/(2*range),py=y=>graph.height-29-(graph.height-49)*y/scale;
   chart(graph,[{color:'#6bd6bd',points:Array.from({length:101},(_,i)=>{const x=(i/50-1)*range;return [x,Math.hypot(1,x)];})},{color:'transparent',points:[[-range,0],[range,scale]]}],'m₁','E');
   const mx=px(U[0][1]),my=py(U[0][3]);ctx.strokeStyle='#ffbd65';ctx.beginPath();ctx.moveTo(mx-5,my);ctx.lineTo(mx+5,my);ctx.moveTo(mx,my-5);ctx.lineTo(mx,my+5);ctx.stroke();el.append(diagram);
   chart(el.querySelector('canvas'),[elements[4],global,cross].map((v,i)=>({color:['#8a9bac','#edbc61','#60dec4'][i],points:v.U.map((row,k)=>[k,row[0]])})),'node','U');
  }catch(e){el.textContent=e.message;}}side.oninput=draw;draw();return;
 }
 const geometryMode=mode==='geometries';
 let selected;
 if(geometryMode)try{selected=JSON.parse(sessionStorage.getItem('manifold.hydro.event'));sessionStorage.removeItem('manifold.hydro.event');}catch{}
 const initial=selected??{id:c.geometryId,x:6,y:1.1,time:0,m:c.parameters.M??1,spin:c.parameters.a??.5};
 fbox('<h2>'+t('局部流体状态','Local fluid state')+'</h2><label>'+t('背景','Background')+'<select data-geom>'+['plane','cylinder','schwarzschild','kerr'].map(v=>'<option>'+v+'</option>').join('')+'</select></label>'+field('r / x',initial.x)+field('θ / φ / y',initial.y)+field('t',initial.time)+field('M',initial.m)+field('a/M',initial.spin)+field('ρ',1)+field('p',.5)+field('Γ',c.eos)+field('v₁',.25)+field('v₂',.1));side.querySelector('select').value=initial.id;
 function draw(){try{
  const id=side.querySelector('select').value,x=read(side,'r / x'),y=read(side,'θ / φ / y'),m=read(side,'M'),spin=m*read(side,'a/M'),g=geometry(id,x,y,m,spin),gamma=read(side,'Γ'),p=['ρ','v₁','v₂','p'].map(k=>read(side,k)),f=fluid(p,gamma),r=recover(f.U,gamma),adm=toADM(g.metric),{T,u}=stressEnergy(p,gamma,g);
  const norm=dot(u,g.metric.map(row=>dot(row,u))),v=dot(f.V,f.U)-f.eta;
  el.innerHTML='<h2>'+t(geometryMode?'几何与局部标架':'从原始量到守恒量',geometryMode?'Geometry and the local frame':'From primitive to conservative variables')+'</h2>'+math('\\nabla_\\mu(\\rho u^\\mu)=0,\\quad\\nabla_\\mu T^{\\mu\\nu}=0')+'<p>'+t('ρ 是与流体一起运动的观察者测得的静质量密度。压强 p 和速度决定能量及动量的输运。','Density ρ is measured in the fluid rest frame. Pressure and velocity determine the transport of energy and momentum.')+'</p>'+math('h=1+\\Gamma p/[(\\Gamma-1)\\rho],\\quad L=(1-|v|^2)^{-1/2}')+'<pre>h = '+num(f.h)+'   L = '+num(f.L)+'   cₛ = '+num(f.cs)+'\nP = '+list(p)+'\nÛ = (D,m₁,m₂,E) = '+list(f.U)+'\nW = χÛ = '+list(f.U.map(v=>v*g.chi))+'\nP(Û) = '+list(r)+'\nη = '+num(f.eta)+'   V = '+list(f.V)+'\nV·Û − η = '+num(v)+'</pre><h3>ADM · '+id+'</h3>'+math('ds^2=-\\alpha^2dt^2+\\gamma_{ij}(dx^i+\\beta^i dt)(dx^j+\\beta^j dt)')+'<pre>α = '+num(adm.alpha)+'   β = '+list(adm.beta)+'\ngᵤᵥ = '+list(g.metric)+'\nγIJ = '+list(g.gamma)+'\nΘ = '+list(g.theta)+'\nw = '+num(g.w)+'   j = '+num(g.j)+'   χ = wj = '+num(g.chi)+'\nA = '+list(g.A)+'   C = '+list(g.C)+'</pre>'+math('T^{\\mu\\nu}=\\rho h u^\\mu u^\\nu+p g^{\\mu\\nu}')+'<pre>u = '+list(u)+'\ng(u,u) = '+num(norm)+'\nT = '+list(T)+'</pre><a href="#/geometry/tensor-calculator" data-event>'+t('在此点计算曲率','Compute curvature at this point')+' ↗</a>';
  const h=[1e-5,1e-5];if(id!=='plane')h[0]=Math.min(h[0],x/4);
  if(id==='schwarzschild')h[1]=Math.min(h[1],y/4,(Math.PI-y)/4);
  const dg=geometryDerivatives((a,b)=>geometry(id,a,b,m,spin),x,y,h);
  const divA=[0,1].map(k=>dg[0].partialA[k]+dg[1].partialA[k]),divC=dg[0].partialC+dg[1].partialC;
  const source=geometricSource(p,g,gamma,dg,divA,divC),rhs=f.U[0]*(dot(p.slice(1,3),divA)-divC);
  const F=[0,1].map(axis=>f.U.map((v,k)=>g.w*(g.A[axis].reduce((s,a,b)=>s+a*flux(p,gamma,b)[k],0)-g.C[axis]*v)));
  el.insertAdjacentHTML('beforeend','<h3>'+t('加权通量和几何源项','Weighted fluxes and geometric source')+'</h3><pre>F¹, F² = '+list(F)+'\nS = '+list(source)+'\nV·S = '+num(dot(f.V,source))+'\nD(v·div Aweighted − div Cweighted) = '+num(rhs)+'\nΔ = '+num(dot(f.V,source)-rhs)+'\nh = '+list(h)+'</pre><small>'+t('此处检查教学方程的点态收缩。论文的熵稳定定理还要求 DG 节点之间的配对离散源项。','This checks the pointwise educational source contraction. The paper’s entropy theorem also requires matched source discretization between DG nodes.')+'</small>');
  onGeometry?.({id,x,y,time:read(side,'t'),m,a:spin});
  el.querySelector('[data-event]').onclick=()=>event(id,x,y,read(side,'t'),m,spin);
 }catch(e){onGeometry?.(null);el.textContent=e.message;}}side.oninput=draw;draw();
}
