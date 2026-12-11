import {collections,imageFor} from '../../shell/catalog.js';
import './style.css';
export const createSession=()=>({});
export function mount(root,{language}){
  const ctl=new AbortController();
  function draw(){
    const n=language.get()==='en'?1:0,t=(zh,en)=>n?en:zh;
    const card=lab=>`<a class="exhibit" href="${lab.path}"><img src="${import.meta.env.BASE_URL}previews/${imageFor(lab.id)}.jpg" loading="lazy" alt=""><h3>${lab.name[n]} <span aria-hidden="true">↗</span></h3><p>${lab.description[n]}</p></a>`;
    root.innerHTML=`<main class="atlas"><header><a href="#/" class="atlas-brand">MANIFOLD</a><nav><button data-directory aria-haspopup="dialog">${t('目录','Menu')}</button><button data-jump="geometry">${t('几何','Geometry')}</button><button data-jump="spacetime">${t('时空','Spacetime')}</button><button data-jump="hydrodynamics">${t('流体','Fluids')}</button><button data-home-lang>${t('English','中文')}</button></nav></header>
    <section class="atlas-hero"><div><h1>MANIFOLD</h1><p>${t('探索几何，理解时空。','Explore geometry. Understand spacetime.')}</p><small>${t('交互式几何与广义相对论实验室','An interactive laboratory for geometry and general relativity.')}</small><button data-jump="geometry">${t('浏览实验室','Explore the laboratories')} ↓</button></div><a href="#/spacetime/schwarzschild/appearance"><img fetchpriority="high" src="${import.meta.env.BASE_URL}previews/hero.jpg" alt="${t('模拟相机接收的史瓦西黑洞吸积盘像','Simulated accretion disk seen by a Schwarzschild camera')}"><span>${t('史瓦西黑洞 · 光学观测','Schwarzschild · optical observation')} ↗</span></a></section>
    ${collections.map(({id,labs},i)=>`<section class="collection" id="home-${id}"><h2>${[t('几何实验室','Geometry Laboratory'),t('时空实验室','Spacetime Laboratory'),t('流体动力学','Hydrodynamics')][i]}</h2><div class="exhibit-grid">${labs.map(card).join('')}</div></section>`).join('')}
    <footer>MANIFOLD <a href="#/geometry/tensor-calculator">${t('自定义度规工作台','Custom metric workbench')}</a> <span>v2.2.0</span></footer></main>`;
    document.title='MANIFOLD · '+t('几何与时空','Geometry & spacetime');
  }
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-home-lang')){language.set(language.get()==='en'?'zh':'en');draw();}
    else if(b.dataset.jump)root.querySelector('#home-'+b.dataset.jump).scrollIntoView();},{signal:ctl.signal});
  draw();return {dispose(){ctl.abort();}};
}
