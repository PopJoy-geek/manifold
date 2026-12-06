// Verify actual source pixels against a source-free exposure at the same
// reception time, and independently aim clicks with the null transfer solver.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {transferTable} from '../src/labs/appearance/optics.js';
import {sourceAtlas,centerArrival} from '../src/labs/appearance/emitters.js';
import {orbitalDefaults,runMotion,motionSession,motionObjects} from '../src/labs/appearance/motion.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-gl=angle','--use-angle=metal']});
const url=(process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/')+'#/spacetime/schwarzschild/appearance';
try{
  const page=await browser.newPage({viewport:{width:1440,height:960},hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  const $=s=>page.locator(s),delay=()=>page.waitForTimeout(140);
  const shots=process.env.APPEARANCE_SCREENSHOTS;
  if(shots)await mkdir(shots,{recursive:true});
  const save=async name=>{if(shots)await page.screenshot({path:join(shots,name+'.png')});};
  await page.goto(url);await $('canvas[data-ready=true]').waitFor();
  await $('[data-action=pause]').click();await $('[data-action=science]').click();
  await $('[data-locate]').uncheck();
  await $('#bh-field').fill('39');await page.waitForTimeout(800);
  assert.equal(await $('.bh-field svg').count(),0);
  assert.equal(await $('[data-space-view]').inputValue(),'optical');
  assert.equal(await $('[data-kind] option').count(),7);
  await $('[data-kind]').selectOption('clocks');
  await $('[data-kind]').selectOption('particle');await $('[data-run]').click();
  const box=await $('.bh-field canvas').boundingBox(), table=transferTable(42,true);
  const cam={width:box.width,height:box.height,field:39*Math.PI/180,distance:42,inclination:79*Math.PI/180,azimuth:.24};
  const st=motionSession();runMotion(st,orbitalDefaults('particle'));const src=sourceAtlas(motionObjects(st)).sources[0];
  const reception=async t=>{const el=$('[data-reception]');await el.fill(t.toFixed(8));await el.press('Enter');await delay();};
  async function difference(x,y){
    const clip={x:Math.round(box.x+x)-5,y:Math.round(box.y+y)-5,width:11,height:11};
    const lit=await page.screenshot({clip});
    await $('[data-visible]').uncheck();await delay();
    const dark=await page.screenshot({clip});
    await $('[data-visible]').check();await delay();
    return page.evaluate(async ([a,b])=>{
      async function pixels(s){const image=new Image();image.src='data:image/png;base64,'+s;await image.decode();
        const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
        const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return ctx.getImageData(0,0,image.width,image.height).data;}
      const [pa,pb]=await Promise.all([pixels(a),pixels(b)]);return Math.max(...pa.map((v,i)=>Math.abs(v-pb[i])));
    },[lit.toString('base64'),dark.toString('base64')]);
  }
  const results=[];
  for(const [fraction,branch] of [[.12,0],[.82,0],[.5,1]]){
    const row=src.track[Math.floor(fraction*src.track.length)],hit=centerArrival(table,cam,src,row,branch);
    await reception(hit.arrival);
    await $('[data-order]').selectOption(String(branch));await delay();
    const pixelDifference=await difference(hit.x,hit.y);
    assert.ok(pixelDifference>3,JSON.stringify({hit,pixelDifference,errors}));
    await page.touchscreen.tap(box.x+hit.x,box.y+hit.y);await delay();
    assert.match(await $('.bh-readings').innerText(),/νₒ/);
    results.push({x:hit.x,y:hit.y,branch,emission:row[0],arrival:hit.arrival,pixelDifference});
    await save(branch?'secondary-image':fraction<.5?'particle-early':'particle-late');
  }
  assert.ok(Math.hypot(results[0].x-results[1].x,results[0].y-results[1].y)>1);
  await reception(results[0].arrival);
  await $('[data-order]').selectOption('0');
  await $('[data-speed]').selectOption('.25');
  await $('[data-science-action=play]').click();
  const cadence=await page.evaluate(()=>new Promise(resolve=>{const times=[];function next(t){times.push(t);if(times.length<91)requestAnimationFrame(next);else resolve(90000/(times[90]-times[0]));}requestAnimationFrame(next);}));
  await $('[data-science-action=play]').click();
  await $('[data-space-view]').selectOption('coordinate');
  await $('[data-motion-time]').fill('7000');await delay();await save('coordinate-fall');
  // Place clock B on the far side very close to the optical axis. The
  // opaque 2M sphere covers its entire glyph. Hiding B must leave pixels intact.
  await $('[data-kind]').selectOption('clocks');await $('.bh-science form summary').click();
  await $('[name=phi]').fill(String(Math.PI+.24));await $('[name=theta]').fill(String(Math.PI-cam.inclination));
  await $('[data-run]').click();await $('[data-motion-time]').fill('5000');await delay();
  await $('[data-object-menu]').selectOption({index:1});await delay();
  assert.equal(await difference(box.width/2,box.height/2),0);
  await $('[data-object-menu]').selectOption({index:0});
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  assert.match(await $('[data-object-menu]').inputValue(),/:A$/);
  await save('opaque-horizon');
  // Compare the entire image with an outbound radial light path enabled and
  // disabled, first behind the horizon and then from an oblique viewpoint.
  await $('[data-kind]').selectOption('light');
  await $('[name=phi]').fill(String(Math.PI+cam.azimuth));
  await $('[name=theta]').fill(String(Math.PI-cam.inclination));
  await $('[name=direction]').selectOption('1');
  await $('[data-run]').click();await $('[data-motion-time]').fill('3000');await delay();
  const canvas=$('.bh-field canvas');
  async function compareTrail(){
    await $('[data-paths]').check();await delay();const on=await canvas.screenshot();
    await $('[data-paths]').uncheck();await delay();return on.equals(await canvas.screenshot());
  }
  assert.equal(await compareTrail(),true);
  await $('#bh-inclination').fill('30');await page.waitForTimeout(1100);
  assert.equal(await compareTrail(),false);
  await $('[data-space-view]').selectOption('optical');
  await $('#bh-inclination').fill('79');
  await $('[data-kind]').selectOption('clocks');
  await $('[name=theta]').fill(String(cam.inclination));await $('[name=phi]').fill(String(cam.azimuth));
  await $('[data-run]').click();await page.waitForTimeout(950);
  await $('[data-object-menu]').selectOption({index:0});
  const radialDelay=42-6+2*Math.log((42-2)/(6-2));
  await reception(radialDelay+1);
  const axialDifference=await difference(box.width/2,box.height/2);
  assert.ok(axialDifference>5);
  if(process.env.APPEARANCE_DEMO_FRAMES){
    const frames=process.env.APPEARANCE_DEMO_FRAMES;
    await mkdir(frames,{recursive:true});
    await $('#bh-inclination').fill('56');
    await $('[data-kind]').selectOption('particle');
    await $('[data-science-action=circular]').click();await $('[data-run]').click();
    for(let i=0;i<24;i++){
      await $('[data-space-view]').selectOption('coordinate');
      await $('[data-paths]').check();
      await $('[data-motion-time]').fill(String(Math.round(10000*(i+.15)/24)));
      await delay();
      await canvas.screenshot({path:join(frames,'coordinate-'+i+'.png')});
      await $('[data-space-view]').selectOption('optical');await delay();
      await $('[data-order]').selectOption('0');
      await $('[data-science-action=arrive]').click();await delay();
      assert.equal(await $('[data-arrival-message]').innerText(),'');
      await canvas.screenshot({path:join(frames,'optical-'+i+'.png')});
    }
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chrome:browser.version(),results,cadence,opaque:true,radialDelay,axialDifference}));
}finally{await browser.close();}
