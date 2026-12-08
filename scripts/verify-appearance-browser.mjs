// Run against the production preview. Set APPEARANCE_SCREENSHOTS to an external
// directory to save the three review images taken from the live WebGL canvas.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,
  args:['--use-gl=angle','--use-angle='+ (process.env.GL_BACKEND||'metal')]});
const url=(process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/')+'#/spacetime/schwarzschild/appearance';
const dir=process.env.APPEARANCE_SCREENSHOTS;
try {
  if(dir) await mkdir(dir,{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'){errors.push(m.text()); console.error(m.text());}});
  await page.goto(url);
  const live=page.locator('canvas[data-ready=true]');
  await live.waitFor({timeout:25000});
  const gpu=await live.evaluate(el=>{
    const gl=el.getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    return {renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),width:el.width,height:el.height,error:gl.getError()};
  });
  const act=k=>page.locator('[data-action="'+k+'"]'), field=k=>page.locator('#bh-'+k);
  await act('pause').click();
  for(const [name,angle,fov] of [['grazing',81,32],['oblique',55,49],['polar',18,58]]){
    await field('inclination').fill(String(angle));await field('field').fill(String(fov));await page.waitForTimeout(900);
    if(dir) await page.screenshot({path:join(dir,name+'.png')});
  }
  await act('overlay').click();assert.match(await page.locator('.bh-overlay').innerText(),/r = 3M/);
  await page.locator('[data-mode]').selectOption('2');assert.ok(await page.locator('.bh-order').isVisible());
  if(dir)await page.screenshot({path:join(dir,'orders.png')});
  await act('lang').click();assert.match(await page.title(),/Schwarzschild/);
  await page.locator('[data-mode]').selectOption('1');
  await page.waitForTimeout(250);
  // Measure the actual captured pixels before changing the static camera radius.
  // The finite-camera angular shadow predicts a radius in the pinhole image.
  const bitmap=(await live.screenshot()).toString('base64');
  const boundary=await page.evaluate(async png=>{
    const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
    const {data}=ctx.getImageData(0,0,c.width,c.height);
    const expected=Math.tan(Math.asin(Math.sqrt(27*(1-2/42))/42))*c.height/(2*Math.tan(29*Math.PI/180));
    const radii=[];
    for(let i=0;i<24;i++){
      const phi=i*Math.PI/12;
      for(let r=Math.floor(expected*.8);r<expected*1.15;r++){
        const x=Math.floor(c.width/2+r*Math.cos(phi)),y=Math.floor(c.height/2+r*Math.sin(phi));
        const k=4*(y*c.width+x);
        if(data[k+2]>4){radii.push(r);break;}
      }
    }
    return {expected,count:radii.length,maxError:Math.max(...radii.map(r=>Math.abs(r-expected)))};
  },bitmap);
  assert.equal(boundary.count,24);assert.ok(boundary.maxError<3,JSON.stringify(boundary));
  await field('distance').fill('64');await field('inner').fill('10');await field('outer').fill('25');
  await page.waitForTimeout(400);
  const box=await live.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+120,y+40,{steps:6});await page.mouse.up();
  assert.notEqual(await field('inclination').inputValue(),'18');await page.mouse.wheel(0,-80);
  await page.waitForFunction(()=>document.querySelector('#bh-field').value!=='58');
  await act('reset').click();assert.equal(await field('distance').inputValue(),'42');
  assert.equal(await field('inner').inputValue(),'10');
  await field('inner').fill('6');await field('outer').fill('19');
  await page.locator('[data-mode]').selectOption('0');await act('overlay').click();await act('pause').click();await act('orbit').click();
  await page.waitForTimeout(1200);
  const timing=await page.evaluate(()=>new Promise(resolve=>{
    const samples=[];let last=0;
    function tick(t){if(last)samples.push(t-last);last=t;
      if(samples.length<120)requestAnimationFrame(tick);
      else {const sorted=samples.toSorted((a,b)=>a-b);resolve({count:120,meanFPS:120000/samples.reduce((a,b)=>a+b,0),medianMs:sorted[60],p95Ms:sorted[113]});}}
    requestAnimationFrame(tick);
  }));
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('.bh-controls').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.ok((await live.boundingBox()).height>350);
  await live.evaluate(el=>{window.retiredOpticalContext=el.getContext('webgl2');});
  await page.locator('.bh-header a[href="#/spacetime/schwarzschild"]').click();await page.locator('.nv-plot').waitFor();
  await page.waitForFunction(()=>window.retiredOpticalContext.isContextLost());
  await page.goBack();await live.waitFor();
  assert.equal(await field('distance').inputValue(),'42');
  assert.equal(await page.evaluate(()=>[...performance.getEntriesByType('resource')].some(e=>/vision_bundle/.test(e.name))),false);
  assert.equal(gpu.error,0);assert.deepEqual(errors,[]);
  const navPages=['', '#/geometry/sphere', '#/spacetime/minkowski', '#/spacetime/navigator', '#/spacetime/schwarzschild'];
  for (const width of [1440, 390]) {
    await page.setViewportSize({width,height:844});
    for (const hash of navPages) {
      await page.goto(new URL(hash || './',url).href);
      const entry=hash?page.locator('header nav a[href="#/spacetime/schwarzschild/appearance"]'):page.locator('.atlas-hero a');
      await entry.waitFor();
      assert.match(await entry.innerText(), hash==='#/geometry/sphere' ? /史瓦西黑洞/ : width===1440 ? /Schwarzschild/ : /史瓦西黑洞/);
      const bounds=await entry.boundingBox();
      assert.ok(bounds.x>=0 && bounds.x+bounds.width<=width);
      await entry.click();
      await page.waitForURL(url);
      await live.waitFor();
    }
    if (width===1440) await act('lang').click();
  }
  assert.deepEqual(errors,[]);
  const unsupported=await browser.newPage();
  await unsupported.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args);};
  });
  await unsupported.goto(url);
  await unsupported.locator('.bh-status').filter({hasText:/WebGL 2/}).waitFor();
  assert.ok(await unsupported.locator('.bh-header a[href="#/spacetime/schwarzschild"]').isVisible());
  console.log(JSON.stringify({boundary,fallback:true,chrome:browser.version(),gpu,timing,angles:[81,55,18],mobile:true,switchBack:true,navPages:navPages.length}));
}finally{await browser.close();}
