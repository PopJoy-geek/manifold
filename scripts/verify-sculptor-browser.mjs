import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/',url=base+'#/geometry/sculptor';
const dir=process.env.SCULPTOR_SCREENSHOTS,browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-gl=angle','--use-angle=metal']});
try{
  if(dir)await mkdir(dir,{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});page.setDefaultTimeout(12000);
  const errors=[],warnings=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  page.on('console',m=>{if(m.type()==='warning')warnings.push(m.text());else if(m.type()==='error'&&!m.text().startsWith('INFO: Created TensorFlow Lite')){errors.push(m.text());console.error(m.text());}});
  await page.addInitScript(()=>{
    window.draws=[];window.tracks=[];const proto=WebGL2RenderingContext.prototype,fn=proto.drawElements;
    proto.drawElements=function(...args){const r=fn.apply(this,args);
      if(args[1]>20000&&this.canvas.closest('.sculpt')){window.latestGL=this;if(window.readZoom){const program=this.getParameter(this.CURRENT_PROGRAM);window.cameraRange=-this.getUniform(program,this.getUniformLocation(program,'modelViewMatrix'))[14];}draws.push(performance.now());}return r;};
    navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=320;c.height=240;const ctx=c.getContext('2d'),s=c.captureStream(20),track=s.getVideoTracks()[0];tracks.push(track);
      const timer=setInterval(()=>{if(track.readyState==='ended')return clearInterval(timer);ctx.fillRect(0,0,320,240);},50);return s;};
  });
  const $=s=>page.locator(s),f=k=>$('[name="'+k+'"]'),act=k=>$('[data-b="'+k+'"]'),canvas=$('.sc-view canvas');
  const shot=async k=>{if(dir)await page.screenshot({path:join(dir,k+'.png')});};
  const until=fn=>page.waitForFunction(fn);
  await page.goto(base+'#/geometry');await $('a[href="#/geometry/sculptor"]').first().waitFor();
  const start=performance.now();await $('a[href="#/geometry/sculptor"]').first().click();await until(()=>window.draws.length>0);
  const firstFrame=performance.now()-start;assert.equal(+(await canvas.getAttribute('data-k')),0);assert.equal(await page.evaluate(()=>tracks.length),0);
  const hw=await page.evaluate(()=>latestGL.getParameter(latestGL.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));
  await shot('flat');await page.reload();await canvas.waitFor();await until(()=>window.draws.length>0);
  const box=await canvas.boundingBox(),cx=box.x+box.width*.50,cy=box.y+box.height*.50;
  await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx,cy-70,{steps:12});await page.mouse.up();
  await until(()=>+document.querySelector('.sculpt canvas').dataset.height>.1);await act('undo').click();await until(()=>+document.querySelector('.sculpt canvas').dataset.height===0);
  await act('redo').click();await until(()=>+document.querySelector('.sculpt canvas').dataset.height>.1);
  await f('name').fill('Acceptance hill');await act('save').click();await act('reset').click();await act('load').click();await until(()=>+document.querySelector('.sculpt canvas').dataset.height>.1);
  await f('name').fill('Saved geometry');await act('rename').click();await act('duplicate').click();assert.equal(await f('library').locator('option').count(),2);
  await act('delete').click();assert.equal(await f('library').locator('option').count(),1);
  const download=page.waitForEvent('download');await act('export').click();const file=await (await download).path();
  await page.reload();await canvas.waitFor();await act('load').click();await until(()=>+document.querySelector('.sculpt canvas').dataset.height>.1);
  await act('reset').click();await f('file').setInputFiles(file);await until(()=>+document.querySelector('.sculpt canvas').dataset.height>.1);
  await f('file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":999}')});await $('.sc-message').waitFor();
  await f('preset').selectOption('hill');await until(()=>+document.querySelector('.sculpt canvas').dataset.k>1);await shot('hill');
  await f('target').selectOption('0');
  await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx,cy-35,{steps:4});await page.mouse.up();
  await until(()=>+document.querySelector('canvas').dataset.height>1.45);assert.match(await $('[data-stroke]').innerText(),/1\/48/);
  await f('preset').selectOption('saddle');await until(()=>+document.querySelector('.sculpt canvas').dataset.k<0);await shot('saddle');
  await f('preset').selectOption('hill');await f('mode').selectOption('K');await shot('curvature');
  for(const mode of ['H','tangent','geodesic','transport','deviation','spacetime']){
    await f('mode').selectOption(mode);
    if(['H','tangent'].includes(mode))continue;
    await act('run').click();await until(()=>document.querySelector('[data-result]').textContent.length>10);
    assert.match(await $('[data-result]').textContent(),/completed/);
    if(mode!=='spacetime')await shot(mode);
    if(mode==='deviation')assert.match(await $('[data-result]').textContent(),/K\(λ\)/);
    if(mode==='spacetime'){await f('causal').selectOption('null');await act('run').click();await until(()=>document.querySelector('[data-result]').textContent.includes('null'));}
  }
  await f('mode').selectOption('geodesic');await act('run').click();await act('play').click();
  await page.evaluate(()=>draws.length=0);await until(()=>draws.length>=91);
  const perf=await page.evaluate(()=>{const v=draws.slice(0,91),d=v.slice(1).map((x,i)=>x-v[i]).sort((a,b)=>a-b);return {fps:90000/(v[90]-v[0]),p95:d[85]};});
  await act('play').click();await act('sculpt').click();await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx,cy-40,{steps:4});await page.mouse.up();
  assert.equal(await $('[data-result]').textContent(),'');
  await f('mode').selectOption('shape');await act('reset').click();await f('depth').selectOption('depth');
  await act('camera').click();await until(()=>tracks.some(t=>t.readyState==='live'));
  await until(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('vision_bundle-')));
  await page.evaluate(async()=>{const u=performance.getEntriesByType('resource').find(r=>r.name.includes('vision_bundle-')).name;
    const {HandLandmarker}=await import(u);HandLandmarker.prototype.detectForVideo=()=>({landmarks:window.palms??(window.hand?[window.hand]:[])});});
  async function hand(kind,span=.16,x=.5){await page.evaluate(({kind,span,x})=>{
    const y=.50,h=Array.from({length:21},()=>({x,y:y+.11}));
    h[0]={x,y:y+.23};h[5]={x:x-span/2,y:y+.14};h[17]={x:x+span/2,y:y+.14};
    for(const tip of [8,12,16,20]){h[tip]={x,y:kind==='palm'||tip===8?y:y+.17};h[tip-2]={x,y:y+.10};}
    h[4]={x:x+(kind==='held'?.006:.16),y};window.hand=h;window.inputAt=performance.now();},{kind,span,x});}
  await hand('palm',.16,.43);await page.waitForTimeout(520);await hand('palm',.16,.51);await until(()=>draws.at(-1)>inputAt);
  await page.evaluate(()=>window.readZoom=true);
  await hand('palm',.16,.54);await until(()=>window.cameraRange>0);
  const initialRange=await page.evaluate(()=>cameraRange);
  async function openPair(halfSpan){
    await page.evaluate(d=>{window.palms=[.5-d,.5+d].map(x=>hand.map(p=>({...p,x:p.x+x-hand[8].x})));},halfSpan);
  }
  await openPair(.16);await page.waitForTimeout(540);await openPair(.25);
  await page.waitForFunction(r=>cameraRange<r*.83,initialRange);
  await openPair(.17);await page.waitForTimeout(360);await openPair(.11);
  await page.waitForFunction(r=>cameraRange>r*1.10,initialRange);
  assert.match(await $('[data-stroke]').textContent(),/0\/48/);
  assert.equal(+(await canvas.getAttribute('data-height')),0);
  await page.evaluate(()=>{window.readZoom=false;window.palms=null;});
  await hand('point');await page.waitForTimeout(300);await hand('held');await until(()=>document.querySelector('[data-stroke]').textContent.includes('塑形中'));
  await hand('held',.23);await until(()=>+document.querySelector('canvas').dataset.height>.15);const latency=await page.evaluate(()=>performance.now()-inputAt);
  await shot('hand-synthetic');const costs=await canvas.evaluate(e=>({surfaceMs:+e.dataset.updateMs,curvatureMs:+e.dataset.curvatureMs}));
  await hand('held',.115);await until(()=>+document.querySelector('canvas').dataset.height<-.1);await hand('point');await page.waitForTimeout(300);
  assert.match(await $('[data-stroke]').textContent(),/1\/48/);await act('off').click();await until(()=>tracks.every(t=>t.readyState==='ended'));
  await page.setViewportSize({width:390,height:844});await f('preset').selectOption('multi');
  const mobile=await canvas.boundingBox();const cdp=await page.context().newCDPSession(page);
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const x=mobile.x+mobile.width*.5,y=mobile.y+mobile.height*.52;
  await touch('touchStart',[{x,y}]);await touch('touchMove',[{x,y:y-40}]);await touch('touchEnd',[]);
  await until(()=>document.querySelector('[data-stroke]').textContent.includes('4/48'));
  await $('.sculpt aside').evaluate(e=>e.scrollTop=e.scrollHeight);assert.deepEqual(await canvas.boundingBox(),mobile);await shot('mobile');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await act('lang').click();assert.match(await $('h1').innerText(),/Geometry Sculptor/);
  await act('camera').click();await until(()=>tracks.length===2&&tracks.some(t=>t.readyState==='live'));
  await page.evaluate(()=>window.retired=latestGL);await $('.sculpt header a').first().click();await until(()=>retired.isContextLost()&&tracks.every(t=>t.readyState==='ended'));
  await page.goBack();await until(()=>document.querySelector('.sculpt canvas')?.dataset.ready==='true');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({chrome:browser.version(),hardware:hw,firstFrame,perf,latency,costs,mobile,errors,warnings}));
}finally{await browser.close();}
