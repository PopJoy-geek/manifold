// Automated acceptance against a running production preview, with synthetic pointer input.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-gl=angle','--use-angle=metal']});
const base=process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/';
try {
  const page=await browser.newPage({viewport:{width:1366,height:850}});
  page.setDefaultTimeout(12000);
  const screenshotDir=process.env.WHITE_HOLE_SCREENSHOTS;
  if(screenshotDir)await mkdir(screenshotDir,{recursive:true});
  const shot=name=>screenshotDir?page.screenshot({path:join(screenshotDir,name+'.png')}):Promise.resolve();
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
  await page.addInitScript(()=>{
    window.whWorkers=new Set();window.whFrames=new Set();window.whObservers=new Set();
    const WorkerBase=window.Worker,Observer=window.ResizeObserver,raf=window.requestAnimationFrame.bind(window),caf=window.cancelAnimationFrame.bind(window);
    window.Worker=class extends WorkerBase{
      constructor(...args){super(...args);if(location.hash.endsWith('/white-hole'))window.whWorkers.add(this);}
      terminate(){window.whWorkers.delete(this);super.terminate();}
    };
    window.ResizeObserver=class extends Observer{
      constructor(fn){super(fn);if(location.hash.endsWith('/white-hole'))window.whObservers.add(this);}
      disconnect(){window.whObservers.delete(this);super.disconnect();}
    };
    window.requestAnimationFrame=fn=>{
      const id=raf(t=>{window.whFrames.delete(id);fn(t);});
      if(location.hash.endsWith('/white-hole'))window.whFrames.add(id);
      return id;
    };
    window.cancelAnimationFrame=id=>{window.whFrames.delete(id);caf(id);};
  });
  const $=s=>page.locator(s), act=k=>$('[data-action="'+k+'"]'),input=k=>$('[name="'+k+'"]');
  const ready=()=>page.waitForFunction(()=>document.querySelector('[name=track]')?.options.length && !document.querySelector('[name=fraction]').disabled);
  const mode=k=>input('mode').selectOption(k), pen=$('[data-plot=penrose]');
  await page.goto(base+'#/spacetime/kerr');
  await page.waitForFunction(()=>document.querySelector('[data-optical]')?.dataset.ready);
  await page.evaluate(()=>window.previousGL=document.querySelector('[data-optical]').getContext('webgl2'));
  const then=performance.now();
  await $('a[href="#/spacetime/white-hole"]').click();
  try{await ready();}catch(error){console.error((await page.locator('body').innerText()).slice(0,3000));throw error;}
  const initialMs=performance.now()-then;
  assert.ok(await page.evaluate(()=>window.previousGL.isContextLost()));
  assert.equal(await $('canvas').count(),0);
  assert.match(await $('h1').innerText(),/白洞/);
  await act('both').click();assert.equal(await $('[data-plot]:visible').count(),2);
  assert.equal(await input('track').locator('option').count(),2);
  const sample=async f=>{await input('fraction').evaluate((el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}));},f);};
  await input('track').selectOption('white');await sample(0);assert.match(await $('[data-region]').innerText(),/IV/);
  await sample(1);assert.match(await $('[data-region]').innerText(),/右侧/);
  await input('track').selectOption('black');assert.match(await $('[data-region]').innerText(),/II/);
  assert.match(await $('[data-sample]').innerText(),/0.4M/);
  await $('[data-curvature] summary').click();await page.waitForFunction(()=>document.querySelector('[data-tensor]').textContent.includes('K ='));
  await $('[data-curvature] summary').click();
  await sample(.43);await input('track').selectOption('white');
  const lineMarker=pen.locator('circle').nth(1);
  const position=await lineMarker.boundingBox();
  await page.mouse.click(position.x+position.width/2,position.y+position.height/2);
  assert.equal(await input('track').inputValue(),'black');
  await $('.wh aside').evaluate(el=>el.scrollTop=0);await shot('comparison');
  await act('lang').click();assert.equal(await $('h1').innerText(),'White Hole Explorer');
  await sample(.3);const first=await pen.locator('circle').first().getAttribute('cx');
  await act('play').click();
  const cadence=await page.evaluate(async()=>{
    const times=[];
    await new Promise(resolve=>{function frame(t){times.push(t);if(times.length===46)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});
    const intervals=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
    return {medianMs:intervals[22],p95Ms:intervals[42]};
  });
  await act('play').click();
  assert.notEqual(await pen.locator('circle').first().getAttribute('cx'),first);
  await act('plus').click();const before=await pen.locator('path').first().getAttribute('d');
  const bounds=await pen.boundingBox(),cx=bounds.x+bounds.width*.5,cy=bounds.y+bounds.height*.5;
  await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+35,cy+10,{steps:4});await page.mouse.up();
  assert.notEqual(await pen.locator('path').first().getAttribute('d'),before);await act('reset').click();
  for(const k of ['particle','light']){
    await mode(k);await ready();await input('preset').selectOption('IV');await input('direction').selectOption('right');await act('run').click();await ready();
    await sample(1);assert.match(await $('[data-sample]').innerText(),k==='light'?/Null/:/Timelike/);
    await input('T').fill('2');await input('X').fill('0');await act('run').click();assert.match(await $('[data-message]').innerText(),/Launch requires/);
  }
  await mode('causal');await page.waitForFunction(()=>document.querySelector('[data-relation]').textContent.includes('s² ='));
  const old=await $('[data-relation]').innerText();await act('b').click();await page.mouse.click(cx+30,cy);
  await page.waitForFunction(prev=>{const text=document.querySelector('[data-relation]').textContent;return text.includes('s² =')&&text!==prev;},old);
  await act('penrose').click();await mode('compare');await ready();await input('m').fill('2');await input('m').press('Enter');await ready();
  await page.reload();await ready();assert.equal(await $('h1').innerText(),'White Hole Explorer');
  await page.setViewportSize({width:390,height:844});await act('both').click();
  const mobile=await pen.boundingBox();assert.ok(mobile.height>110);await $('.wh aside').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await pen.boundingBox(),mobile);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await act('penrose').click();await $('.wh aside').evaluate(el=>el.scrollTop=0);await shot('mobile');
  await act('play').click();await $('.wh header a[href="#/spacetime/kerr"]').click();
  await page.waitForFunction(()=>!window.whWorkers.size&&!window.whFrames.size&&!window.whObservers.size&&document.querySelector('[data-optical]')?.dataset.ready);
  await page.goBack();await ready();await page.goForward();await $('[data-optical]').waitFor();
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({chrome:browser.version(),initialComparisonMs:Math.round(initialMs),cadence,mobile,errors}));
} finally {await browser.close();}
