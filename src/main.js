import './styles/main.css';
import {productNavigation} from './shell/productNav.js';
import {bindSciencePanel} from './shell/sciencePanel.js';
import { bindRouter } from './shell/router.js';
import { createLabHost } from './shell/labHost.js';
import { createDeviceLease } from './shell/deviceLease.js';

const modules = import.meta.glob('./labs/*/mount.js');
let preference = 'zh';
try { if (localStorage.getItem('manifold.helpLanguage') === 'en') preference = 'en'; } catch { /* Private browsing. */ }
const linkedLanguage = new URLSearchParams(location.search).get('lang');
if (linkedLanguage === 'en' || linkedLanguage === 'zh') preference = linkedLanguage;
const language = {
  get: () => preference,
  set(value) {
    preference = value === 'en' ? 'en' : 'zh';
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', preference);
      history.replaceState(history.state, '', url);
    }
    nav.localize();window.dispatchEvent(new Event('manifold-language'));
    try { localStorage.setItem('manifold.helpLanguage', preference); } catch { /* Session preference is still available. */ }
  },
};
const root=document.querySelector('#app');
const nav=productNavigation(root,language);nav.localize();
const host = createLabHost({
  root: document.querySelector('#app'),
  load: async lab => {
    const mod=await modules['./labs/'+lab+'/mount.js']();
    return {...mod,mount(el,ctx){
      const mounted=mod.mount(el,ctx);
      nav.update(lab);
      if(['home','tensorCalculator','hydrodynamics'].includes(lab))return mounted;
      const closePanel=bindSciencePanel(lab,ctx,mounted);
      return {...mounted,dispose(){closePanel();mounted.dispose();}};
    }};
  },
  context: { devices: createDeviceLease(), language, navigate(hash) {
    if (location.hash !== hash) location.hash = hash;
  } },
  showError(root, error) {
    document.title = 'MANIFOLD';
    root.innerHTML = '<main class="route-error"><h1></h1><a class="lab-switch" href="#/geometry/sphere">Geometry Lab →</a></main>';
    root.querySelector('h1').textContent = error ? '实验室加载失败 / Laboratory unavailable' : '页面不存在 / Page not found';
    if (error) {const p=document.createElement('p');p.textContent=error.message;root.querySelector('main').append(p);console.error(error);}
    const retry=document.createElement('button');retry.textContent=language.get()==='en'?'Retry':'重试';retry.onclick=()=>location.reload();root.querySelector('main').append(retry);
    nav.update('missing');
  },
});
const unbind = bindRouter(window, host.visit);
if (import.meta.hot) import.meta.hot.dispose(() => { unbind(); host.dispose(); });

root.addEventListener('webglcontextlost', e=>{
  const canvas=e.target,hash=location.hash;
  setTimeout(()=>{
    if(hash!==location.hash||!canvas.isConnected||!canvas.getClientRects().length||!canvas.getContext('webgl2')?.isContextLost()||root.querySelector('.product-recovery'))return;
    const banner=document.createElement('div');banner.className='product-recovery';banner.setAttribute('role','status');
    banner.textContent=language.get()==='en'?'Graphics context lost. ':'图形上下文已丢失。';
    const button=document.createElement('button');button.textContent=language.get()==='en'?'Reopen this view':'重新打开视图';button.onclick=()=>host.retry();banner.append(button);root.append(banner);
  },800);
},true);
