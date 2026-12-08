import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-gl=angle','--use-angle=metal']});
try{
  const page=await browser.newPage({viewport:{width:1366,height:850},hasTouch:true});page.setDefaultTimeout(18000);
  const errors=[],nativeInfo=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e);});page.on('console',msg=>{if(msg.type()==='error'){if(msg.text()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')nativeInfo.push(msg.text());else errors.push(msg.text());console.error(msg.text());}});
  const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/',dir=process.env.WORMHOLE_SCREENSHOTS;
  if(dir)await mkdir(dir,{recursive:true});
  const shot=async name=>{if(dir){await page.waitForTimeout(180);await page.screenshot({path:join(dir,name+'.png')});}};
  await page.addInitScript(()=>{
    const workers=new Set(),Native=Worker;window.workers=workers;window.streams=[];window.draws=0;window.lastDraw=0;
    window.Worker=class extends Native{constructor(...args){super(...args);if(location.hash.endsWith('wormhole'))workers.add(this);}terminate(){workers.delete(this);super.terminate();}};
    const draw=WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements=function(...args){const lut=window.measureTable&&this.canvas.dataset.display==='appearance'&&this.getParameter(this.VIEWPORT)[2]===2048;
      const start=lut?performance.now():0,v=draw.apply(this,args);
      if(lut){const pixel=new Float32Array(4);this.readPixels(1024,0,1,1,this.RGBA,this.FLOAT,pixel);
        window.tableLatency=performance.now()-start;window.measureTable=false;}
      if(this.canvas.dataset.display==='appearance'){
      if(!this.getParameter(this.FRAMEBUFFER_BINDING)){
        window.draws++;window.lastDraw=performance.now();window.displayTimes?.push(window.lastDraw);
      }if(window.imageRead){
        const p=new Uint8Array(32*32*4);this.readPixels(Math.floor(this.drawingBufferWidth/2)-16,Math.floor(this.drawingBufferHeight/2)-16,32,32,this.RGBA,this.UNSIGNED_BYTE,p);
        window.imageData=Array.from(p);window.imageRead=false;
      }}return v;};
    navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=320;c.height=240;
      const ctx=c.getContext('2d'),stream=c.captureStream(20),track=stream.getVideoTracks()[0];window.streams.push(track);let i=0;
      const timer=setInterval(()=>{if(track.readyState==='ended')return clearInterval(timer);ctx.fillStyle=++i%2?'#555':'#777';ctx.fillRect(0,0,320,240);},50);
      return stream;};
  });
  const $=s=>page.locator(s),field=k=>$('[name='+k+']'),act=k=>$('[data-action='+k+']'),pane=k=>$('[data-pane='+k+']');
  const ready=()=>page.waitForFunction(()=>document.querySelector('.wm')?.dataset.run);
  const readyImage=()=>page.waitForFunction(()=>document.querySelector('[data-display=appearance]')?.dataset.ready);
  const scrub=v=>field('fraction').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},v);
  const go=async k=>{await act(k).click();await ready();};
  const mode=async k=>{await field('experiment').selectOption(k);await ready();};
  const start=performance.now();await page.goto(base+'#/spacetime/wormhole');await readyImage();
  const firstFrame=performance.now()-start;
  await page.evaluate(()=>window.oldGL=document.querySelector('[data-display=appearance]').getContext('webgl2'));
  const hardware=await page.evaluate(()=>{const ext=oldGL.getExtension('WEBGL_debug_renderer_info');return ext?oldGL.getParameter(ext.UNMASKED_RENDERER_WEBGL):oldGL.getParameter(oldGL.RENDERER);});
  assert.equal(await $('h1').innerText(),'虫洞探索器');assert.equal(await page.evaluate(()=>streams.length),0);
  await shot('external');await act('lang').click();
  const verifyRay=async(x,y)=>{
    const el=$('[data-display=appearance]'),box=await el.boundingBox();
    await el.click({position:{x:x*box.width,y:y*box.height}});
    const info=await pane('appearance').evaluate(p=>({...p.dataset}));assert.notEqual(info.gpuAngle,'');
    const error=Math.abs(+info.gpuAngle-Number(info.reference));assert.ok(error<.018,'GPU angle residual '+error);return {side:+info.side,angle:+info.gpuAngle,error};
  };
  const cross=await verifyRay(.5,.5),back=await verifyRay(.85,.45);
  assert.equal(cross.side,-1);assert.equal(back.side,1);
  const rect=await $('[data-display=appearance]').boundingBox();
  const ringX=.5+.5*Math.tan(Math.asin(.995/Math.hypot(1,2.8)))/(rect.width/rect.height*Math.tan(67*Math.PI/360));
  const winding=await verifyRay(ringX,.5);assert.ok(winding.angle>2*Math.PI);
  await field('observer').fill('-2.8');await field('observer').press('Tab');const fromB=await verifyRay(.5,.5);assert.equal(fromB.side,1);
  await field('observer').fill('2.8');await field('observer').press('Tab');
  await scrub(.28);assert.match(await $('[data-ray]').innerText(),/νᵣ\/νₑ =/);
  const ox=rect.x+.5*rect.width,oy=rect.y+.5*rect.height;
  await page.mouse.move(ox,oy);await page.mouse.down();await page.mouse.move(ox+8,oy);await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('[data-ray]').textContent.includes('νᵣ/νₑ ='));
  await field('camera').selectOption('follow');await scrub(.36);await shot('approach');
  const pixelsAt=async f=>{await page.evaluate(()=>window.imageRead=true);await scrub(f);
    return page.evaluate(()=>window.imageData);};
  const beforeThroat=await pixelsAt(.36),afterThroat=await pixelsAt(.9);
  assert.ok(new Set(beforeThroat).size>12);assert.notDeepEqual(beforeThroat,afterThroat);
  const id=await $('.wm').getAttribute('data-run');await scrub(.438);await shot('throat');
  await scrub(.9);await shot('universe-b');assert.match(await $('[data-object]').innerText(),/Worldline event · B/);
  await go('split');assert.equal(await $('.wm').getAttribute('data-run'),id);await shot('split');
  await go('spatial');assert.ok(await page.evaluate(()=>oldGL.isContextLost()));
  await shot('embedding');await $('[data-layers] summary').click();await field('grid').uncheck();await field('grid').check();
  const canvas=$('[data-display=spatial]');await canvas.click({position:{x:(await canvas.boundingBox()).width*.53,y:(await canvas.boundingBox()).height*.49}});
  await go('spacetime');assert.equal(await $('svg[data-display=spacetime] path').count()>0,true);
  await mode('light');await scrub(1);assert.match(await $('[data-signal]').innerText(),/Reception event/);
  await mode('critical');await scrub(1);assert.match(await $('[data-object]').innerText(),/Worldline event · A/);
  await mode('orbit');await scrub(1);assert.match(await $('[data-object]').innerText(),/Throat/);
  await mode('energy');await $('[data-field]').filter({hasText:'NEC  violated'}).waitFor();
  const runButton=$('form button[type=submit]');await field('a').fill('1.5');await field('alpha').fill('.18');await runButton.click();await ready();
  await $('[data-field]').filter({hasText:'NEC  violated'}).waitFor();await shot('energy');
  const before=await $('.wm').getAttribute('data-run');await field('L').fill('7');await runButton.click();
  assert.equal(await $('.wm').getAttribute('data-run'),before);assert.match(await $('[data-error]').innerText(),/momentum/);
  await field('model').selectOption('er');await ready();assert.equal(await act('appearance').isVisible(),false);
  await go('split');await scrub(1);assert.match(await $('[data-object]').innerText(),/· II/);await shot('er-bridge');
  await field('chart').selectOption('kruskal');await mode('erLight');await scrub(1);assert.match(await $('[data-object]').innerText(),/radial-cutoff/);
  await field('model').selectOption('ellis');await ready();await readyImage();
  await field('alpha').fill('0');await field('a').fill('1');await runButton.click();await readyImage();
  await field('camera').selectOption('follow');await scrub(.23);
  await page.evaluate(()=>window.displayTimes=[]);await act('play').click();
  const perf=await page.evaluate(async()=>{const times=[];await new Promise(resolve=>{function f(t){times.push(t);if(times.length>=91)resolve();else requestAnimationFrame(f);}requestAnimationFrame(f);});
    const ds=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);const d=window.displayTimes.filter(t=>t>=times[0]&&t<=times.at(-1)),gaps=d.slice(1).map((v,i)=>v-d[i]).sort((a,b)=>a-b);
    if(d.length<3)throw Error('No continuous optical playback');
    return {fps:(d.length-1)*1000/(d.at(-1)-d[0]),p95:gaps[Math.ceil(.95*gaps.length)-1],renderedFrames:d.length,rafFps:90000/(times.at(-1)-times[0]),rafP95:ds[85],heap:performance.memory?.usedJSHeapSize};});
  await act('play').click();await field('camera').selectOption('external');
  await page.evaluate(()=>window.measureTable=true);
  await field('observer').fill('2.75');await field('observer').press('Tab');
  const tableLatency=await page.evaluate(()=>window.tableLatency);assert.ok(tableLatency>=0);
  const rayLatency=await page.evaluate(()=>{const start=performance.now();
    for(let i=0;i<12;i++){
      // A real click already tested pointer capture. A timeline edit forces the same GPU probe/readback.
      const el=document.querySelector('[name=fraction]');el.value=.2+i*.003;el.dispatchEvent(new Event('input',{bubbles:true}));}
    return (performance.now()-start)/12;});
  await $('details').filter({has:act('start')}).locator('summary').click();await act('start').click();await page.waitForFunction(()=>streams.some(t=>t.readyState==='live'));
  await page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/vision_bundle-')).name;
    const {HandLandmarker}=await import(url);HandLandmarker.prototype.detectForVideo=()=>({landmarks:window.hand?[window.hand]:[]});});
  async function gesture(kind,x,y){
    await page.evaluate(({kind,x,y})=>{const h=Array.from({length:21},()=>({x,y:y+.1}));
      h[0]={x,y:y+.22};h[5]={x:x-.07,y:y+.14};h[17]={x:x+.07,y:y+.14};
      for(const tip of [8,12,16,20]){h[tip]={x,y:kind==='palm'||tip===8?y:y+.16};h[tip-2]={x,y:y+.09};}
      h[4]={x:x+(kind==='closed'?.005:.13),y};window.hand=h;window.inputAt=performance.now();},{kind,x,y});
  }
  await gesture('palm',.45,.42);await page.waitForTimeout(350);
  const count=await page.evaluate(()=>draws);await gesture('palm',.58,.48);
  await page.waitForFunction(n=>draws>n&&lastDraw>=inputAt,count);const gestureLatency=await page.evaluate(()=>lastDraw-inputAt);
  await gesture('point',.3,.32);await page.waitForTimeout(350);const selection=await $('[data-ray]').innerText();
  await gesture('closed',.3,.32);await page.waitForFunction(s=>document.querySelector('[data-ray]').textContent!==s,selection);
  await page.setViewportSize({width:390,height:844});await go('split');
  const mobile=await pane('appearance').boundingBox();await $('.wm aside').evaluate(el=>el.scrollTop=el.scrollHeight);assert.deepEqual(await pane('appearance').boundingBox(),mobile);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('mobile');
  await page.evaluate(()=>{window.contexts=[...document.querySelectorAll('.wm canvas')].map(c=>c.getContext('webgl2'));});
  await $('.wm header a[href="#/spacetime/white-hole"]').click();await page.waitForFunction(()=>contexts.every(gl=>gl.isContextLost())&&!workers.size&&streams.every(t=>t.readyState==='ended'));
  await page.goBack();await ready();await page.reload();await readyImage();assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chrome:browser.version(),hardware,firstFrame,perf,tableLatency,rayLatency,gestureLatency,cross,back,winding,fromB,mobile,nativeInfo,errors}));
}finally{await browser.close();}
