import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-gl=angle','--use-angle=metal']});
try{
  const page=await browser.newPage({viewport:{width:1366,height:850},hasTouch:true});
  const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
  const $=sel=>page.locator(sel),button=k=>$('[data-action="'+k+'"]'),field=k=>$('[name="'+k+'"]');
  const pane=$('[data-pane=cinematic]'),svg=pane.locator('svg');
  const enter=async()=>{await button('cinematic').click();await pane.locator('canvas').waitFor();await page.waitForFunction(()=>document.querySelector('[data-cinema-caption]')?.textContent);};
  const ready=()=>page.waitForFunction(()=>document.querySelector('[name=track]')?.options.length && !document.querySelector('[name=fraction]').disabled);
  const scrub=async v=>field('fraction').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},v);
  const snapshot=async name=>{if(process.env.CINEMATIC_SCREENSHOTS){await mkdir(process.env.CINEMATIC_SCREENSHOTS,{recursive:true});await page.screenshot({path:join(process.env.CINEMATIC_SCREENSHOTS,name+'.png')});}};
  await page.addInitScript(()=>{
    window.liveWorkers=new Set();window.skyCount=0;window.draws=0;
    const resize=window.ResizeObserver;
    window.cinemaObservers=new Set();
    window.ResizeObserver=class extends resize{
      observe(el,...args){if(el.dataset.pane==='cinematic')window.cinemaObservers.add(this);super.observe(el,...args);}
      disconnect(){window.cinemaObservers.delete(this);super.disconnect();}
    };
    const draw=WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements=function(...args){
      const value=draw.apply(this,args);
      if(this.canvas.parentElement?.dataset.pane==='cinematic'){
        window.draws++;
        if(window.measureImage){
          const pixels=new Uint8Array(64*64*4);
          this.readPixels(Math.floor(this.drawingBufferWidth/2)-32,Math.floor(this.drawingBufferHeight/2)-32,64,64,this.RGBA,this.UNSIGNED_BYTE,pixels);
          window.corePixels=Array.from(pixels.filter((_,i)=>i%4!==3));window.measureImage=false;
        }
      }
      return value;
    };
    const Native=Worker;
    window.Worker=class extends Native{
      constructor(...args){super(...args);window.liveWorkers.add(this);if(String(args[0]).includes('sky.worker'))window.skyCount++;}
      terminate(){window.liveWorkers.delete(this);super.terminate();}
    };
  });
  await page.goto((process.env.MANIFOLD_PREVIEW_URL||'http://127.0.0.1:4175/')+'#/spacetime/white-hole');
  await ready();assert.equal(await $('canvas').count(),0);
  await enter();await page.waitForFunction(()=>window.skyCount===1&&window.liveWorkers.size===0);
  await page.evaluate(()=>{window.firstCanvas=document.querySelector('[data-pane=cinematic] canvas');window.firstGL=firstCanvas.getContext('webgl2');});
  async function matches(){
    const [q,r,text]=await Promise.all([pane.getAttribute('data-focus'),pane.getAttribute('data-radius'),$('[data-event]').innerText()]);
    const inspected=text.match(/\(T, X\) = \(([^,]+), ([^)]+)\)/);
    for(const [i,x] of q.split(',').entries())assert.ok(Math.abs(+x-Number(inspected[i+1]))<1e-5);
    assert.ok(Math.abs(+r-Number(text.match(/\nr = ([^\n]+)/)[1]))<1e-5);
  }
  for(const key of ['white','black']){
    await field('track').selectOption(key);await scrub(0);await matches();
    const r=+(await pane.getAttribute('data-radius'));
    await scrub(1);await matches();const last=+(await pane.getAttribute('data-radius'));
    assert.ok(key==='white'?last>r:last<r);
    assert.equal(await pane.getAttribute('data-focus-region'),key==='white'?'I':'II');
  }
  await field('track').selectOption('white');
  async function imageAt(f){
    await page.evaluate(()=>window.measureImage=true);await scrub(f);
    return page.evaluate(()=>window.corePixels);
  }
  const pixels0=await imageAt(.1),pixels1=await imageAt(.66);
  const changed=pixels0.filter((x,i)=>Math.abs(x-pixels1[i])>4).length;
  assert.ok(changed>pixels0.length*.05);
  const idle=await page.evaluate(()=>window.draws);await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>window.draws),idle);
  await snapshot('cinematic');
  for(const companion of ['kruskal','penrose']){
    await field('companion').selectOption(companion);assert.ok(await $('[data-plot='+companion+']').isVisible());await matches();
    assert.ok(await page.evaluate(()=>firstCanvas===document.querySelector('[data-pane=cinematic] canvas')));
  }
  const math=$('[data-plot=penrose]'),box=await math.boundingBox();
  await page.mouse.click(box.x+box.width*.37,box.y+box.height*.49);await matches();
  assert.equal(await pane.locator('[data-object=event]').count(),1);
  await scrub(.42);
  const mark=pane.locator('[data-object=black] circle').last(), mbox=await mark.boundingBox();
  await page.mouse.click(mbox.x+mbox.width/2,mbox.y+mbox.height/2);
  assert.equal(await field('track').inputValue(),'black');await matches();
  await snapshot('linked');
  await field('overlay').uncheck();assert.equal(await pane.locator('.wh-horizon-circle').isVisible(),false);
  await field('overlay').check();await field('companion').selectOption('solo');
  const ct=await svg.boundingBox(),cx=ct.x+ct.width/2,cy=ct.y+ct.height/2;
  const transform=()=>pane.locator('[data-object=black]').getAttribute('transform');
  const initial=await transform();await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+100,cy+20,{steps:6});await page.mouse.up();
  assert.notEqual(await transform(),initial);
  const radius=()=>pane.locator('.wh-horizon-circle').getAttribute('r');
  const r0=await radius();await page.mouse.wheel(0,-110);await page.waitForFunction(r=>document.querySelector('.wh-horizon-circle').getAttribute('r')!==r,r0);
  const cdp=await page.context().newCDPSession(page), touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const finger=(x,id)=>({x,y:cy,id});
  const beforeTouch=await radius();await touch('touchStart',[finger(cx-35,1),finger(cx+35,2)]);await touch('touchMove',[finger(cx-75,1),finger(cx+75,2)]);await touch('touchEnd',[]);
  assert.notEqual(await radius(),beforeTouch);await button('reset').click();
  await button('play').click();const initialTime=await $('[data-time]').innerText();
  const cadence=await page.evaluate(async()=>{const a=[];await new Promise(resolve=>{function frame(t){a.push(t);if(a.length===61)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});
    const d=a.slice(1).map((t,i)=>t-a[i]).sort((a,b)=>a-b);return {median:d[30],p95:d[56]};});
  await button('play').click();assert.notEqual(await $('[data-time]').innerText(),initialTime);await matches();
  for(const mode of ['light','particle']){
    await field('mode').selectOption(mode);await ready();
    await field('preset').selectOption('IV');await field('direction').selectOption('right');await button('run').click();await ready();await scrub(0);
    assert.equal(await pane.getAttribute('data-focus-region'),'IV');await scrub(1);await matches();
    assert.ok(await pane.locator('[data-object='+mode+']').isVisible());
  }
  await field('mode').selectOption('light');await ready();await field('preset').selectOption('I');
  await field('direction').selectOption('left');await button('run').click();await ready();await scrub(1);
  assert.equal(await pane.getAttribute('data-focus-region'),'II');await matches();
  await field('mode').selectOption('causal');await button('b').click();await matches();
  const aBox=await pane.locator('[data-object=a] circle').last().boundingBox();
  await page.mouse.click(aBox.x+aBox.width/2,aBox.y+aBox.height/2);
  assert.equal(await button('a').getAttribute('aria-pressed'),'true');await matches();
  await button('lang').click();assert.equal(await button('cinematic').innerText(),'Cinematic view');
  assert.match(await pane.locator('h2').innerText(),/Not an observational image/);
  await button('both').click();assert.equal(await $('canvas').count(),0);
  assert.ok(await page.evaluate(()=>firstGL.isContextLost()&&!cinemaObservers.size&&!liveWorkers.size));assert.equal(await $('[data-plot]:visible').count(),2);
  await enter();assert.equal(await page.evaluate(()=>window.skyCount),1);
  await field('mode').selectOption('compare');await ready();
  await page.setViewportSize({width:390,height:844});await field('companion').selectOption('kruskal');
  const mobile=await pane.boundingBox();await $('.wh aside').evaluate(el=>el.scrollTop=el.scrollHeight);assert.deepEqual(await pane.boundingBox(),mobile);
  assert.ok(mobile.width>100&&mobile.height>100);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await field('companion').selectOption('solo');await scrub(.72);await snapshot('mobile');
  await page.evaluate(()=>window.lastGL=document.querySelector('[data-pane=cinematic] canvas').getContext('webgl2'));
  await button('play').click();await $('.wh header a[href="#/spacetime/kerr"]').click();
  await page.waitForFunction(()=>lastGL.isContextLost()&&!cinemaObservers.size&&document.querySelector('[data-optical]')?.dataset.ready);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({chrome:browser.version(),cadence,changedCoreChannels:changed,mobile,errors}));
}finally{await browser.close();}
