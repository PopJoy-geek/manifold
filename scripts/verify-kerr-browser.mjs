// Production WebGL pixels vs an independent CPU polar-coordinate integration.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {cameraRay,integrate,diskShift} from '../src/math/lorentzian/spacetimes/kerrGeodesics.js';
import {isco} from '../src/math/lorentzian/spacetimes/kerr.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-gl=angle','--use-angle=metal']});
const shots=process.env.KERR_SCREENSHOTS;
try{
  if(shots)await mkdir(shots,{recursive:true});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const $=sel=>page.locator(sel),act=k=>$('[data-action="'+k+'"]'),opt=$('[data-optical]');
  await page.addInitScript(()=>{
    window.tracks=[];window.detectorLoads=0;window.frameCosts=[];
    window.kerrWorkers=new Set();window.kerrFrames=new Set();
    const OriginalWorker=window.Worker;
    window.Worker=class extends OriginalWorker{
      constructor(...args){super(...args);if(location.hash==='#/spacetime/kerr')window.kerrWorkers.add(this);}
      terminate(){window.kerrWorkers.delete(this);super.terminate();}
    };
    const raf=window.requestAnimationFrame.bind(window),caf=window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>{
      const id=raf(t=>{window.kerrFrames.delete(id);fn(t);});
      if(location.hash==='#/spacetime/kerr')window.kerrFrames.add(id);
      return id;
    };
    window.cancelAnimationFrame=id=>{window.kerrFrames.delete(id);caf(id);};
    const draw=WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays=function(...args){
      if(!this.canvas.hasAttribute('data-optical'))return draw.apply(this,args);
      const start=performance.now();draw.apply(this,args);
      // Synchronize only during the benchmark so this includes GPU completion.
      const px=new Uint8Array(4);this.readPixels(0,0,1,1,this.RGBA,this.UNSIGNED_BYTE,px);
      window.frameCosts.push({ms:performance.now()-start,at:performance.now(),w:this.canvas.width,h:this.canvas.height});
    };
    navigator.mediaDevices.getUserMedia=async()=>{
      const video=document.createElement('canvas');video.width=320;video.height=240;
      const ctx=video.getContext('2d'),stream=video.captureStream(20),track=stream.getVideoTracks()[0];window.tracks.push(track);
      let n=0;const timer=setInterval(()=>{if(track.readyState==='ended'){clearInterval(timer);return;}
        ctx.fillStyle=++n%2?'#888':'#111';ctx.fillRect(0,0,320,240);},50);
      return stream;
    };
  });
  page.on('request',req=>{if(req.url().endsWith('hand_landmarker.task'))page.evaluate(()=>window.detectorLoads++).catch(()=>{});});
  const shot=async name=>{if(shots)await page.screenshot({path:join(shots,name+'.png')});};
  async function settled(){
    await page.waitForFunction(()=>{
      const canvas=document.querySelector('[data-optical]');return canvas?.width>=canvas?.clientWidth*.90 && canvas.dataset.ready;
    });
    await page.waitForTimeout(240);
  }
  async function change(key,value){
    const start=await page.evaluate(()=>window.frameCosts.length);
    await $('[name='+key+']').evaluate((el,value)=>{
      el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));
    },String(value));
    await page.waitForFunction(start=>window.frameCosts.length>=start+2,start);
  }
  await page.goto(base+'#/spacetime/kerr');await settled();
  assert.equal(await $('[data-error]').innerText(),'');assert.equal(await page.evaluate(()=>window.tracks.length),0);
  await shot('optical');
  const first=await page.evaluate(()=>window.frameCosts.slice(0,2));
  assert.equal(await $('[name=chi]').inputValue(),'0.7');
  await act('lang').click();await $('.kr h1').filter({hasText:'Kerr black hole'}).waitFor();
  // Read native GL pixels at their actual pixel-centre direction, before overlays.
  async function pixels(points){
    return opt.evaluate((el,points)=>{
      const gl=el.getContext('webgl2');
      return points.map(([x,y])=>{
        const i=Math.floor((el.width+x*el.height)/2),j=Math.floor((1+y)*el.height/2),px=new Uint8Array(4);
        gl.readPixels(i,j,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        return {x:(2*i+1-el.width)/el.height,y:(2*j+1-el.height)/el.height,rgb:Array.from(px.slice(0,3))};
      });
    },points);
  }
  const grid=[];
  for(let y=-.58;y<=.59;y+=.145)for(let x=-.78;x<=.79;x+=.0975)grid.push([x,y]);
  let compared=0;
  for(const chi of [0,.7,-.7,.998,-.998]){
    await change('mode','captureMap');await change('chi',chi);
    for(const {x,y,rgb} of await pixels(grid)){
      const ray=cameraRay({chi,inclination:72},x,y),trace=integrate(ray,{step:.001});
      assert.ok(['escaped','horizon-limit'].includes(trace.reason),JSON.stringify({chi,x,y,reason:trace.reason}));
      assert.deepEqual(rgb,trace.reason==='escaped'?[0,255,0]:[255,0,0],JSON.stringify({chi,x,y,rgb,reason:trace.reason}));
      compared++;
    }
  }
  await change('chi',.7);await change('mode','shiftMap');
  const points=[[.55,.05],[-.32,.05],[-.5,.1],[.65,.2],[.1,.2],[.3,-.3]];
  const shifts=[];
  for(const {x,y,rgb} of await pixels(points)){
    const ray=cameraRay({chi:.7,inclination:72},x,y),trace=integrate(ray,{step:.0006});
    const hit=trace.crossings.find(h=>h.r>=isco(1,.7) && h.r<=19);
    const shift=hit?diskShift(ray,hit.r):0;
    assert.ok(Math.abs(rgb[0]/255-shift/(1+shift))<.006,JSON.stringify({x,y,shift,rgb}));
    if(hit)shifts.push({order:hit.order,g:shift});
  }
  assert.ok(shifts.some(h=>h.order===1));assert.ok(shifts.some(h=>h.order===0));
  await change('mode','skyMap');
  for(const {x,y,rgb} of await pixels([[.82,.29],[-.68,.45],[-.57,-.35],[.7,-.42]])){
    const trace=integrate(cameraRay({chi:.7,inclination:72,azimuth:.24},x,y),{step:.0005});
    assert.equal(trace.reason,'escaped');
    const end=trace.samples.at(-1),phase=end[3]/(2*Math.PI),longitude=phase-Math.floor(phase);
    assert.ok(Math.abs(longitude-rgb[0]/255)<.005 && Math.abs(end[2]/Math.PI-rgb[1]/255)<.005,JSON.stringify({x,y,rgb,end}));
  }
  await change('mode','order');await shot('image-order');
  const higher=await opt.evaluate(el=>{
    const gl=el.getContext('webgl2'),data=new Uint8Array(el.width*el.height*4),points=[];
    gl.readPixels(0,0,el.width,el.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
    for(let i=0;i<data.length;i+=4)if(data[i]===92 && data[i+1]===255 && data[i+2]===181){
      const col=(i/4)%el.width,row=Math.floor(i/4/el.width);
      points.push([(2*col+1-el.width)/el.height,(2*row+1-el.height)/el.height]);
    }
    return points;
  });
  assert.ok(higher.length>0);
  const confirmedHigher=higher.filter(([x,y])=>{
    const ray=cameraRay({chi:.7,inclination:72},x,y);
    const hit=integrate(ray,{step:.0005}).crossings.find(h=>h.r>=isco(1,.7) && h.r<=19);
    return hit && hit.order>=2;
  }).length;
  assert.ok(confirmedHigher>0);
  await change('mode','image');
  await act('dual').click();await settled();
  const coordinate=$('[data-diagram]'),left=await opt.boundingBox(),right=await coordinate.boundingBox();
  assert.ok(left.x+left.width<=right.x+1 && Math.abs(left.y-right.y)<1);
  // A real click is interpreted in the optical pane's own image plane.
  const cx=Math.floor(left.x+.72*left.width),cy=Math.floor(left.y+.43*left.height);
  const span=Math.min(left.width,left.height);
  const expected=cameraRay({chi:.7,inclination:72},(2*(cx-left.x)-left.width)/span,(left.height-2*(cy-left.y))/span);
  await page.mouse.click(cx,cy);
  await page.waitForFunction(L=>{
    const line=document.querySelector('[data-detail]').textContent.match(/Lz\s+([^\s]+)/);
    return line && Math.abs(Number(line[1])-L)<.0001;
  },expected.L);
  await act('play').click();await page.waitForTimeout(250);await act('play').click();
  assert.ok(Number(await $('[name=fraction]').inputValue())>0);
  assert.equal(await act('dual').getAttribute('aria-pressed'),'true');
  await shot('dual-desktop');
  await act('optical').click();await settled();assert.equal(await coordinate.isVisible(),false);
  await act('compare').click();assert.equal(await $('[name=chi]').inputValue(),'0');
  await act('compare').click();await settled();
  await opt.click({position:{x:Math.round((await opt.boundingBox()).width*.7),y:190}});
  await $('[data-detail]').filter({hasText:'Lz'}).waitFor();
  await act('rayPath').click();await $('[data-diagram]').waitFor();
  for(const kind of ['prograde','infall','capture','escape','retrograde']){
    await $('[name=kind]').selectOption(kind);await act('run').click();
    await $('[data-beacon][data-state=received]').waitFor();
    await page.waitForFunction(()=>document.querySelector('.kr-image-track path').getAttribute('d')?.includes('L'));
    const readout=await $('[data-beacon]').textContent();
    assert.match(readout,/Emitted tₑ\/M = 0 .*Arrives tₒ\/M = [1-9]/);
    assert.equal(await act('dual').getAttribute('aria-pressed'),'true');
  }
  const beacon=$('.kr-image-track circle'),startX=await beacon.getAttribute('cx');
  await change('field',17);
  await $('[name=fraction]').fill('0.1');
  await $('[data-beacon][data-state=offscreen]').waitFor();
  assert.equal(await beacon.isVisible(),false);
  await change('field',38);
  await $('[name=fraction]').fill('0.03');
  const eventReadout=await $('[data-sample]').textContent(),stamp=Number(eventReadout.split('   ')[1]);
  await page.waitForFunction(({startX,stamp})=>{
    const badge=document.querySelector('[data-beacon]'),event=badge.textContent.match(/tₑ\/M = ([\d.e+-]+)/);
    return badge.dataset.state==='received' && event && Number(event[1])===stamp &&
      document.querySelector('.kr-image-track circle').getAttribute('cx')!==startX;
  },{startX,stamp});
  const opticalTime=Number((await $('[data-beacon]').textContent()).match(/tₑ\/M = ([\d.e+-]+)/)[1]);
  assert.ok(Math.abs(stamp-opticalTime)<.001);
  await $('[data-detail-title]').filter({hasText:'Selected experiment'}).waitFor();
  await $('[data-detail]').filter({hasText:'Integration interval completed'}).waitFor();
  await act('play').click();await page.waitForTimeout(300);await act('play').click();
  assert.ok(Number(await $('[name=fraction]').inputValue())>0);
  await shot('structure');
  await $('.kr summary').click();await $('[data-curvature]').filter({hasText:'det g'}).waitFor();
  await act('optical').click();await settled();
  const perf=await page.evaluate(async()=>{
    const field=document.querySelector('[name=field]'),times=[];
    for(let i=0;i<55;i++){
      times.push(await new Promise(resolve=>requestAnimationFrame(resolve)));
      field.value=String(36+i%5);field.dispatchEvent(new Event('input',{bubbles:true}));
    }
    const intervals=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
    return {fps:(times.length-1)*1000/(times.at(-1)-times[0]),p95:intervals[Math.floor(intervals.length*.95)],heap:performance.memory?.usedJSHeapSize};
  });
  await settled();
  const costs=await page.evaluate(()=>window.frameCosts.slice(-50));
  const renderer=await opt.evaluate(el=>{const gl=el.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});
  await act('start').click();await page.waitForFunction(()=>window.tracks.some(t=>t.readyState==='live'));
  await page.evaluate(async()=>{
    const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/vision_bundle-')).name;
    const {HandLandmarker}=await import(url);HandLandmarker.prototype.detectForVideo=()=>({landmarks:window.palms??(window.hand?[window.hand]:[])});
  });
  async function gesture(kind,x,y){
    await page.evaluate(({kind,x,y})=>{
      const h=Array.from({length:21},()=>({x,y:y+.10}));
      h[0]={x,y:y+.22};h[5]={x:x-.07,y:y+.14};h[17]={x:x+.07,y:y+.14};
      for(const tip of [8,12,16,20]){h[tip]={x,y:kind==='palm'||tip===8?y:y+.16};h[tip-2]={x,y:y+.09};}
      h[4]={x:x+(kind==='closed'?.005:.13),y};window.hand=h;
    },{kind,x,y});await page.waitForTimeout(350);
  }
  await act('dual').click();await settled();
  const coordImage=()=>coordinate.evaluate(c=>c.toDataURL());
  const orbitBefore=await coordImage();
  const drawsBefore=await page.evaluate(()=>window.frameCosts.length);
  const before=await $('[name=inclination]').inputValue();
  await gesture('palm',.48,.40);await gesture('palm',.48,.49);
  assert.notEqual(await $('[name=inclination]').inputValue(),before);
  assert.notEqual(await coordImage(),orbitBefore);
  assert.ok(await page.evaluate(n=>window.frameCosts.length>n,drawsBefore));
  async function palms(xs){
    await page.evaluate(xs=>{
      window.palms=xs.map(x=>window.hand.map(p=>({...p,x:p.x+x-window.hand[0].x})));
    },xs);
    await page.waitForTimeout(420);
  }
  const coordBeforeZoom=await coordImage();
  const zoomBefore=Number(await $('[name=field]').inputValue());
  const angleBefore=await $('[name=inclination]').inputValue();
  await palms([.3,.66]);await palms([.20,.76]);
  const zoomed=Number(await $('[name=field]').inputValue());
  assert.ok(zoomed<zoomBefore-2);assert.notEqual(await coordImage(),coordBeforeZoom);
  await palms([.34,.62]);assert.ok(Number(await $('[name=field]').inputValue())>zoomed+2);
  assert.equal(await $('[name=inclination]').inputValue(),angleBefore);
  await palms([]);
  const released=await $('[name=field]').inputValue();
  await palms([.18,.80]);assert.equal(await $('[name=field]').inputValue(),released);
  await page.evaluate(()=>{window.palms=null;window.hand=null;});
  await act('optical').click();await settled();
  const marker=await $('.kr-target').getAttribute('style');
  await gesture('point',.4,.42);await gesture('closed',.4,.42);
  assert.notEqual(await $('.kr-target').getAttribute('style'),marker);
  await $('[name=chi]').scrollIntoViewIfNeeded();
  const knob=await $('[name=chi]').boundingBox();
  await page.mouse.move(knob.x+knob.width*.85,knob.y+knob.height/2);
  await page.mouse.down();
  const fixed=await $('[name=inclination]').inputValue();
  await gesture('palm',.5,.40);await gesture('palm',.45,.50);
  assert.equal(await $('[name=inclination]').inputValue(),fixed);
  await page.mouse.up();await act('start').click();
  assert.equal(await page.evaluate(()=>window.detectorLoads),1);
  assert.equal(await page.evaluate(()=>window.tracks.length),1);
  await page.evaluate(()=>{window.oldGL=document.querySelector('[data-optical]').getContext('webgl2');});
  await $('.kr header a[href="#/spacetime/schwarzschild/appearance"]').click();await page.waitForFunction(()=>window.oldGL.isContextLost() && window.tracks.every(t=>t.readyState==='ended') && !window.kerrWorkers.size && !window.kerrFrames.size);
  await page.goBack();await settled();await page.goForward();await $('.bh-field').waitFor();
  await page.goBack();await page.reload();await settled();
  await page.setViewportSize({width:390,height:844});await settled();
  const box=await opt.boundingBox();await $('.kr aside').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await opt.boundingBox(),box);assert.ok(box.height>180);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await shot('mobile');await act('dual').click();await settled();
  const upper=await opt.boundingBox(),lower=await coordinate.boundingBox();
  assert.ok(upper.y+upper.height<=lower.y+1 && Math.abs(upper.x-lower.x)<1);
  assert.ok(upper.height>100 && lower.height>100);
  await $('.kr aside').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await opt.boundingBox(),upper);assert.deepEqual(await coordinate.boundingBox(),lower);
  await shot('dual-mobile');assert.deepEqual(errors,[]);
  const retina=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:2});
  await retina.goto(base+'#/spacetime/kerr');
  await retina.waitForFunction(()=>{
    const c=document.querySelector('[data-optical]');
    return c?.dataset.ready && c.width===Math.round(c.clientWidth*devicePixelRatio) && c.height===Math.round(c.clientHeight*devicePixelRatio);
  });
  const retinaSize=await retina.locator('[data-optical]').evaluate(c=>[c.clientWidth,c.clientHeight,c.width,c.height]);
  await retina.close();
  console.log(JSON.stringify({chrome:browser.version(),renderer,first,perf,retinaSize,zoomBefore,zoomed,drawCostsMs:costs.filter(e=>e.w===costs[0].w).map(e=>e.ms),compared,shifts,higherPixels:higher.length,confirmedHigher},null,2));
}finally{await browser.close();}
