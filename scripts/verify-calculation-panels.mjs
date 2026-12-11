import assert from 'node:assert/strict';
import {resolveRoute} from '../src/shell/router.js';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-gl=angle','--use-angle=metal']});
const page=await browser.newPage({viewport:{width:1440,height:920}}),base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4181/';
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const panel=page.locator('[data-calculation-panel]'),topic=panel.locator('[data-topic]'),trigger=page.locator('[data-calculations]');
const visits=[...['sphere','plane','cylinder','saddle','torus','sculptor'].map(x=>'geometry/'+x),...['minkowski','navigator','schwarzschild','schwarzschild/appearance','schwarzschild/science','kerr','white-hole','wormhole','cosmology','gravitational-waves'].map(x=>'spacetime/'+x)];
async function check({study=true}={}){
  await trigger.click();await panel.locator('[data-results]').filter({hasText:/binary64|双精度/}).waitFor({timeout:8000});
  const options=await topic.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value));
  for(const k of options){
    await topic.selectOption(k);
    assert.match(await panel.locator('[data-results]').innerText(),/binary64|双精度/);
    assert.ok((await panel.locator('[data-steps]').innerText()).length);
  }
  if(study){
    await panel.locator('[data-study] summary').click();
    await panel.locator('[data-grid]').filter({hasText:'h ='}).waitFor({timeout:5000});
  }else assert.ok(await panel.locator('[data-study]').isHidden());
  assert.equal(await trigger.count(),1);
  await panel.locator('[data-close]').click();
  return options.length;
}
try{
  for(const route of visits){
    await page.goto(base+'#/'+route);
    await page.waitForFunction(id=>document.querySelector('#app').dataset.laboratory===id,resolveRoute('#/'+route).lab);
    if(route.startsWith('geometry/')&&!route.endsWith('sculptor')){
      const form=page.locator(route.endsWith('sphere')?'[data-point-form]':'[data-generic-point-form]');
      await form.locator('button[type=submit]').click();
    }
    if(route.endsWith('wormhole'))await page.locator('.wm[data-run]').waitFor();
    if(route.endsWith('/kerr'))await page.waitForFunction(()=>document.querySelector('[data-sample]')?.innerText.includes('θ'));
    console.log(route,await check());
    if(route.endsWith('/sphere')){
      await trigger.click();await topic.selectOption('derivative');
      await panel.locator('[data-index="0"]').selectOption('0');
      await panel.locator('[data-index="1"]').selectOption('1');
      await panel.locator('[data-index="2"]').selectOption('1');
      await panel.locator('[data-method] select').selectOption('standard');
      assert.match(await panel.locator('[data-steps]').innerText(),/D\(h\/2\)/);
      await panel.locator('[data-method] select').selectOption('high');
      assert.match(await panel.locator('[data-steps]').innerText(),/4D/);
      await panel.locator('[data-close]').click();
    }
    if(route.endsWith('/sphere')){await page.locator('[data-coordinate-system]').selectOption('stereographic');console.log('stereographic',await check());}
    if(route.endsWith('/sculptor')){
      for(const mode of ['geodesic','transport','deviation','spacetime']){
        await page.locator('[name=mode]').selectOption(mode);
        await page.locator('[data-b=run]').click();
        console.log('sculptor/'+mode,await check());
      }
    }
    if(route.endsWith('/wormhole')){
      await page.locator('[name=model]').selectOption('er');await page.locator('.wm[data-run]').waitFor();
      console.log('Einstein-Rosen',await check());
    }
    if(route.endsWith('/gravitational-waves')){
      for(const id of ['cross','direction','binarySignal','distanceExp','noiseExp']){
        await page.locator('[name=experiment]').selectOption(id);console.log(id,await check());
      }
      await page.locator('[name=epoch]').selectOption('source');console.log('before arrival',await check({study:false}));
    }
    if(route.endsWith('/science')){
      await page.locator('[data-radius="2"]').click();await trigger.click();await topic.selectOption('kretschmann');
      assert.match(await panel.locator('[data-results]').innerText(),/0\.75/);
      await panel.locator('[data-refresh]').click();assert.match(await panel.locator('[data-input]').innerText(),/r\/m = 2/);
      await panel.locator('[data-close]').click();await page.locator('[data-do=dust]').click();console.log('collapse',await check());}
    if(route.endsWith('minkowski')){await page.locator('button[data-language]').click();await trigger.filter({hasText:'Precision'}).waitFor();for(const mode of ['twins','rod','simultaneous']){await page.locator('[data-measure]').selectOption(mode);console.log(mode,await check());}}
  }
  await page.setViewportSize({width:360,height:800});
  await page.goto(base+'#/spacetime/minkowski');await trigger.click();
  await panel.locator('[data-results]').filter({hasText:/binary64|双精度/}).waitFor();
  const bounds=await panel.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=361);
  assert.ok(bounds.y>=0&&bounds.y+bounds.height<=801);await panel.locator('[data-close]').click();
  await page.goto(base+'#/');await page.locator('.atlas').waitFor();assert.equal(await trigger.count(),0);
  assert.deepEqual(errors,[]);console.log(browser.version());
}catch(e){console.error(page.url(),(await panel.allTextContents()).join('').slice(-1100));throw e;}finally{await browser.close();}
