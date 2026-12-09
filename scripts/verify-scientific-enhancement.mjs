import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const dir='docs/v2.1-screenshots';await mkdir(dir,{recursive:true});
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4181/';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-gl=angle','--use-angle=metal']});
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:1480,height:980},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  const $=s=>page.locator(s),action=k=>$('[data-do="'+k+'"]').click(),field=k=>$('[name="'+k+'"]');
  const shot=(name,el)=>el?$(el).screenshot({path:dir+'/'+name+'.png'}):page.screenshot({path:dir+'/'+name+'.png'});
  const ready=()=>page.waitForFunction(()=>document.querySelector('[data-ray]')?.textContent.includes('νsrc'));
  await page.goto(base+'#/spacetime/schwarzschild');
  const start=performance.now();await $('a[href="#/spacetime/schwarzschild/science"]').click();await ready();
  const firstSkyMs=performance.now()-start;
  await field('unit').selectOption('solar');await field('mass').fill('10');await action('mass');
  assert.match(await $('[data-scale]').innerText(),/10 M☉/);await shot('mass','[data-settings]');
  await field('fix').selectOption('physical');await field('mass').fill('12');await action('mass');assert.equal(+await field('radius').inputValue(),5);
  await field('fix').selectOption('normalized');await field('mass').fill('10');await action('mass');
  await $('[data-radius="6"]').click();await ready();
  await $('[data-precision] summary').click();await page.waitForFunction(()=>document.querySelector('[data-diag]').textContent.includes('completed'));
  await field('refine').selectOption('4');await shot('precision','[data-precision]');
  await $('[data-precision] summary').click();await $('[data-trace] summary').click();
  for(const kind of ['christoffel','riemann']){
    await field('kind').selectOption(kind);await page.waitForFunction(kind=>{const text=document.querySelector('[data-expanded]').textContent;return text.includes('Δengine')&&text.includes(kind+'[');},kind);
    // Remove viewport clipping for the individual, full-length inspector capture.
    const expand=await page.addStyleTag({content:'.ss-lab,.ss-body,.ss-side{height:auto;overflow:visible}.ss-side{width:530px}.ss-body{grid-template-columns:1fr 530px}'});
    await shot(kind,'[data-trace]');await expand.evaluate(n=>n.remove());
  }
  await $('[data-trace] summary').click();await action('compare');
  for(const [r,name] of [[6,'outside'],[2,'horizon'],[1.5,'inside']]){
    await $('[data-radius="'+r+'"]').click();await ready();await shot('sky-'+name,'.ss-sky');
    assert.match(await $('[data-event]').innerText(),new RegExp('r/m = '+r));
  }
  await action('compare');await action('horizon');await ready();
  await $('.ss-stage').evaluate(el=>el.scrollTo(0,0));await shot('crossing');
  await field('si').check();for(const k of ['t','v','tau'])await shot('diagram-'+k,'[data-axis="'+k+'"]');
  await action('next');assert.equal(await field('radius').inputValue(),'1.99');await action('prev');
  await field('radius').fill('1.82');await action('jump');await ready();assert.equal(await $('[data-radius="1.82"]').count(),1);
  await action('play');await page.waitForTimeout(450);await action('play');assert.notEqual(await field('radius').inputValue(),'1.82');
  await action('dust');
  for(const k of ['initial','birth','surface']){await action(k);await shot('collapse-'+k);assert.match(await $('[data-dust-read]').innerText(),/Junction|匹配/);}
  for(const k of ['interior','exterior','diagram','penrose']){await field('collapse').selectOption(k);assert.ok(await $('.ss-collapse svg').count());}
  await field('R0').fill('2.2');await action('R0');assert.match(await $('[data-dust-read]').innerText(),/初始切片/);
  await field('R0').fill('1');await action('R0');assert.match(await $('[role=alert]').innerText(),/2/);
  await $('[data-action=language]').click();assert.match(await $('h1').innerText(),/dust collapse/);
  assert.equal(await $('[data-directory]').count(),1);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(base+'#/spacetime/schwarzschild');await $('[data-units]').waitFor();assert.match(await $('[data-units]').innerText(),/L₀/);
  await page.goto(base+'#/spacetime/schwarzschild/appearance');await $('.bh-field canvas[data-ready=true]').waitFor();await $('[data-action=overlay]').click();
  assert.match(await $('.bh-overlay dl').innerText(),/14766/);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({browser:browser.version(),firstSkyMs,errors}));
}finally{await browser.close();}
