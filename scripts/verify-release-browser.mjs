// Production cross-laboratory acceptance. Run the individual browser suites for detailed physics interactions.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {catalog} from '../src/shell/catalog.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/';
const dir=process.env.RELEASE_SCREENSHOTS;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--use-gl=angle','--use-angle=metal']});
const errors=[],remote=new Set(),sizes=[[1440,900],[1920,1080],[1280,720],[1024,768],[390,844],[360,800]],layout={};
const views={tensorCalculator:'[data-chain]',hydrodynamics:'figure canvas',geometry:'#viewport canvas',sculptor:'.sc-view canvas',spacetime:'[data-diagram] svg',navigator:'.nv-plot svg',schwarzschild:'.nv-plot svg',
  appearance:'.bh-field canvas[data-ready=true]',kerr:'[data-optical]',whitehole:'.wh-stage svg',wormhole:'.wm-stage canvas:visible',cosmology:'[data-space]',waves:'[data-world]'};
try{
  if(dir)await mkdir(dir,{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('INFO: Created TensorFlow Lite'))errors.push(m.text());});
  page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)remote.add(r.url());});
  await page.addInitScript(()=>{
    window.releaseContexts=new Set();const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){const ctx=get.call(this,kind,...args);if(ctx&&kind==='webgl2')releaseContexts.add(ctx);return ctx;};
    window.rejections=[];addEventListener('unhandledrejection',e=>rejections.push(String(e.reason)));
  });
  const $=s=>page.locator(s),shot=async id=>{if(dir)await page.screenshot({path:join(dir,id+'.png')});};
  const menu=()=>$('[data-directory]').first().click(),home=async()=>{await menu();await $('.product-home').click();await $('.atlas').waitFor();};
  const at=performance.now();await page.goto(base);await $('.atlas-hero img').evaluate(img=>img.decode());const homeMs=performance.now()-at;
  assert.equal(await page.evaluate(()=>releaseContexts.size),0);assert.ok(!(await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name))).some(u=>/vision_bundle|landmarker.task|\/three-[^/]+\.js/i.test(u)));
  assert.equal(await $('.exhibit').count(),catalog.filter(l=>l.id!=='tensorCalculator').length);await shot('home');
  await menu();await $('[data-page=settings]').click();await $('[data-interface-language]').selectOption('en');
  assert.match(await $('h1 + p').innerText(),/Explore geometry/);
  await $('[data-quality]').selectOption('economy');await $('[data-full]').click();assert.equal(await page.evaluate(()=>!!document.fullscreenElement),true);
  await $('[data-full]').click();await $('[data-interface-language]').selectOption('zh');await $('[data-quality]').selectOption('auto');await page.keyboard.press('Escape');
  await page.reload();await $('.atlas').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
  const labs=[...catalog,{id:'appearance',path:'#/spacetime/schwarzschild/appearance'}];
  for(const {id,path} of labs){
    await $('.atlas a[href="'+path+'"]').first().click();const fig=$(views[id]).first();await fig.waitFor();
    if(id==='sculptor'){
      await menu();await $('[data-page=settings]').click();await $('[data-quality]').selectOption('economy');await page.keyboard.press('Escape');
      await $('[name=preset]').selectOption('hill');
      await page.waitForFunction(()=>{const el=document.querySelector('.sc-view canvas');return el.width<=el.clientWidth*.81&&+el.dataset.height>0;});
      await fig.evaluate(el=>el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await $('.product-recovery button').click();
      await page.waitForFunction(()=>{const el=document.querySelector('.sc-view canvas');return el&&+el.dataset.height>0&&!el.getContext('webgl2').isContextLost();});
      await menu();await $('[data-page=settings]').click();await $('[data-quality]').selectOption('auto');await page.keyboard.press('Escape');
    }
    if(id==='spacetime'){
      for(const mode of ['rod','simultaneous','twins']){await $('[data-measure]').selectOption(mode);await $('[data-measure-chart] svg').waitFor();assert.ok((await $('[data-measure-reading]').innerText()).length>10);}
      await $('[data-frame=boosted]').click();await $('[data-progress]').fill('0.5');await $('[data-return]').fill('0.45');assert.match(await $('[data-measure-reading]').innerText(),/旅行钟/);
    }
    if(id==='navigator'){
      await $('[data-pair-reading]').locator('..').locator('summary').click();await $('[data-action=pin]').click();await $('[data-action=End]').click();
      await $('[name=chart]').selectOption('boosted');assert.match(await $('[data-pair-reading]').innerText(),/B\(S′\).*\nΔs²/s);
      await $('[name=q3]').fill('8');await $('[data-action=pinInput]').click();assert.match(await $('[data-pair-reading]').innerText(),/类空/);
    }
    await menu();await $('[data-page=settings]').click();
    await $('[data-interface-language]').selectOption('en');assert.equal(await page.locator('html').getAttribute('lang'),'en',id);
    await $('[data-interface-language]').selectOption('zh');assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN',id);
    await $('[data-page=guide]').click();assert.ok((await $('.product-dialog h4').count())===3);await $('.product-dialog summary').click();
    await $('[data-copy]').click();await page.keyboard.press('Escape');
    await page.waitForTimeout(180);await shot(id);
    const route=page.url();await page.reload();await $(views[id]).first().waitFor();await home();
    await page.waitForFunction(()=>[...releaseContexts].every(gl=>gl.isContextLost()),{},{timeout:6000});
    await page.goBack();assert.equal(page.url(),route);await $(views[id]).first().waitFor();await page.goForward();await $('.atlas').waitFor();
    assert.deepEqual(await page.evaluate(()=>rejections),[]);
  }
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});const dimensions={};
    for(const {id,path} of [{id:'home',path:'#/'},...labs]){
      await page.goto(base+path);await $('#app[data-laboratory="'+id+'"]').waitFor();
      const node=$(id==='home'?'.atlas-hero img':views[id]).first();await node.waitFor();
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      const box=await node.evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})),overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(overflow<=1,id+' horizontal overflow '+overflow+' at '+width);
      assert.ok(box.width>50&&box.height>50,id+' collapsed figure at '+width+' '+JSON.stringify(box));
      dimensions[id]=[Math.round(box.width),Math.round(box.height)];
      if(width===390&&id==='home')await shot('mobile');
      if(width===390&&id==='sculptor')await shot('mobile-sculptor');
    }
    layout[width]=dimensions;
  }
  const denied=await browser.newPage();await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError');}}));
  await denied.goto(base+'#/geometry/sculptor');await denied.locator('[name=preset]').selectOption('hill');await denied.waitForFunction(()=>+document.querySelector('.sc-view canvas').dataset.height>0);
  await denied.locator('[data-b=save]').click();await denied.locator('.sc-view canvas').waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual([...remote],[]);console.log(JSON.stringify({chrome:browser.version(),homeMs,layout,errors,remote:[...remote]}));
}finally{await browser.close();}
