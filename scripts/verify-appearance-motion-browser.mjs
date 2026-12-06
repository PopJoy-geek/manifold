// Production Chrome acceptance. The video source is synthetic. Real-camera
// gesture acceptance requires an operator in front of a physical camera.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import {projector,scenePosition} from '../src/labs/appearance/projection.js';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const url=(process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/')+'#/spacetime/schwarzschild/appearance';
const screenshots=process.env.APPEARANCE_SCREENSHOTS;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,
  args:['--use-gl=angle','--use-angle='+(process.env.GL_BACKEND||'metal')]});
try{
  if(screenshots) await mkdir(screenshots,{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:960},hasTouch:true});
  page.setDefaultTimeout(15000);
  const errors=[], modelLoads=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  page.on('request',req=>{if(/hand_landmarker\.task/.test(req.url()))modelLoads.push(req.url());});
  await page.addInitScript(()=>{
    window.testTracks=[];
    navigator.mediaDevices.getUserMedia=async()=>{
      const source=document.createElement('canvas');
      source.width=320;source.height=240;
      const graphics=source.getContext('2d');
      graphics.fillStyle='#606975';graphics.fillRect(0,0,320,240);
      const stream=source.captureStream(20);
      graphics.fillStyle='#306e89';graphics.fillRect(100,100,120,60);
      window.testTracks.push(stream.getVideoTracks()[0]);return stream;
    };
  });
  await page.goto(url);
  const $=selector=>page.locator(selector), action=key=>$('[data-science-action="'+key+'"]');
  const shot=async name=>{if(screenshots)await page.screenshot({path:join(screenshots,name+'.png')});};
  const canvas=$('canvas[data-ready=true]');
  await canvas.waitFor();
  await $('[data-action=science]').click();
  await $('#bh-field').fill('39');
  await $('[data-space-view]').selectOption('coordinate');
  await page.waitForTimeout(700);
  const box=await canvas.boundingBox();
  const project=projector({width:box.width,height:box.height,azimuth:.24,inclination:79*Math.PI/180,distance:42,field:39*Math.PI/180});
  const pixel=r=>project.point(scenePosition([0,r,Math.PI/2,Math.PI/2],1));
  const pick=async point=>page.touchscreen.tap(box.x+point[0],box.y+point[1]);
  await pick(pixel(10));
  assert.match(await $('[data-object-menu]').inputValue(),/:B$/);
  await pick(pixel(6));assert.match(await $('[data-object-menu]').inputValue(),/:A$/);
  assert.equal(modelLoads.length,0);
  assert.equal(await page.evaluate(()=>window.testTracks.length),0);
  const scrub=async value=>{
    await $('[data-motion-time]').fill(String(value));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  };
  const inspector=()=>$('.bh-readings').innerText();
  await scrub(5000);
  assert.match(await inspector(),/1\.22474/);
  await pick(pixel(10));
  assert.match(await $('[data-object-menu]').inputValue(),/:B$/);
  await page.waitForFunction(()=>document.querySelector('.bh-readings').textContent.includes('1.34164'));
  await shot('clocks');
  await $('[data-kind]').selectOption('light');
  await $('.bh-science form details summary').click();
  await $('[name=direction]').selectOption('1');
  await action('add').click();
  await scrub(2600);
  assert.equal(await $('[data-object-menu] option').count(),3);
  const last=await canvas.screenshot();
  await scrub(3600);
  assert.ok(!last.equals(await canvas.screenshot()));
  assert.match(await inspector(),/类光/);
  const photonId=await $('[data-object-menu]').inputValue();
  const radius=Number((await $('.bh-readings dt').filter({hasText:/积分坐标|本征坐标/}).locator('xpath=following-sibling::dd[1]').innerText()).split(',')[1]);
  for(const [r,id] of [[6,/:A$/],[10,/:B$/],[radius,new RegExp(photonId+'$')]]){
    await pick(pixel(r));assert.match(await $('[data-object-menu]').inputValue(),id);
  }
  await shot('clocks-and-outgoing-light');
  const withTrails=await canvas.screenshot();
  await $('[data-paths]').uncheck();
  assert.ok(!withTrails.equals(await canvas.screenshot()));
  await $('[data-paths]').check();
  await $('[data-kind]').selectOption('particle');
  await $('[data-run]').click();
  await scrub(6800);
  assert.match(await inspector(),/守恒量/);
  assert.match(await inspector(),/类时/);
  if(!await action('edit').isVisible())await $('.bh-science form details summary').click();
  await action('edit').click();
  const before=await $('[name=r]').inputValue(), particle=await inspector();
  const [gx,gy]=pixel(Number(before)), origin={x:box.x+gx,y:box.y+gy};
  await page.mouse.move(origin.x,origin.y);
  await page.mouse.down();
  await page.mouse.move(origin.x+55,origin.y+11,{steps:7});
  await page.mouse.up();
  assert.notEqual(await $('[name=r]').inputValue(),before);
  assert.equal(await inspector(),particle);
  await action('edit').click();
  await shot('non-radial-fall');
  await action('circular').click();
  assert.equal(await $('[name=r]').inputValue(),'8');
  await $('[data-run]').click();await scrub(5700);
  assert.match(await inspector(),/积分坐标|本征坐标/);
  assert.match(await inspector(),/, 8, /);
  await shot('timelike-orbit');
  await $('[data-kind]').selectOption('horizon');await $('[data-run]').click();await scrub(8500);
  assert.match(await inspector(),/视界内部/);
  assert.match(await $('[data-shared-time]').innerText(),/^T = /);
  await action('emit').click();
  await page.waitForFunction(()=>document.querySelector('[data-object-menu]').options.length===3);
  await scrub(9400);
  await shot('horizon-and-rays');
  await $('[data-kind]').selectOption('photon');await $('[data-run]').click();await scrub(5200);
  assert.match(await inspector(),/光子球附近/);
  await shot('photon-orbit');
  await $('[data-kind]').selectOption('bending');await $('[data-run]').click();await scrub(5900);
  assert.match(await inspector(),/外向分支逃逸/);
  await shot('light-bending');
  await $('[data-action=lang]').click();
  await page.waitForFunction(()=>document.querySelector('.bh-readings').textContent.includes('Causal class'));
  await action('startCam').click();
  await page.waitForFunction(()=>window.testTracks.some(track=>track.readyState==='live'));
  assert.equal(modelLoads.length,1);
  assert.equal(await page.evaluate(()=>window.testTracks.filter(track=>track.readyState==='live').length),1);
  await canvas.evaluate(el=>{window.opticalContext=el.getContext('webgl2');});
  await $('.bh-header a').click();
  await $('.nv-plot').waitFor();
  await page.waitForFunction(()=>window.opticalContext.isContextLost() &&
    window.testTracks.every(track=>track.readyState==='ended'));
  await page.goBack();await canvas.waitFor();
  await page.waitForFunction(()=>document.querySelector('.bh-readings').textContent.includes('Causal class'));
  assert.equal(modelLoads.length,1);
  await page.setViewportSize({width:390,height:844});
  await $('aside.bh-science').evaluate(el=>{el.scrollTop=el.scrollHeight;});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok((await canvas.boundingBox()).height>180);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chrome:browser.version(),clocks:2,simultaneousMarkers:3,touchSelect:true,
    draftOnlyDrag:true,efTimeline:true,circularTimelike:true,photon:true,bending:true,modelLoads:modelLoads.length,
    syntheticStreamRelease:true,webglReleased:true,realCamera:false}));
}finally{await browser.close();}
