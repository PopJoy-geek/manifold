// Run against a production preview. Browser tooling is supplied externally.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const base = process.env.MANIFOLD_PREVIEW_URL || 'http://127.0.0.1:4175/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  page.setDefaultTimeout(8000);
  const errors = [], warnings = [], times = {};
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warnings.push(m.text()); });
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('.nv-plot polyline')) { window.diagramAt = performance.now(); observer.disconnect(); }
    });
    observer.observe(document, { childList: true, subtree: true });
    const active = new Set(), start = window.setInterval.bind(window), stop = window.clearInterval.bind(window);
    window.activeIntervals = active;
    window.setInterval = (...args) => { const id = start(...args); active.add(id); return id; };
    window.clearInterval = id => { active.delete(id); stop(id); };
  });
  const field = n => page.locator('[name="' + n + '"]'), action = n => page.locator('[data-action="' + n + '"]');
  const plot = page.locator('.nv-plot'), lab = page.locator('.nv'), event = page.locator('[data-event]');
  const results = page.locator('[data-results]'), submit = () => page.locator('form button[type=submit]').click();
  const revision = () => lab.getAttribute('data-revision');
  const data = async () => ({ ms: Number(await lab.getAttribute('data-compute-ms')), samples: Number(await lab.getAttribute('data-samples')) });
  await page.goto(base + '#/spacetime/schwarzschild');
  await plot.locator('polyline').first().waitFor({ state: 'attached' });
  const loadMs = await page.evaluate(() => window.diagramAt);
  await page.reload(); await event.waitFor();
  await action('language').click();
  assert.equal(await page.locator('h1').innerText(), 'Schwarzschild exterior');
  await submit(); await page.waitForFunction(() => Number(document.querySelector('[name=time]').value) > 0);
  await page.waitForFunction(() => document.querySelector('[name=time]').value === document.querySelector('[name=time]').max);
  assert.match(await results.innerText(), /2\.44949/); assert.match(await results.innerText(), /2\.683282/);
  times.clocks = await data(); assert.equal(times.clocks.samples,66);
  await field('line').selectOption('B'); assert.match(await event.innerText(),/r = 10/);
  const points = await plot.locator('circle').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('cy'))));
  await field('time').press('Home');
  assert.notDeepEqual(await plot.locator('circle').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('cy')))),points);
  const rev = await revision(); await field('si').check();
  assert.equal(await revision(),rev); assert.match(await event.innerText(), /10000 m/); await field('si').uncheck();
  await field('experiment').selectOption('light'); await field('duration').fill('1');
  await field('direction').selectOption('1'); await submit();
  assert.match(await results.innerText(), /completed/); times.outgoing = await data();
  await field('time').press('End'); assert.match(await event.innerText(), /r = 7/);
  await plot.press('Home'); assert.match(await event.innerText(), /r = 6/);
  // Select a rendered point on the actual trajectory in screen coordinates.
  const point = await plot.locator('polyline[stroke-dasharray="5 4"]').evaluate(el => {
    const p = el.points.getItem(Math.floor(el.points.length / 2));
    return { x: p.x, y: p.y };
  });
  await plot.click({ position: point });
  if (await page.locator('[data-candidate]').count()) await page.locator('[data-candidate]').first().click();
  assert.doesNotMatch(await event.innerText(),/t = 0\s/);
  await field('direction').selectOption('-1'); await field('r').fill('2.4'); await submit();
  assert.match(await results.innerText(), /near-horizon-integration-limit/); times.ingoing = await data();
  await field('time').press('End'); assert.match(await event.innerText(), /r = 2\.2/);
  const nearRev = await revision(); await field('r').fill('1'); await submit();
  assert.equal(await revision(),nearRev); assert.match(await page.locator('[data-error]').innerText(),/static-chart-boundary/);
  await field('m').fill('0'); await submit(); assert.equal(await revision(),nearRev);
  await field('r').fill('8'); await field('m').fill('1.2'); await field('experiment').selectOption('particle');
  await field('uphi').fill('0'); await submit(); times.radial = await data();
  assert.match(await results.innerText(),/L = r² Uφ = 0\s/);
  await field('uphi').fill('.05'); await submit(); times.nonradial = await data();
  assert.match(await results.innerText(),/L = r² Uφ = 3.2/);
  assert.match(await page.locator('[data-math]').innerText(), /Ric =/);
  const latencies = [];
  for (let i=0;i<7;i++) latencies.push(await page.evaluate(async () => {
    const t=performance.now(), slider=document.querySelector('[name=time]');
    slider.value=Number(slider.value)+1; slider.dispatchEvent(new Event('input'));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return performance.now()-t;
  }));
  const saved = await revision();
  await action('volume').click(); await plot.locator('canvas').waitFor();
  await action('slice').click(); await plot.locator('canvas').waitFor();
  assert.match(await results.innerText(),/Induced slice metric/);
  assert.equal(await plot.locator('canvas').count(),1);
  await page.evaluate(()=>window.retiredGL=document.querySelector('.nv-plot canvas').getContext('webgl2'));
  await page.locator('a[href="#/spacetime/navigator"]').click();
  await page.locator('[name=chart]').waitFor(); await page.goBack(); await event.waitFor();
  assert.equal(await revision(),saved); assert.equal(await field('uphi').inputValue(),'0.05');
  assert.ok(await page.evaluate(()=>window.retiredGL.isContextLost()));
  await page.goForward(); await page.locator('[name=chart]').waitFor();
  await page.locator('a[href="#/spacetime/schwarzschild"]').click(); await action('diagram').click();
  await action('play').click();
  await page.locator('a[href="#/spacetime/minkowski"]').click(); await page.locator('.st-main').waitFor();
  assert.equal(await page.evaluate(()=>window.activeIntervals.size),0);
  await page.locator('a[href="#/geometry"]').last().click(); await page.locator('#viewport canvas').waitFor();
  assert.equal(await page.locator('.nv-plot').count(),0);
  await page.setViewportSize({ width:390,height:844 });
  await page.goto(base+'#/spacetime/schwarzschild'); await plot.waitFor();
  const before=await plot.boundingBox();
  await page.locator('.lab-panels').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await plot.boundingBox(),before);
  assert.ok(before.width>250 && before.height>100);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({ chrome:browser.version(), loadMs,times,latencies, mobile:before, warnings:[...new Set(warnings)] }));
} finally { await browser.close(); }
