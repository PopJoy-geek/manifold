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
  await enter(''); await page.locator('.route-error, [data-manifold-select]').first().waitFor();
  if (await page.locator('.route-error').count()) throw new Error(await page.locator('.route-error').innerText());
  await geometry('sphere');
  await page.locator('[data-point-form] button[type=submit]').click();
  const selected = await page.locator('[data-point-status]').innerText();
  await page.locator('[data-hand-start]').click();
  await page.waitForFunction(() => window.fixtureTrack?.readyState === 'live');
  await page.locator('.app-header a[href="#/spacetime/minkowski"]').click();
  await wait('[data-diagram] svg');
  assert.equal(await page.evaluate(() => window.fixtureTrack.readyState), 'ended');
  assert.equal(await page.locator('#viewport canvas').count(), 0);
  assert.equal(await page.locator('[data-proper]').innerText(), '4 s');
  const run = page.locator('.st-apply'), feedback = page.locator('[data-run-status]');
  await run.click();
  assert.match(await feedback.innerText(), /第 1 次实验完成。.*运动钟走过 4 秒/);
  await run.click();
  assert.match(await feedback.innerText(), /第 2 次实验完成/);
  await page.locator('[data-concept="clocks"] summary').click();
  assert.match(await page.locator('[data-concept="clocks"] dl').innerText(), /随身携带/);
  await page.locator('[data-frame="boosted"]').click();
  await page.locator('[data-select="departure"]').click();
  assert.equal(await page.locator('.st-inspector h2 span').innerText(), 'A');
  await page.locator('[data-select="arrival"]').click();
  await page.locator('[data-language]').click();
  assert.equal(await page.locator('h1').innerText(), 'Minkowski Explorer');
  assert.match(await feedback.innerText(), /Run 2 complete/);
  assert.match(await page.locator('[data-concept="clocks"] dl').innerText(), /Proper time/);
  await page.locator('input[name="speed"]').fill('-0.8');
  assert.match(await feedback.innerText(), /Inputs changed/);
  await page.locator('.st-apply').click();
  assert.equal(await page.locator('[data-proper]').innerText(), '3 s');
  assert.match(await feedback.innerText(), /Run 3 complete.*travelling clock records 3 s/);
  await page.locator('#frame-beta').focus(); await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('[data-beta-value]').innerText(), '0.59');
  await page.locator('input[name="speed"]').fill('1');
  await page.locator('.st-apply').click();
  assert.equal(await page.locator('[role=alert]').isVisible(), true);
  assert.equal(await page.locator('[data-proper]').innerText(), '3 s');
  assert.match(await page.locator('[role=alert]').innerText(), /between −1 and 1/);
  await page.locator('input[name="speed"]').fill('-0.8');
  await run.click();
  assert.match(await feedback.innerText(), /Run 4 complete/);
  const initial = page.locator('form details');
  await initial.locator('summary').click();
  await page.locator('[name=q2]').fill('');
  await initial.locator('summary').click();
  await run.click();
  assert.ok(await initial.evaluate(el => el.open));
  assert.match(await page.locator('[role=alert]').innerText(), /initial coordinate/);
  assert.equal(await page.locator('[data-proper]').innerText(), '3 s');
  await page.locator('[name=q2]').fill('0');
  await run.click();
  assert.match(await feedback.innerText(), /Run 5 complete/);
  await page.goBack(); await geometry('sphere');
  assert.equal(await page.locator('[data-point-status]').innerText(), selected);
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
  for (const hash of ['#/spacetime/schwarzschild', '#/geometry/unknown', '#/invalid']) {
    await enter(hash); await wait('.route-error'); assert.equal(await page.locator('#viewport canvas,[data-diagram]').count(), 0);
    await page.locator('.route-error a').click(); await geometry('sphere');
  }
  const direct = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const requests = []; direct.on('request', r => requests.push(r.url()));
  await direct.goto(base + '#/spacetime'); await direct.waitForURL('**/#/spacetime/minkowski');
  await direct.locator('[data-diagram] svg').waitFor();
  await direct.reload(); await direct.locator('[data-diagram] svg').waitFor();
  assert.equal(await direct.locator('[data-proper]').innerText(), '4 s');
  assert.equal(await direct.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.ok(!requests.some(u => /\/three-|vision_bundle|hand_landmarker/.test(u)));
  assert.deepEqual(errors, []);
  console.log('PASS production Chrome', browser.version(), 'default sphere, five deep links, clock/frame/language, history, refresh, error recovery, repeated mounts, synthetic track release, mobile layout and independent Spacetime load.');
} finally { await browser.close(); }
