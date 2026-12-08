// Run against a local production preview. Playwright is a test driver supplied
// by the caller; the application does not ship a browser automation dependency.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const base = process.env.MANIFOLD_PREVIEW_URL || 'http://127.0.0.1:4175/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH, headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  page.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
  page.on('requestfailed', request => console.error(request.url(), request.failure()?.errorText));
  const wait = selector => page.locator(selector).first().waitFor();
  const geometry = async id => {
    await page.waitForFunction(id => document.querySelector('[data-manifold-select]')?.value === id, id);
    await wait('#viewport canvas');
    assert.equal(await page.locator('#viewport canvas').count(), 1);
    assert.equal(await page.locator('[data-render-error]').isVisible(), false);
  };
  const enter = async hash => { await page.goto(base + hash); };
  // Never request a physical device. Exercise the normal MediaPipe start path
  // with a synthetic MediaStream, then inspect the track after navigation.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = 240;
      const ctx = canvas.getContext('2d');
      ctx.fillRect(0, 0, 320, 240);
      const stream = canvas.captureStream(10);
      window.fixtureTrack = stream.getVideoTracks()[0];
      return stream;
    };
  });
  await enter(''); await page.locator('.atlas a[href="#/geometry/sphere"]').click(); await page.locator('.route-error, [data-manifold-select]').first().waitFor();
  if (await page.locator('.route-error').count()) throw new Error(await page.locator('.route-error').innerText());
  await geometry('sphere');
  await page.locator('[data-point-form] input[name=theta]').fill('72.5');
  await page.locator('[data-point-form] input[name=phi]').fill('210');
  await page.locator('[data-point-form] button[type=submit]').click();
  assert.equal(await page.locator('[data-point-status]').innerText(),'已选择');
  const physicalPoint=()=>page.locator('[data-point-form] input').evaluateAll(inputs=>inputs.map(el=>el.valueAsNumber));
  const selected=await physicalPoint();assert.deepEqual(selected,[72.5,210]);
  await page.locator('[data-hand-start]').click();
  await page.waitForFunction(() => window.fixtureTrack?.readyState === 'live');
  await page.locator('.app-header a[href="#/spacetime/minkowski"]').click();
  await wait('[data-diagram] svg');
  assert.equal(await page.evaluate(() => window.fixtureTrack.readyState), 'ended');
  assert.equal(await page.locator('#viewport canvas').count(), 0);
  assert.equal(await page.locator('[data-proper]').innerText(), '4 s');
  const run = page.locator('.st-apply'), feedback = page.locator('[data-run-status]');
  const diagram = page.locator('[data-diagram]');
  const stationaryBounds = await diagram.boundingBox();
  const settings = page.locator('.lab-settings');
  await page.locator('[data-concept="clocks"] summary').click();
  await settings.hover(); await page.mouse.wheel(0, 2000);
  await page.waitForFunction(() => document.querySelector('.lab-settings').scrollTop > 0);
  assert.deepEqual(await diagram.boundingBox(), stationaryBounds);
  await page.locator('[data-concept="clocks"] summary').click();
  await run.click();
  assert.match(await feedback.innerText(), /第 1 次实验完整结果。.*运动钟走过 4 秒/);
  await run.click();
  assert.match(await feedback.innerText(), /第 2 次实验完整结果/);
  await page.waitForFunction(() => Number(document.querySelector('[data-progress]').value) > .02);
  await page.locator('[data-play]').click();
  const paused = await page.locator('[data-bead="moving"]').getAttribute('transform');
  await page.waitForTimeout(100);
  assert.equal(await page.locator('[data-bead="moving"]').getAttribute('transform'), paused);
  await page.locator('[data-progress]').evaluate(el => {
    el.value = '0.5';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.notEqual(await page.locator('[data-bead="moving"]').getAttribute('transform'), paused);
  assert.equal(await page.locator('[data-proper]').innerText(), '2 s');
  assert.equal(await page.locator('[data-stationary]').innerText(), '2.5 s');
  assert.equal(await page.locator('[data-readout=s1]').innerText(), '1.5');
  await page.locator('[data-concept="clocks"] summary').click();
  assert.match(await page.locator('[data-concept="clocks"] dl').innerText(), /随身携带/);
  await page.locator('[data-frame="boosted"]').click();
  assert.equal(await page.locator('[data-readout=b1]').innerText(), '0');
  assert.equal(await page.locator('[data-readout=dt]').innerText(), '2 s');
  assert.equal(await page.locator('[data-proper]').innerText(), '2 s');
  await page.locator('[data-select="departure"]').click();
  assert.equal(await page.locator('.st-inspector h2 span').innerText(), 'A');
  await page.locator('[data-select="arrival"]').click();
  await page.locator('[data-language]').click();
  assert.equal(await page.locator('h1').innerText(), 'Minkowski Explorer');
  assert.match(await feedback.innerText(), /Run 2 totals/);
  assert.match(await page.locator('[data-concept="clocks"] dl').innerText(), /Proper time/);
  await page.locator('input[name="speed"]').fill('-0.8');
  assert.match(await feedback.innerText(), /Inputs changed/);
  await page.locator('.st-apply').click();
  await page.waitForFunction(() => document.querySelector('[data-play]').textContent === 'Replay');
  assert.equal(await page.locator('[data-readout=s1]').innerText(), '-4');
  assert.equal(await page.locator('[data-proper]').innerText(), '3 s');
  assert.match(await feedback.innerText(), /Run 3 totals.*travelling clock records 3 s/);
  await page.locator('#frame-beta').focus(); await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('[data-beta-value]').innerText(), '0.59');
  await page.locator('input[name="speed"]').fill('1');
  await page.locator('.st-apply').click();
  assert.equal(await page.locator('[role=alert]').isVisible(), true);
  assert.equal(await page.locator('[data-proper]').innerText(), '3 s');
  assert.match(await page.locator('[role=alert]').innerText(), /between −1 and 1/);
  await page.locator('input[name="speed"]').fill('-0.8');
  await run.click();
  assert.match(await feedback.innerText(), /Run 4 totals/);
  const initial = page.locator('form details');
  await initial.locator('summary').click();
  await page.locator('[name=q2]').fill('');
  await initial.locator('summary').click();
  await run.click();
  assert.ok(await initial.evaluate(el => el.open));
  assert.match(await page.locator('[role=alert]').innerText(), /initial coordinate/);
  assert.match(await feedback.innerText(), /^$/);
  await page.locator('[name=q2]').fill('0');
  await run.click();
  assert.match(await feedback.innerText(), /Run 5 totals/);
  await page.goBack(); await geometry('sphere');
  assert.equal(await page.locator('[data-point-status]').innerText(),'SELECTED');
  assert.deepEqual(await physicalPoint(),selected);
  await page.goForward(); await wait('[data-diagram]');
  assert.equal(await page.locator('[data-proper]').innerText(), '3 s');
  assert.equal(await page.locator('h1').innerText(), 'Minkowski Explorer');
  for (const id of ['plane', 'cylinder', 'saddle', 'torus', 'sphere']) {
    await enter('#/geometry/' + id); await geometry(id);
  }
  await page.locator('[data-manifold-select]').selectOption('torus');
  await page.waitForURL('**/#/geometry/torus');
  await page.reload(); await geometry('torus');
  for (let i = 0; i < 4; i++) {
    await page.locator('.app-header .lab-switch').click(); await wait('[data-diagram] svg');
    await page.locator('.st-header nav a[href="#/geometry"]').click(); await geometry('torus');
  }
  for (const hash of ['#/spacetime/kerr/unknown', '#/geometry/unknown', '#/invalid']) {
    await enter(hash); await wait('.route-error'); assert.equal(await page.locator('#viewport canvas,[data-diagram]').count(), 0);
    await page.locator('.route-error a').click(); await geometry('sphere');
  }
  const direct = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const requests = []; direct.on('request', r => requests.push(r.url()));
  await direct.goto(base + '#/spacetime'); await direct.waitForURL('**/#/spacetime/minkowski');
  await direct.locator('[data-diagram] svg').waitFor();
  const mobileDiagram = direct.locator('[data-diagram]');
  const pinned = await mobileDiagram.boundingBox();
  await direct.locator('[name=speed]').fill('0.8');
  await direct.locator('[data-concept=causal] summary').click();
  assert.deepEqual(await mobileDiagram.boundingBox(), pinned);
  assert.ok(pinned.height > 100 && pinned.y >= 0 && pinned.y + pinned.height < 844);
  await direct.setViewportSize({ width: 390, height: 410 });
  await direct.locator('[name=duration]').fill('4');
  await direct.waitForFunction(() => document.querySelector('.lab-workspace').getBoundingClientRect().bottom <= innerHeight + 1);
  const compact = await mobileDiagram.boundingBox();
  assert.ok(compact.height > 65 && compact.y >= 0 && compact.y + compact.height < 410);
  await direct.locator('.st-apply').click();
  await direct.locator('[data-select=arrival]').click();
  assert.equal(await direct.locator('[data-proper]').innerText(), '2.4 s');
  await direct.setViewportSize({ width: 390, height: 844 });
  await direct.reload(); await direct.locator('[data-diagram] svg').waitFor();
  assert.equal(await direct.locator('[data-proper]').innerText(), '4 s');
  assert.equal(await direct.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.ok(!requests.some(u => /\/three-|vision_bundle|hand_landmarker/.test(u)));
  assert.deepEqual(errors, []);
  console.log('PASS production Chrome', browser.version(), 'home to sphere, five deep links, clock/frame/language, history, refresh, error recovery, repeated mounts, synthetic track release, mobile layout and independent Spacetime load.');
} finally { await browser.close(); }
