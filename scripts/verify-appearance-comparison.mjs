// Verify both paints, shared event timing, selection semantics and translated help in production Chrome.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,
  args:['--use-gl=angle','--use-angle='+(process.env.GL_BACKEND||'metal')]});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',err=>errors.push(String(err)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const $=s=>page.locator(s), wait=()=>page.waitForTimeout(180);
  await page.goto((process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/')+'#/spacetime/schwarzschild/appearance');
  await $('canvas[data-ready=true]').waitFor();
  const marker=$('.bh-source-target');
  await marker.waitFor();
  const x=await marker.boundingBox();await page.waitForTimeout(400);
  const y=await marker.boundingBox();
  assert.ok(y && Math.hypot(y.x-x.x,y.y-x.y)>2);
  await $('[data-action=compare]').click();await $('.bh-field[data-layout=side]').waitFor();
  await $('[data-action=science]').click();
  await $('[data-action=pause]').click();
  const slider=$('[data-motion-time]');
  await $('[data-locate]').uncheck();
  const canvas=$('.bh-field canvas');
  assert.equal(await $('.bh-field canvas').count(),1);
  const box=await canvas.boundingBox(),half=box.width/2;
  const clips=[0,half].map(dx=>({x:Math.floor(box.x+dx+5),y:Math.floor(box.y+38),width:Math.floor(half-10),height:Math.floor(box.height-120)}));
  async function exposures(){
    return Promise.all(clips.map(clip=>page.screenshot({clip})));
  }
  await slider.fill('2200');await wait();const a=await exposures();
  assert.match(await $('[data-shared-time]').innerText(),/t = .+tₒ\/M =/);
  await slider.fill('6200');await wait();const b=await exposures();
  assert.ok(a.every((buffer,i)=>!buffer.equals(b[i])));
  await $('[data-visible]').uncheck();await wait();const dark=await exposures();
  assert.ok(b.every((buffer,i)=>!buffer.equals(dark[i])));
  await $('[data-visible]').check();await $('[data-locate]').check();
  await slider.fill('1200');await wait();
  const shots=process.env.APPEARANCE_SCREENSHOTS;
  if(shots){await mkdir(shots,{recursive:true});await page.screenshot({path:join(shots,'live-comparison.png')});}
  const frequency=$('.bh-readings summary').filter({hasText:'νₒ / νₑ'});
  await frequency.click();
  assert.match(await frequency.locator('..').innerText(),/红移/);
  await slider.fill('1700');await wait();
  assert.equal(await frequency.locator('..').getAttribute('open'),'');
  await $('[data-kind]').selectOption('clocks');
  assert.equal(await $('[data-object-menu] option').count(),1);
  await $('[data-science-action=add]').click();
  assert.equal(await $('[data-object-menu] option').count(),3);
  await $('[data-science-action=apply]').click();
  assert.equal(await $('[data-object-menu] option').count(),3);
  await $('[data-run]').click();assert.equal(await $('[data-object-menu] option').count(),2);
  await $('[data-space-view]').selectOption('optical');
  const descriptions=new Set();
  for(const kind of ['clocks','light','particle','horizon','radial-ef','photon','bending']){
    await $('[data-kind]').selectOption(kind);descriptions.add(await $('[data-experiment-guide]').innerText());
  }
  assert.equal(descriptions.size,7);
  await $('[data-run]').click();
  await $('.bh-field[data-layout=side]').waitFor();await wait();
  assert.match(await $('.bh-science-caption').innerText(),/菱形/);
  await $('.bh-guide summary').click();assert.ok(await $('[data-quantities] dd').count()>=14);
  await $('[data-action=lang]').click();
  assert.match(await $('[data-experiment-guide]').innerText(),/impact parameter/);
  assert.match(await $('[data-quantities]').innerText(),/proper time/);
  await page.setViewportSize({width:390,height:844});await $('.bh-field[data-layout=stack]').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const before=await canvas.boundingBox();
  await $('.bh-science').evaluate(el=>el.scrollTop=el.scrollHeight);const after=await canvas.boundingBox();
  assert.deepEqual(before,after);assert.ok(before.height>180);
  await $('[data-action=compare]').click();await $('.bh-field[data-layout=single]').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS moving default optical image, two simultaneous WebGL panes, paired arrival, scene replacement/overlay/update, seven bilingual guides and fixed mobile comparison.');
}finally{await browser.close();}
