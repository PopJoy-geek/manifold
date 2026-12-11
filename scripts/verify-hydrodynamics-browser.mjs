import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {presets} from '../src/math/hydrodynamics/presets.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4182/',dir=process.env.RELEASE_SCREENSHOTS||'docs/v2.2-screenshots';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--use-gl=angle','--use-angle=metal']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 await page.addInitScript(()=>{const Original=Worker;window.liveWorkers=new Set();window.Worker=class extends Original{constructor(...args){super(...args);liveWorkers.add(this);}terminate(){liveWorkers.delete(this);return super.terminate();}};});
 const $=s=>page.locator(s),goto=async path=>{await page.goto(base+'#/'+path);},shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 await goto('');await $('.exhibit[href="#/hydrodynamics"]').click();await $('[data-figures] canvas').first().waitFor();
 await $('[data-language]').click();await page.waitForFunction(()=>document.querySelector('[data-case]')?.options.length===13);
 for(const c of presets){
  await $('[data-case]').selectOption(c.id);await $('[data-figures] canvas').first().waitFor();
  await $('[data-step]').click();await page.waitForFunction(()=>/Δt = (?!0 ·)/.test(document.querySelector('output')?.textContent));
  assert.match(await $('[data-right]').innerText(),/q\(Û\)/);console.log(c.id,await $('output').innerText());
 }
 await $('[data-compare]').check();await page.waitForFunction(()=>document.querySelectorAll('[data-figures] figure').length===4);
 await $('[data-step]').click();await page.waitForFunction(()=>/Δt = (?!0 ·)/.test(document.querySelector('output')?.textContent));
 const times=await $('[data-figures] figcaption').allTextContents();assert.equal(new Set(times.map(x=>x.split('t = ')[1])).size,1);
 await $('[data-map]').selectOption('ks');await $('[data-field]').selectOption('v₁');await shot('kerr-comparison');
 await $('[data-map]').selectOption('bl');await $('figure canvas').first().click({position:{x:100,y:90}});
 await $('[data-tensor]').click();await $('.tensor-result').waitFor();assert.equal(await $('[name=model]').inputValue(),'kerrKS');
 const q=await $('[name=q]').inputValue();assert.equal(q.split(',').length,4);
 await $('[data-fluid]').click();await $('[data-geom]').waitFor();assert.equal(await $('[data-geom]').inputValue(),'kerr');
 assert.equal(Number(await $('[data-val="r / x"]').inputValue()),Number(q.split(',')[1]));
 await $('.hydro-center [data-event]').click();await $('.tensor-result').waitFor();assert.equal(await $('[name=q]').inputValue(),q);
 await $('[data-inspector] button[data-k=ricci]').first().click();await $('[data-inspector] button[data-k=riemann]').first().click();
 await $('[data-inspector] button[data-k=dGamma]').first().click();await page.waitForFunction(()=>document.querySelector('[data-inspector] pre')?.innerText.includes('Richardson'));
 await $('[data-lesson]').locator('..').locator('summary').click();await $('[data-lesson]').selectOption('3');
 await $('[data-compare]').click();await page.waitForFunction(()=>document.querySelectorAll('[data-use]').length===3);
 await $('[name=model]').selectOption('sphere');await $('.tensor-result').waitFor();await $('[data-parameter=radius]').fill('1.5');await $('[data-parameter=radius]').fill('2');
 await page.waitForFunction(()=>document.querySelector('[data-inspector]')?.textContent.includes('ref 0.5'));
 await shot('tensor');
 if(process.env.MANIFOLD_CARD_PREVIEWS)await $('[data-chain]').screenshot({path:'public/previews/tensorCalculator.jpg',type:'jpeg',quality:85});
 await $('[name=model]').selectOption('custom');await $('[name=expr]').fill('[["1","0"],["0","0"]]');await $('button[type=submit]').click();await page.waitForFunction(()=>/singular|degenerate/i.test(document.querySelector('output')?.textContent));
 await $('[name=model]').selectOption('kerr');await $('[data-cancel]').click();assert.match(await $('output').innerText(),/Cancel/);
 for(const [route,id] of [['spacetime/minkowski','cartesian'],['spacetime/kerr','kerr'],['spacetime/cosmology','flrw']]){
  await goto(route);await $('[data-calculations]').click();await page.waitForFunction(()=>document.querySelector('[data-topic]')?.options.length>2);
  await $('[data-tensor-link]').click();await $('.tensor-result').waitFor();assert.equal(await $('[name=model]').inputValue(),id);
 }
 await goto('geometry/sphere');await $('[data-point-form] button[type=submit]').click();await $('[data-calculations]').click();await page.waitForFunction(()=>document.querySelector('[data-topic]')?.options.length>2);await $('[data-tensor-link]').click();await $('.tensor-result').waitFor();assert.equal(await $('[name=model]').inputValue(),'sphere');
 for(const tab of ['foundations','geometries','methods','benchmarks','simulation','experiments']){
  await goto('hydrodynamics/'+tab);await $('nav a[href="#/hydrodynamics/'+tab+'"][aria-current=page]').waitFor();
  if(tab==='methods'){await $('[data-val=N]').fill('3');assert.match(await $('.hydro-center').innerText(),/max \|Q/);}
  if(tab==='benchmarks'){assert.equal(await $('tbody tr').count(),16);await $('[data-tab]').selectOption('3');assert.equal(await $('tbody tr').count(),16);await shot('benchmarks');}
 }
 await $('[data-case]').selectOption('riemann2');await $('[data-figures] canvas').first().waitFor();await $('[data-speed]').selectOption('4');
 for(let i=0;i<4;i++){await $('[data-step]').click();await page.waitForFunction(()=>!document.querySelector('[data-step]')?.disabled);}
 await $('[data-contour]').check();await shot('flow');if(process.env.MANIFOLD_CARD_PREVIEWS)await $('figure canvas').screenshot({path:'public/previews/hydrodynamics.jpg',type:'jpeg',quality:88});
 await $('[data-case]').selectOption('wave');await $('[data-mode]').selectOption('reference');assert.equal(await $('figure').count(),0);
 await $('[data-mode]').selectOption('research');assert.equal(await $('.hydro-center tr').count(),17);
 await $('[data-mode]').selectOption('educational');await $('[data-figures] canvas').first().waitFor();await $('[data-seek]').click();await page.waitForFunction(()=>document.querySelector('output')?.textContent.includes('t = 0.1 ·'));
 await $('[data-mode]').selectOption('analytical');await $('[data-time]').fill('76');assert.match(await $('output').innerText(),/0.076/);
 await $('[data-mode]').selectOption('educational');await $('[data-figures] canvas').first().waitFor();await $('[data-seek]').click();
 await $('[data-case]').selectOption('michel');await $('[data-figures] canvas').first().waitFor();await $('[data-case]').selectOption('wave');await $('[data-figures] canvas').first().waitFor();
 assert.match(await $('output').innerText(),/t = 0 ·/);await $('[data-field]').selectOption('ρ');await page.setViewportSize({width:390,height:844});await $('[data-panel=right]').click();await $('[data-right] h2').waitFor();await shot('mobile');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await goto('');await $('.atlas').waitFor();assert.equal(await page.evaluate(()=>liveWorkers.size),0);
 assert.deepEqual(errors,[]);console.log('Chrome',browser.version(),'13 cases, tensor trace, language, route switching, mobile and worker release passed');
}finally{await browser.close();}
