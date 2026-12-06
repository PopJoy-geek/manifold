// Production Chrome acceptance. The video source is synthetic. Real-camera
// gesture acceptance requires an operator in front of a physical camera.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import {projector,scenePosition,velocityEndpoint} from '../src/labs/appearance/projection.js';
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
    window.testTracks=[];window.sceneContexts=new Set();
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...options){
      const context=getContext.call(this,type,...options);
      if(context && type==='webgl2' && this.closest('.bh-field'))window.sceneContexts.add(context);
      return context;
    };
    navigator.mediaDevices.getUserMedia=async()=>{
      const source=document.createElement('canvas');
      source.width=320;source.height=240;
      const graphics=source.getContext('2d');
      graphics.fillStyle='#606975';graphics.fillRect(0,0,320,240);
      const stream=source.captureStream(20);
      graphics.fillStyle='#306e89';graphics.fillRect(100,100,120,60);
      const track=stream.getVideoTracks()[0];window.testTracks.push(track);
      let pulse=false;
      const timer=setInterval(()=>{
        if(track.readyState==='ended'){clearInterval(timer);return;}
        graphics.fillStyle=pulse?'white':'black';pulse=!pulse;graphics.fillRect(0,0,2,2);
      },50);
      return stream;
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
  await $('[data-kind]').selectOption('clocks');await $('[data-run]').click();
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
  // Supply synthetic landmarks at the inference boundary. The production tracker,
  // recognizer, hit testing and controls still process every video frame.
  await page.evaluate(async ()=>{
    const url=performance.getEntriesByType('resource').find(entry=>entry.name.includes('/vision_bundle-')).name;
    const {HandLandmarker}=await import(url);
    const original=HandLandmarker.prototype.detectForVideo;
    HandLandmarker.prototype.detectForVideo=()=>({landmarks:window.testPalms ?? (window.fakeHand?[window.fakeHand]:[])});
    window.restoreInference=()=>{HandLandmarker.prototype.detectForVideo=original;};
  });
  async function pose(x,y,closed){
    await page.evaluate(({x,y,closed})=>{
      const box=document.querySelector('.bh-field canvas').getBoundingClientRect();
      const bottom=Math.max(box.bottom,...['[data-motion-time]','[data-science-action=play]'].map(s=>document.querySelector(s).getBoundingClientRect().bottom));
      const tx=1-(.06+.88*(x-box.left)/box.width),ty=.06+.88*(y-box.top)/(bottom-box.top);
      const dy=ty>.70?-.22:.22;
      const h=Array.from({length:21},()=>({x:tx,y:ty+dy*.55}));
      h[0]={x:tx,y:ty+dy};h[5]={x:tx-.07,y:ty+dy*.7};h[17]={x:tx+.07,y:ty+dy*.7};
      h[8]={x:tx,y:ty};h[6]={x:tx,y:ty+dy*(closed?.04:.4)};
      h[4]={x:tx+(closed?.008:.10),y:ty};
      window.fakeHand=h;
    },{x,y,closed});
  }
  const feedback=$('.bh-pinch-status');
  const waitFeedback=text=>feedback.filter({hasText:text}).waitFor();
  await $('[data-kind]').selectOption('clocks');await $('[data-run]').click();await scrub(5000);
  const [bx,by]=pixel(10);
  await pose(box.x+bx,box.y+by,false);await waitFeedback('Object targeted');
  await pose(box.x+bx+9,box.y+by,true);await waitFeedback('Pinch selected');
  assert.match(await $('[data-object-menu]').inputValue(),/:B$/);
  const pb=await action('play').boundingBox(),px=pb.x+pb.width/2,py=pb.y+pb.height/2;
  await pose(px,py,false);await waitFeedback('Playback targeted');
  await pose(px,py,true);await waitFeedback('Playback toggled');
  await page.waitForTimeout(350);assert.match(await action('play').innerText(),/Pause/);
  const bar=await $('[data-motion-time]').boundingBox(),sy=bar.y+bar.height/2;
  await pose(bar.x+.33*bar.width,sy,false);await waitFeedback('Timeline targeted');
  await pose(bar.x+.33*bar.width,sy,true);await waitFeedback('Holding timeline');
  for(const fraction of [.40,.48,.56,.65]){
    await pose(bar.x+fraction*bar.width,sy,true);await page.waitForTimeout(100);
  }
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('[data-motion-time]').value)-6500)<150);
  async function palms(xs,dy=0,fist=false){
    await page.evaluate(({xs,dy,fist})=>{
      window.testPalms=xs.map(x=>{
        const h=Array.from({length:21},()=>({x,y:.57+dy}));
        h[0]={x,y:.78+dy};h[5]={x:x-.075,y:.58+dy};h[17]={x:x+.075,y:.58+dy};
        for(const tip of [8,12,16,20]){
          h[tip]={x:x+(tip-8)*.002,y:(fist?.69:.31)+dy};
          h[tip-2]={x:h[tip].x,y:.5+dy};
        }
        h[4]={x:x-.12,y:.42+dy};return h;
      });
    },{xs,dy,fist});
  }
  const state=phase=>page.locator('[data-gesture-state="'+phase+'"]').waitFor();
  await palms([.45]);await state('CameraOrbit');
  const inc=await $('#bh-inclination').inputValue();await palms([.49],.08);
  await page.waitForFunction(old=>document.querySelector('#bh-inclination').value!==old,inc);
  await palms([.25,.65]);await state('CameraZoom');
  const fieldBefore=await $('#bh-field').inputValue();await palms([.21,.70]);
  await page.waitForFunction(old=>document.querySelector('#bh-field').value!==old,fieldBefore);
  await $('[data-action=orbit]').click();
  await palms([.24],0,true);await state('CameraPaused');
  assert.equal(await $('[data-action=orbit]').getAttribute('aria-pressed'),'false');
  await palms([]);await state('TrackingLost');
  await page.evaluate(()=>{window.testPalms=null;window.fakeHand=null;});
  await $('[data-action=reset]').click();await $('#bh-field').fill('39');await page.waitForTimeout(650);
  const latencies=[];
  async function pinchAt(x,y,aimMessage,phase){
    await pose(x,y,false);await waitFeedback(aimMessage);
    const start=performance.now();await pose(x,y,true);await waitFeedback(phase);
    latencies.push(performance.now()-start);
  }
  async function command(name){
    const el=$('[data-hand-command='+name+']');
    if(!await el.isVisible())await command('tools');
    const r=await el.boundingBox();
    const x=r.x+r.width/2,y=r.y+r.height/2;
    await pose(x,y,false);
    await page.locator('[data-hand-phase="aim-control"][data-hand-target="'+name+'"]').waitFor();
    const start=performance.now();
    await pose(x,y,true);
    await page.locator('[data-hand-phase=control][data-hand-target="'+name+'"]').waitFor();
    latencies.push(performance.now()-start);
  }
  await $('[data-kind]').selectOption('particle');await $('[data-run]').click();await scrub(2800);
  await $('[data-space-view]').selectOption('optical');
  await action('arrive').click();
  const ring=$('.bh-source-target');
  await ring.waitFor();const image=await ring.boundingBox();
  await pinchAt(image.x+image.width/2,image.y+image.height/2,'Object targeted','Pinch selected');
  await shot('hand-01-optical-selection');
  const identity=await $('[data-object-menu]').inputValue();
  assert.match(await inspector(),/νₒ/);
  await command('cycleView');
  assert.equal(await $('[data-space-view]').inputValue(),'coordinate');
  assert.equal(await $('[data-object-menu]').inputValue(),identity);
  await command('edit');
  await shot('hand-02-coordinate-edit');
  const initialRadius=Number(await $('[name=r]').inputValue());
  const [lx,ly]=pixel(initialRadius);
  await pinchAt(box.x+lx,box.y+ly,'Launch handle targeted','Holding launch');
  await pose(box.x+lx+23,box.y+ly+2,true);
  await page.waitForFunction(r=>Math.abs(Number(document.querySelector('[name=r]').value)-r)>.1,initialRadius);
  await shot('hand-02b-position-draft');
  const launch=await page.evaluate(()=>Object.fromEntries(['r','m','phi','ur','uphi'].map(k=>[k,Number(document.querySelector('[name='+k+']').value)])));
  const velocity=project.point(velocityEndpoint(launch));
  // A ring is picked on its mesh surface, a few pixels outward from its centre.
  const vx=box.x+velocity[0]+5,vy=box.y+velocity[1];
  await pinchAt(vx,vy,'Velocity handle targeted','Dragging initial velocity');
  await pose(vx+25,vy+3,true);
  await page.waitForFunction(ur=>Number(document.querySelector('[name=ur]').value)!==ur,launch.ur);
  await shot('hand-03-velocity-draft');
  const oldConstants=await $('.bh-readings dt').filter({hasText:'Constants (E, L)'}).first().locator('xpath=following-sibling::dd[1]').innerText();
  await command('confirm');
  await $('[data-solve-status][data-result=accepted]').waitFor().catch(async err=>{
    console.error(await page.locator('[data-solve-status],[data-motion-error],.bh-pinch-status').allTextContents());throw err;
  });
  await scrub(2800);
  assert.notEqual(await $('.bh-readings dt').filter({hasText:'Constants (E, L)'}).first().locator('xpath=following-sibling::dd[1]').innerText(),oldConstants);
  await shot('hand-04-recalculated');
  await command('restore');await $('[data-solve-status]').filter({hasText:'Original launch restored'}).waitFor();
  assert.equal(Number(await $('[name=ur]').inputValue()),launch.ur);
  assert.equal(Number(await $('[name=r]').inputValue()),initialRadius);
  await shot('hand-05-restored');
  await command('togglePaths');assert.equal(await $('[data-paths]').isChecked(),false);
  await command('toggleObject');assert.equal(await $('[data-visible]').isChecked(),false);
  await command('reset');await page.waitForFunction(()=>document.querySelector('[data-motion-time]').value==='0');
  await command('nextKind');await command('run');
  await page.evaluate(()=>{window.fakeHand=null;});
  await $('[data-gesture-state]').filter({hasText:'Tracking lost'}).waitFor();
  const sorted=latencies.toSorted((a,b)=>a-b);
  console.log('Synthetic pinch to visible UI (ms)',JSON.stringify({n:sorted.length,median:sorted[Math.floor(sorted.length/2)],max:sorted.at(-1)}));
  await page.evaluate(()=>{window.fakeHand=null;window.restoreInference();});
  assert.equal(await page.evaluate(()=>window.sceneContexts.size),1);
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
    syntheticLandmarkPinch:true,syntheticStreamRelease:true,webglReleased:true,realCamera:false}));
}finally{await browser.close();}
