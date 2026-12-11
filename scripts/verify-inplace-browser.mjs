import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {presets} from '../src/math/hydrodynamics/presets.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4183/manifold/',dir='docs/integration-screenshots';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-gl=angle','--use-angle=metal']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addInitScript(()=>{const W=window.Worker,live=new Set();window.workers=live;window.Worker=class extends W{constructor(...args){super(...args);live.add(this);}terminate(){live.delete(this);return super.terminate();}};});
 page.setDefaultTimeout(10000);
 const $=s=>page.locator(s),goto=r=>page.goto(base+'#/'+r),shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 const computed=async()=>page.waitForFunction(()=>document.querySelector('[data-local] .tensor-result')?.textContent.includes('='));
 for(const r of ['geometry/sphere','geometry/plane','geometry/cylinder','geometry/saddle','geometry/torus','geometry/sculptor','spacetime/minkowski','spacetime/navigator','spacetime/schwarzschild','spacetime/schwarzschild/appearance','spacetime/schwarzschild/science','spacetime/kerr','spacetime/white-hole','spacetime/wormhole','spacetime/cosmology','spacetime/gravitational-waves']){
   await goto(r);if(r.startsWith('geometry/')&&!r.endsWith('sculptor'))await $(r.endsWith('sphere')?'[data-point-form] button[type=submit]':'[data-generic-point-form] button[type=submit]').click();
   await $('[data-calculations]').click();await $('[data-geometry]>summary').click();
   const start=Date.now();if(r.endsWith('waves'))await page.waitForFunction(()=>document.querySelector('[data-local] pre')?.textContent.includes('G⁽¹⁾'));else await computed();
   console.log(r,Date.now()-start,await $('[data-geometry] [data-event]').innerText());
   if(r.endsWith('sphere')){await $('[data-surface-field]').selectOption('R');assert.match(await $('[data-surface-scale]').innerText(),/R/);await $('[data-detail]').check();await $('[data-inspector] [data-k=ricci]').first().click();assert.match(await $('.tensor-result').innerText(),/ricci/);await shot('sphere-trace');await $('[data-slice]>summary').click();await $('[data-scalar]').selectOption('gaussian');
     await page.waitForFunction(()=>document.querySelector('[data-legend]')?.textContent.includes('→'));const before=await $('[data-geometry] [data-event]').innerText();
     await $('[data-slice] canvas').first().click({position:{x:50,y:50}});await page.waitForFunction(before=>document.querySelector('[data-geometry] [data-event]').textContent!==before,before);
     await $('[data-coordinate-system]').selectOption('stereographic');await page.waitForFunction(()=>document.querySelector('[data-geometry] [data-event]').textContent.includes('stereo'));}
   if(r.endsWith('minkowski')){
     await $('[data-event-chart]').selectOption('polar');await page.waitForFunction(()=>document.querySelector('[data-geometry] [data-event]').textContent.includes('polar'));await computed();
     await $('[data-progress]').fill('0');await page.waitForFunction(()=>/domain|越界/.test(document.querySelector('[data-local] output').textContent));await $('[data-progress]').fill('0.55');await computed();
   }
   if(r.endsWith('/science')){await $('[data-radius="2"]').click();await page.waitForFunction(()=>document.querySelector('[data-geometry] [data-event]').textContent.includes(', 2,'));await computed();await $('[data-slice]>summary').click();await $('[data-scalar]').selectOption('kretschmann');await page.waitForFunction(()=>document.querySelector('[data-legend]')?.textContent.includes('→'));await shot('horizon-slice');await $('[data-do=dust]').click();await page.waitForFunction(()=>document.querySelector('[data-geometry] [data-event]').textContent.includes('eta'));await computed();}
   await $('[data-close]').click();
 }
 await goto('hydrodynamics');await $('[data-case]').waitFor();
 for(const c of presets){
   await $('[data-case]').selectOption(c.id);await $('[data-figures] canvas').first().waitFor();
   await $('[data-step]').click();await page.waitForFunction(()=>document.querySelector('.hydro-center output')?.textContent.match(/Δt = (?!0 ·)/));
   await $('[data-geometry]>summary').click();await computed();
   assert.ok((await $('[data-fluid]').innerText()).includes('Tⁱʲ'));
   if(['wave','michel','jet'].includes(c.id)){await $('[data-surface]>summary').click();await $('[data-rotate]').fill('35');await $('[data-surface] canvas').scrollIntoViewIfNeeded();await shot(c.id+'-surface');}
   if(c.id==='riemann2'){await $('[data-compare]').check();await page.waitForFunction(()=>document.querySelectorAll('[data-figures] canvas').length===3);
     await $('[data-step]').click();await page.waitForFunction(()=>!document.querySelector('[data-step]').disabled);
     const times=await $('[data-figures] figcaption').allTextContents();assert.equal(new Set(times.map(s=>s.split('t = ')[1])).size,1);}

   console.log(c.id,await $('.hydro-center output').innerText(),await $('[data-geometry] [data-event]').innerText());
 }
 assert.equal(await $('[data-figures] figure').count(),4);await shot('kerr-four-spins');
 await $('[data-map]').selectOption('bl');await $('[data-case]').selectOption('wave');await $('[data-case]').selectOption('jet');await $('[data-case]').selectOption('michel');await $('[data-figures] canvas').first().waitFor();await $('[data-mode]').selectOption('analytical');await $('[data-field]').selectOption('uʳ');
 await $('[data-case]').selectOption('light');await $('[data-mode]').selectOption('reference');await $('[data-reference-time] select').selectOption('4');
 await page.waitForFunction(()=>document.querySelector('.hydro-center img')?.naturalWidth>0);await shot('paper-bubbles');
 await $('[data-case]').selectOption('jet');await $('[data-mode]').selectOption('educational');await $('[data-figures] canvas').first().waitFor();
 await $('[data-language]').click();await $('[data-step]').click();await page.waitForFunction(()=>!document.querySelector('[data-step]').disabled);await $('[data-mesh]').locator('xpath=ancestor::details/summary').click();await $('[data-mesh]').check();await $('[data-stream]').check();await $('[data-zoom="1.5"]').click();await $('[data-camera]').click();await shot('jet-fields');
 await page.setViewportSize({width:390,height:844});await $('[data-panel=right]').click();await $('[data-geometry]>summary').click();await computed();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await shot('mobile-inspector');
 await goto('');await $('.atlas').waitFor();assert.equal(await page.evaluate(()=>workers.size),0);
 assert.deepEqual(errors,[]);console.log('PASS',browser.version());
}finally{await browser.close();}
