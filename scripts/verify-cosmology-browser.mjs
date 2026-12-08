import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/',dir=process.env.COSMOLOGY_SCREENSHOTS;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-gl=angle','--use-angle=metal']});
try{
  if(dir)await mkdir(dir,{recursive:true});
  const page=await browser.newPage({viewport:{width:1390,height:860},hasTouch:true});
  page.setDefaultTimeout(16000);const errors=[],warnings=[],info=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  page.on('console',m=>{if(m.type()==='error'){if(m.text()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')info.push(m.text());else{errors.push(m.text());console.error(m.text());}}if(m.type()==='warning')warnings.push(m.text());});
  await page.addInitScript(()=>{
    const Native=Worker;window.workers=new Set();window.tracks=[];window.frames=[];
    window.Worker=class extends Native{constructor(...args){super(...args);if(location.hash.endsWith('cosmology'))workers.add(this);}
      terminate(){workers.delete(this);super.terminate();}};
    const proto=WebGL2RenderingContext.prototype,draw=proto.drawElementsInstanced;
    proto.drawElementsInstanced=function(...args){const value=draw.apply(this,args);if(this.canvas.hasAttribute('data-space')){
      window.frames.push(performance.now());window.instances=args[4];window.gl=this;
    }return value;};
    navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=320;c.height=240;
      const ctx=c.getContext('2d'),s=c.captureStream(20),track=s.getVideoTracks()[0];tracks.push(track);
      const timer=setInterval(()=>{if(track.readyState==='ended')return clearInterval(timer);ctx.fillStyle='#667788';ctx.fillRect(0,0,320,240);},50);return s;};
  });
  const $=s=>page.locator(s),f=k=>$('[name="'+k+'"]'),act=k=>$('[data-act="'+k+'"]');
  const shot=async name=>{if(dir)await page.screenshot({path:join(dir,name+'.png')});};
  const range=(k,v)=>f(k).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},v);
  const exp=k=>f('experiment').selectOption(k),model=k=>f('model').selectOption(k);
  const open=async key=>{const el=$('[data-'+key+']');if(!await el.evaluate(n=>n.open))await el.locator('summary').click();};
  const initial=performance.now();await page.goto(base+'#/spacetime/cosmology');await page.waitForFunction(()=>window.instances===480);
  const firstFrame=performance.now()-initial,compute=Number(await $('.cx').getAttribute('data-compute-ms'));
  const hardware=await page.evaluate(()=>gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));
  assert.equal(await page.evaluate(()=>tracks.length),0);await shot('expansion');await act('lang').click();
  const version=await $('.cx').getAttribute('data-model-version');
  await range('timeline',.52);const epoch=await $('.cx').getAttribute('data-scale-factor');
  await act('observer').click();await shot('observer');assert.equal(await $('.cx').getAttribute('data-scale-factor'),epoch);
  await page.evaluate(()=>window.oldGL=gl);await act('spacetime').click();assert.ok(await page.evaluate(()=>oldGL.isContextLost()));
  await act('charts').click();await range('timeline',.41);await shot('evolution');
  await range('timeline',.52);await exp('hubble');await shot('hubble');await exp('models');await shot('models');
  await exp('compare');const h=await $('[data-h]').innerText();await f('receiver').selectOption('37');assert.equal(await $('[data-h]').innerText(),h);
  assert.equal(await $('.cx').getAttribute('data-model-version'),version);await f('receiver').selectOption('0');
  await exp('light');await $('[data-launch] button').click();await page.waitForTimeout(250);await act('play').click();await shot('light');
  assert.match(await $('[data-events]').innerText(),/Reception solved/);
  await exp('redshift');await range('timeline',.35);await $('[data-spectrum]').scrollIntoViewIfNeeded();await shot('redshift');
  assert.match(await $('[data-wavelength]').innerText(),/nm/);assert.ok(await $('[data-spectrum] line').count()>=8);
  await open('track');await f('trajectory').selectOption('tilted');await act('run').click();
  await $('[data-geodesic]').filter({hasText:'completed'}).waitFor();await shot('spacetime');
  await open('tensors');await $('[data-tensor]').filter({hasText:'Riemann'}).or($('[data-tensor]').filter({hasText:'Rⁱⱼₖₗ'})).first().waitFor();
  await exp('geometry');await act('positive').click();assert.match(await $('[data-triangle]').innerText(),/Σ∠/);await shot('curvature');
  await act('negative').click();await act('flat').click();await model('deSitter');
  const par=$('[data-parameters]');await par.locator('..').locator('summary').click();
  await f('m').fill('.2');const validVersion=await $('.cx').getAttribute('data-model-version');await par.locator('button').click();
  assert.equal(await $('.cx').getAttribute('data-model-version'),validVersion);assert.match(await $('[data-status]').innerText(),/sum/);
  await exp('horizons');assert.match(await $('[data-reach]').innerText(),/Particle.*divergent/);await shot('horizons');
  await exp('light');await f('ae').fill('1.8');await range('spacing',2.8);await $('[data-launch] button').click();await act('play').click();
  assert.match(await $('[data-events]').innerText(),/Beyond future causal reach/);
  await model('matter');await exp('horizons');assert.match(await $('[data-reach]').innerText(),/Event.*divergent/);
  await model('lcdm');await range('spacing',1);await range('timeline',.27);await exp('expansion');
  async function performanceRun(view){
    await act(view).click();await act('play').click();await page.evaluate(()=>frames.length=0);
    await page.waitForFunction(()=>frames.length>=85);const stats=await page.evaluate(()=>{const ts=frames.slice(0,85),ds=ts.slice(1).map((v,i)=>v-ts[i]).sort((a,b)=>a-b);
      return {frames:ts.length,fps:84000/(ts.at(-1)-ts[0]),p95:ds[Math.ceil(.95*ds.length)-1],heap:performance.memory?.usedJSHeapSize};});
    await act('play').click();return stats;
  }
  const surveyPerf=await performanceRun('survey'),observerPerf=await performanceRun('observer');
  await act('survey').click();await $('details').filter({has:act('start')}).locator('summary').click();await act('start').click();
  await page.waitForFunction(()=>tracks.some(t=>t.readyState==='live'));
  await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('vision_bundle-')));
  await page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('vision_bundle-')).name;
    const {HandLandmarker}=await import(url);HandLandmarker.prototype.detectForVideo=()=>({landmarks:window.hand?[window.hand]:[]});});
  async function gesture(kind,x,y){await page.evaluate(({kind,x,y})=>{const h=Array.from({length:21},()=>({x,y:y+.1}));
    h[0]={x,y:y+.22};h[5]={x:x-.07,y:y+.14};h[17]={x:x+.07,y:y+.14};
    for(const tip of [8,12,16,20]){h[tip]={x,y:kind==='palm'||tip===8?y:y+.16};h[tip-2]={x,y:y+.09};}h[4]={x:x+(kind==='closed'?.005:.13),y};window.hand=h;},{kind,x,y});}
  await gesture('palm',.45,.4);await page.waitForTimeout(550);const frames=await page.evaluate(()=>window.frames.length);
  await gesture('palm',.56,.45);await page.waitForFunction(n=>window.frames.length>n,frames);
  await act('spacetime').click();await act('survey').click();
  let target;
  for(let i=2;i<40&&!target;i++){
    await f('source').selectOption(String(i));
    const where=await $('[data-target]').evaluate(el=>({x:parseFloat(el.style.left)/100,y:parseFloat(el.style.top)/100,hidden:el.hidden}));
    if(!where.hidden&&where.x>.15&&where.x<.85&&where.y>.15&&where.y<.70)target={...where,id:String(i)};
  }
  assert.ok(target);await f('source').selectOption('1');
  await gesture('point',1-target.x,target.y);
  await page.waitForFunction(({x,y})=>{const el=document.querySelector('[data-aim]');
    return !el.hidden&&Math.abs(parseFloat(el.style.left)/100-x)<.003&&Math.abs(parseFloat(el.style.top)/100-y)<.003;},target);
  await gesture('closed',1-target.x,target.y);
  await page.waitForFunction(id=>document.querySelector('[name=source]').value===id,target.id);
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);const box=await $('[data-space]').boundingBox();
  await $('.cx aside').evaluate(el=>el.scrollTop=el.scrollHeight);assert.deepEqual(await $('[data-space]').boundingBox(),box);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('mobile');
  await page.evaluate(()=>window.lastGL=gl);await $('.cx header a[href="#/spacetime/wormhole"]').click();
  await page.waitForFunction(()=>lastGL.isContextLost()&&tracks.every(t=>t.readyState==='ended')&&workers.size===0);
  await page.goBack();await page.waitForSelector('[data-space][data-ready]');await page.reload();await page.waitForSelector('[data-space][data-ready]');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({chrome:browser.version(),hardware,firstFrame,compute,surveyPerf,observerPerf,box,errors,warnings,info}));
}finally{await browser.close();}
