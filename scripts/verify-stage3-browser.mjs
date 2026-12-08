import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const base = process.env.MANIFOLD_PREVIEW_URL || 'http://127.0.0.1:4175/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1250, height: 900 } });
  page.setDefaultTimeout(12000);
  const errors = [], requests = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); }); page.on('request', r => requests.push(r.url()));
  await page.addInitScript(() => {
    const watch = new MutationObserver(() => {
      if (!window.firstDiagram && document.querySelector('.nv-plot svg polyline')) { window.firstDiagram = performance.now(); watch.disconnect(); }
    }); watch.observe(document, { subtree: true, childList: true });
    const native = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window);
    const pending = new Set(); window.pendingFrames = pending;
    window.requestAnimationFrame = fn => { const id = native(t => { pending.delete(id); fn(t); }); pending.add(id); return id; };
    window.cancelAnimationFrame = id => { pending.delete(id); cancel(id); };
    window.fixtureTracks = [];
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d').fillRect(0, 0, 300, 200);
      const stream = c.captureStream(10); window.fixtureTracks.push(stream.getVideoTracks()[0]);
      if (window.deferPermission) await new Promise(r => window.finishPermission = r);
      return stream;
    };
  });
  const act = id => page.locator('[data-action="' + id + '"]'), field = id => page.locator('[name="' + id + '"]');
  const nav = async () => { await page.goto(base + '#/spacetime/navigator'); await page.locator('.nv-plot svg polyline').first().waitFor({ state: 'attached' }); };
  await nav();
  const loadMs = await page.evaluate(() => window.firstDiagram);
  assert.ok(!requests.some(u => /\/three-|vision_bundle|hand_landmarker/.test(u)));
  await page.reload(); await page.locator('.nv-plot svg polyline').first().waitFor({ state: 'attached' });
  const plot = page.locator('.nv-plot');
  const diagramBounds = await plot.boundingBox();
  await page.locator('.lab-settings').hover();
  await page.mouse.wheel(0, 5000);
  await page.waitForFunction(() => document.querySelector('.lab-settings').scrollTop > 0);
  assert.deepEqual(await plot.boundingBox(), diagramBounds);
  assert.equal(await page.evaluate(() => scrollY), 0);
  const concepts = page.locator('[data-concept="views"]');
  await concepts.locator('summary').click();
  assert.match(await concepts.locator('dl').innerText(), /Ray C/);
  await act('language').click();
  assert.equal(await concepts.evaluate(el => el.open), true);
  assert.match(await concepts.locator('dl').innerText(), /Projection keeps the events/);
  // Reach the observer and cone toggles using only Tab and keyboard actions.
  async function tabTo(name) {
    for (let n=0;n<130;n++) {
      if (await page.evaluate(key=>document.activeElement.name===key,name)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error('Keyboard cannot reach '+name);
  }
  await tabTo('observer');await page.keyboard.press('s');
  assert.equal(await field('observer').inputValue(),'boosted');
  await tabTo('cones');await page.keyboard.press('Space');assert.equal(await field('cones').isChecked(),false);
  await page.keyboard.press('Space');
  await field('time').focus(); await page.keyboard.press('End');
  assert.match(await page.locator('[data-event]').innerText(), /τ = 4 s/);
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight');
  const inputMs = await page.evaluate(async () => {
    const samples = [];
    for (let i = 0; i < 7; i++) {
      const start = performance.now();
      document.querySelector(i % 2 ? '[data-action=Home]' : '[data-action=End]').click();
      await new Promise(resolve => requestAnimationFrame(resolve));
      samples.push(performance.now() - start);
    }
    return samples.sort((a,b)=>a-b);
  });
  await field('chart').selectOption('boosted'); assert.match(await page.locator('[data-info]').innerText(), /S′/);
  await field('observer').selectOption('line:particle');
  assert.match(await page.locator('[data-frame]').innerText(), /max \|g\(k,k\)\|/);
  await field('chart').selectOption('cartesian');
  await field('line').selectOption('clock');
  await act('advance').click();
  assert.ok(Math.abs(Number(await field('time').getAttribute('max'))-6)<1e-10);
  await field('line').selectOption('particle');
  await field('title').fill('Probe'); await act('create').focus(); await page.keyboard.press('Enter');
  const probe = await field('line').inputValue(); assert.match(await page.locator('[data-event]').innerText(), /Probe/);
  await field('cursor').fill('2.173'); await field('cursor').press('Tab'); await field('v1').fill('0.2');
  await act('corner').click(); assert.match(await page.locator('[data-event]').innerText(), /Piecewise/);
  await field('line').selectOption('ray'); await field('filter').selectOption('fixed');
  await field('filter').selectOption('projection'); await field('axis1').selectOption('2'); await field('axis1').selectOption('1');
  await field('line').selectOption(probe); await act('volume').click();
  await page.locator('.nv-plot canvas').waitFor(); assert.ok(requests.some(u => /\/three-/.test(u)));
  const before = await page.locator('[data-event]').innerText();
  await act('right').click(); await act('zoomIn').click(); assert.equal(await page.locator('[data-event]').innerText(), before);
  await act('slice').click(); await page.waitForFunction(() => document.querySelector('[data-slice]')?.textContent.includes('γ'));
  await field('sliceAxis').selectOption('1'); assert.match(await page.locator('[data-slice]').innerText(), /no spatial-distance/);
  await field('sliceAxis').selectOption('0');
  await act('diagram').click(); await act('Home').click();
  await page.locator('.nv-plot').scrollIntoViewIfNeeded();
  const center = await page.locator('.nv-plot circle').last().boundingBox(); await page.mouse.click(center.x + center.width / 2, center.y + center.height / 2);
  await page.locator('[data-candidate]').first().waitFor(); assert.ok(await page.locator('[data-candidate]').count() >= 2);
  await page.locator('[data-candidate]').first().click();
  await page.locator('.nv .st-header a[href="#/spacetime/minkowski"]').click(); await page.locator('[data-proper]').waitFor();
  await page.goBack(); await act('diagram').waitFor(); assert.ok((await field('line').innerText()).includes('Probe'));
  await page.goForward(); await page.locator('[data-proper]').waitFor();
  await page.locator('a[href="#/spacetime/navigator"]').click(); await act('volume').click(); await page.locator('.nv-plot canvas').waitFor();
  await page.evaluate(() => { window.retiredGL = document.querySelector('.nv-plot canvas').getContext('webgl2'); });
  await page.locator('.nv details').filter({ has: act('start') }).locator('summary').click();
  await act('start').click(); await page.waitForFunction(() => document.querySelector('[data-camera]').dataset.status === 'tracking');
  assert.equal(await page.evaluate(() => fixtureTracks.filter(t => t.readyState === 'live').length), 1);
  await page.locator('.nv .st-header nav a[href="#/geometry"]').click(); await page.locator('#viewport canvas').waitFor();
  await page.waitForFunction(() => window.retiredGL.isContextLost() && fixtureTracks.every(t => t.readyState === 'ended'));
  await page.goBack(); await act('diagram').click(); await page.locator('.nv details').filter({ has: act('start') }).locator('summary').click();
  await page.evaluate(() => window.deferPermission = true); await act('start').click();
  await page.waitForFunction(() => typeof finishPermission === 'function');
  await page.evaluate(() => location.hash = '#/spacetime/minkowski'); await page.locator('[data-proper]').waitFor();
  await page.evaluate(() => window.finishPermission());
  await page.waitForFunction(() => fixtureTracks.every(t => t.readyState === 'ended'));
  await page.waitForFunction(() => pendingFrames.size === 0);
  const client = await page.context().newCDPSession(page);
  const heap = async () => { await client.send('HeapProfiler.collectGarbage'); return (await client.send('Runtime.getHeapUsage')).usedSize; };
  const heapStart = await heap();
  for (let i = 0; i < 3; i++) {
    await page.locator('a[href="#/spacetime/navigator"]').click(); await act('volume').click(); await page.locator('.nv-plot canvas').waitFor();
    await page.locator('.nv .st-header nav a[href="#/spacetime/minkowski"]').click(); await page.locator('[data-proper]').waitFor();
  }
  const heapEnd = await heap();
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  mobile.on('pageerror', e => errors.push(e.message)); await mobile.goto(base + '#/spacetime/navigator');
  const swipe = await mobile.context().newCDPSession(mobile);
  await mobile.locator('.nv-plot').waitFor();
  const pinned = await mobile.locator('.nv-plot').boundingBox();
  await swipe.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:10,y:690,id:1}]});
  for (const y of [630,550,460,350]) {
    await swipe.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:10,y,id:1}]});
  }
  await swipe.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  await mobile.waitForFunction(() => document.querySelector('.lab-panels').scrollTop > 100);
  assert.deepEqual(await mobile.locator('.nv-plot').boundingBox(), pinned);
  await swipe.detach();
  await mobile.locator('.nv-plot').scrollIntoViewIfNeeded();
  const c = await mobile.locator('.nv-plot circle').last().boundingBox();
  await mobile.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
  await mobile.locator('[data-candidate]').first().tap();
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await mobile.locator('.nv-plot').scrollIntoViewIfNeeded();
  const touch = await mobile.context().newCDPSession(mobile);
  const box = await mobile.locator('.nv-plot').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  const coords = () => mobile.locator('.nv-plot polyline').first().getAttribute('points');
  const beforePinch = await coords(), beforeReadout = await mobile.locator('[data-event]').innerText();
  for (const [type, spread] of [['touchStart', 20], ['touchMove', 33], ['touchEnd', 0]]) await touch.send('Input.dispatchTouchEvent', { type, touchPoints: spread ? [{ x: x - spread, y, id: 1 }, { x: x + spread, y, id: 2 }] : [] });
  assert.notEqual(await coords(), beforePinch); assert.equal(await mobile.locator('[data-event]').innerText(), beforeReadout);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ chrome: browser.version(), loadMs, inputToNextFrameMedianMs: inputMs[3], inputToNextFrameMaxMs: inputMs.at(-1), heapStart, heapEnd, remainingTrackCount: await page.evaluate(() => fixtureTracks.filter(t => t.readyState === 'live').length), pendingFrames: await page.evaluate(() => pendingFrames.size), retiredContextLost: await page.evaluate(() => retiredGL.isContextLost()), mobileWidth: 390 }));
} finally { await browser.close(); }
