import './styles/main.css';
import { bindRouter } from './shell/router.js';
import { createLabHost } from './shell/labHost.js';
import { createDeviceLease } from './shell/deviceLease.js';

const modules = import.meta.glob('./labs/*/mount.js');
let preference = 'zh';
try { if (localStorage.getItem('manifold.helpLanguage') === 'en') preference = 'en'; } catch { /* Private browsing. */ }
const language = {
  get: () => preference,
  set(value) {
    preference = value === 'en' ? 'en' : 'zh';
    try { localStorage.setItem('manifold.helpLanguage', preference); } catch { /* Session preference is still available. */ }
  },
};
const host = createLabHost({
  root: document.querySelector('#app'),
  load: lab => modules['./labs/' + lab + '/mount.js'](),
  context: { devices: createDeviceLease(), language, navigate(hash) {
    if (location.hash !== hash) location.hash = hash;
  } },
  showError(root, error) {
    document.title = 'MANIFOLD';
    root.innerHTML = '<main class="route-error"><h1></h1><a class="lab-switch" href="#/geometry/sphere">Geometry Lab →</a></main>';
    root.querySelector('h1').textContent = error ? '实验室加载失败 / Laboratory unavailable' : '页面不存在 / Page not found';
    if (error) console.error(error);
  },
});
const unbind = bindRouter(window, host.visit);
if (import.meta.hot) import.meta.hot.dispose(() => { unbind(); host.dispose(); });
