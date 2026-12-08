// Compare two production previews on the same browser, hardware, viewport and route sequence.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/';
const routes=[
  ['geometry/sphere','#viewport canvas'],['geometry/sculptor','.sc-view canvas'],
  ['spacetime/minkowski','[data-diagram] svg'],['spacetime/navigator','.nv-plot svg'],
  ['spacetime/schwarzschild','.nv-plot svg'],['spacetime/schwarzschild/appearance','.bh-field canvas'],
  ['spacetime/kerr','[data-optical]'],['spacetime/white-hole','.wh-stage svg'],
  ['spacetime/wormhole','.wm-stage canvas:visible'],['spacetime/cosmology','[data-space]'],
  ['spacetime/gravitational-waves','[data-world]']
];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--use-gl=angle','--use-angle='+(process.env.GL_BACKEND||'metal')]});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  const rows=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const [path,target] of routes){
    await page.goto(base+'#/'+path);
    const start=performance.now(),view=page.locator(target).first();
    await view.waitFor();await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const mountMs=Math.round(performance.now()-start);
    if(path==='geometry/sculptor')await page.locator('[name=preset]').selectOption('hill');
    await page.waitForTimeout(400);
    await view.screenshot({type:'jpeg',quality:87});await page.screenshot();
    rows.push({path,mountMs,heapMB:await page.evaluate(()=>Math.round(performance.memory.usedJSHeapSize/1e6))});
  }
  console.log(JSON.stringify({chrome:browser.version(),rows,errors},null,2));assert.deepEqual(errors,[]);
}finally{await browser.close();}
