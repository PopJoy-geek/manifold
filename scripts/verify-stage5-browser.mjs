// Execute against the production preview with the same external Chrome driver as Stage 4.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const url=(process.env.MANIFOLD_PREVIEW_URL || 'http://127.0.0.1:4175/')+'#/spacetime/schwarzschild';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:860}});
  page.setDefaultTimeout(12000);
  const errors=[], warnings=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());if(m.type()==='warning') warnings.push(m.text());});
  const $=q=>page.locator(q), field=k=>$('[name="'+k+'"]'), act=k=>$('[data-action="'+k+'"]');
  const model=()=>$('.nv').getAttribute('data-model'), revision=()=>$('.nv').getAttribute('data-revision');
  const event=()=> $('[data-event]').innerText(), region=()=>$('[data-region]').innerText();
  const run=()=>$('form button[type=submit]').click();
  await page.goto(url); await $('.nv-plot canvas').waitFor();
  await page.reload();await $('[data-marker=A]').waitFor();await act('language').click();
  const originalModel=await model();
  await field('experiment').selectOption('horizon');
  assert.equal(await field('displayChart').inputValue(),'static');
  const runID=await revision();
  await page.waitForFunction(()=>+document.querySelector('[name=time]').value>2);
  await field('displayChart').selectOption('ingoing-ef');
  assert.equal(await revision(),runID);assert.equal(await model(),originalModel);
  await page.waitForFunction(()=>document.querySelector('[data-region]').textContent.includes('Inside horizon'));
  await field('time').press('End');
  assert.match(await event(),/r = 0.5/);assert.match(await event(),/τ = 3.60/);
  assert.match(await $('[data-frame]').innerText(),/Local future timelike frame/);
  assert.match(await $('[data-results]').innerText(),/singularity-safety-limit/);
  await field('displayChart').selectOption('static');
  assert.equal(await field('displayChart').inputValue(),'ingoing-ef');assert.match(await region(),/Inside/);
  // Pause on an interior sample and launch both rays at exactly that event.
  const index=await field('time').evaluate(el=>Math.round(Number(el.max)*.84));
  await field('time').fill(String(index));assert.match(await region(),/Inside/);
  const origin=await event();await act('emit').click();
  assert.equal(await event(),origin);assert.equal(await field('line').locator('option').count(),3);
  for(const id of ['γ1-in','γ1-out']){
    await field('line').selectOption(id);await field('time').press('Home');
    assert.equal((await event()).split('\n')[0],origin.split('\n')[0]);
    await field('time').press('End');assert.match(await region(),/Inside/);
  }
  await field('line').selectOption('horizon');await field('time').press('Home');
  await field('displayChart').selectOption('static');assert.match(await region(),/Outside/);
  await field('experiment').selectOption('photon');await $('[data-track=light]').waitFor();
  await field('time').press('End');assert.match(await event(),/r = 3\s/);
  assert.match(await $('[data-results]').innerText(),/5.196152/);
  assert.ok((await $('.nv-plot text').allTextContents()).includes('r = 3m'));
  await act('outward').click();await field('time').press('End');
  assert.match(await event(),/r = 6.271/);
  await field('experiment').selectOption('bending');await field('time').press('End');
  assert.match(await $('[data-results]').innerText(),/1.719388/);
  await act('weak').click();assert.match(await $('[data-results]').innerText(),/0.070151/);
  await act('critical').click();assert.match(await $('[data-results]').innerText(),/5.196152/);
  await act('capture').click();await field('displayChart').selectOption('ingoing-ef');await field('time').press('End');
  assert.match(await region(),/Inside/);assert.match(await $('[data-results]').innerText(),/Captured/);
  await field('experiment').selectOption('radial-ef');await field('r').fill('1.5');await field('direction').selectOption('1');
  await field('duration').fill('.5');await run();await field('time').press('End');
  assert.match(await region(),/Inside/);assert.match(await $('[data-observable]').innerText(),/dr\/dv = -/);
  const before=await event(), saved=await revision();
  await $('a[href="#/spacetime/navigator"]').click();await $('[name=chart]').waitFor();
  await page.goBack();await $('[data-region]').waitFor();assert.equal(await revision(),saved);assert.equal(await event(),before);
  await page.goForward();await $('[name=chart]').waitFor();await page.goBack();await $('[data-region]').waitFor();
  await page.setViewportSize({width:390,height:844});
  // fitVisibleViewport applies the mobile height in a visualViewport resize event.
  // Compare scroll positions at the same viewport size on both measurements.
  await page.waitForFunction(()=>parseFloat(document.querySelector('#app').style.getPropertyValue('--lab-height'))===844);
  const plot=await $('.nv-plot').boundingBox();
  await $('.lab-panels').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await $('.nv-plot').boundingBox(),plot);assert.ok(plot.height>90);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chrome:browser.version(),directRefresh:true,liveChartSwitch:true,interiorRays:2,photon:true,
    lensing:true,history:true,mobile:plot,warnings:[...new Set(warnings)]}));
} finally {await browser.close();}
