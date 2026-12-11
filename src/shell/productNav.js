import {collections,guideFor} from './catalog.js';
import {getQuality,setQuality} from './renderQuality.js';
import './product.css';

export function productNavigation(root,language){
  const dialog=document.createElement('dialog');dialog.className='product-dialog';dialog.setAttribute('aria-labelledby','product-title');
  document.body.append(dialog);
  let current='home',tab='labs',trigger,entryButton;
  const t=(zh,en)=>language.get()==='en'?en:zh;
  let localLinks=[];
  function translateLinks(){
    const index=language.get()==='en'?1:0;
    for(const [a,labels] of localLinks)a.textContent=labels[index];
  }
  function draw(){
    const idx=language.get()==='en'?1:0,g=guideFor(current);
    const groups=collections.map(c=>c.labs);
    const library=groups.map((labs,i)=>'<section><h3>'+[t('几何','Geometry'),t('时空','Spacetime'),t('流体动力学','Hydrodynamics')][i]+'</h3>'+labs.map(l=>'<a href="'+l.path+'">'+l.name[idx]+' ↗</a>').join('')+'</section>').join('');
    const guide=g?'<h3>'+g.name[idx]+'</h3>'+[g.description,g.action,g.lesson].map((v,i)=>'<h4>'+[t('观察什么','What you see'),t('怎样操作','What to change'),t('可以学到什么','What to learn')][i]+'</h4><p>'+v[idx]+'</p>').join('')+'<details><summary>'+t('进阶 · 数学与边界','Advanced · mathematics and limits')+'</summary><p>'+g.math[idx]+'</p></details>':'<p>'+t('从一个实验进入指南，可查看观察对象、操作顺序、公式和适用条件。','Open the guide inside a laboratory for its controls, governing mathematics and limits.')+'</p>';
    dialog.innerHTML='<header><h2 id="product-title">'+t('实验室导航','Laboratory menu')+'</h2><button data-close aria-label="'+t('关闭','Close')+'">×</button></header><nav>'+
      ['labs','guide','settings'].map((k,i)=>'<button data-page="'+k+'" aria-pressed="'+(tab===k)+'">'+[t('实验室','Laboratories'),t('科学指南','Guide'),t('设置','Settings')][i]+'</button>').join('')+'</nav>'+
      (tab==='labs'?'<a class="product-home" href="#/">'+t('返回 MANIFOLD 首页','MANIFOLD home')+' ↗</a><div class="product-groups">'+library+'</div>':tab==='guide'?guide+(g?'<button data-copy>'+t('复制当前读数','Copy current readings')+'</button><output></output>':''):
      '<label>'+t('语言','Language')+'<select data-interface-language><option value="zh">中文</option><option value="en">English</option></select></label><label>'+t('光学与三维显示分辨率','Optical and 3D render resolution')+'<select data-quality><option value="auto">'+t('自适应','Adaptive')+'</option><option value="economy">'+t('节能','Economy')+'</option></select></label><p>'+t('节能限制绘图像素，物理参数与求解精度保持固定。再次绘图时生效。','Economy caps drawing pixels on supported views. Physical parameters and solver tolerances stay fixed. Applies on the next draw.')+'</p><button data-full>'+t('切换全屏','Toggle fullscreen')+'</button><p>'+t('摄像头默认关闭。视频和关键点在浏览器内处理。语言和已保存曲面在本机保存。','Camera access starts only on request. Video and landmarks are processed in the browser. Language and saved surfaces use local storage.')+'</p><output></output>');
    if(tab==='settings'){dialog.querySelector('[data-quality]').value=getQuality();dialog.querySelector('[data-interface-language]').value=language.get();}
  }
  function open(target,section='labs'){trigger=target;tab=section;draw();dialog.showModal();}
  dialog.addEventListener('close',()=>{if(trigger?.isConnected)trigger.focus();});
  dialog.addEventListener('click',async e=>{
    if(e.target.closest('[data-close],a')||e.target===dialog){dialog.close();return;}
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.page){tab=b.dataset.page;draw();dialog.querySelector('[data-page="'+tab+'"]').focus();}
    if(b.hasAttribute('data-copy')){
      const nodes=[...root.querySelectorAll('pre, [data-formula], [data-diagnostics], .st-meters, [data-readout], [data-info], [data-result], .bh-overlay dl')];
      const entries=nodes.filter(n=>n.getClientRects().length&&n.innerText.trim()).map(n=>n.innerText.trim());
      const out=dialog.querySelector('output');
      if(!entries.length){out.textContent=t('请先选点或展开读数。','Select an object or expand a readout first.');return;}
      try{await navigator.clipboard.writeText(entries.join('\n'));out.textContent=t('已复制','Copied');}catch{out.textContent=entries.join('\n');}
    }
    if(b.hasAttribute('data-full'))try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{dialog.querySelector('output').textContent=t('此浏览器未提供全屏。','Fullscreen is unavailable here.');}
  });
  dialog.addEventListener('change',e=>{if(e.target.matches('[data-interface-language]')&&language.get()!==e.target.value){
      const target=root.querySelector('[data-home-lang],button[data-language],button[data-action="language"],button[data-action="lang"],button[data-act="lang"],button[data-b="lang"],button[data-help-language="'+e.target.value+'"]');
      target?.click();dialog.querySelector('[data-interface-language]')?.focus();
    }
    if(e.target.matches('[data-quality]')){setQuality(e.target.value);window.dispatchEvent(new Event('resize'));}});
  root.addEventListener('click',e=>{const btn=e.target.closest('[data-directory]');if(btn)open(btn);});
  return {update(lab){
    current=lab;root.dataset.laboratory=lab;if(dialog.open)dialog.close();
    localLinks=[];
    for(const a of root.querySelectorAll('a[href^="#/"]')){
      if(a.children.length||!a.textContent.includes(' · '))continue;
      const labels=a.textContent.trim().split(' · ');
      if(labels.length===2&&labels.some(s=>/[\u3400-\u9fff]/.test(s))){
        if(!/[\u3400-\u9fff]/.test(labels[0]))labels.reverse();
        localLinks.push([a,labels]);
      }
    }
    translateLinks();
    const header=root.querySelector('header');if(!header)return;
    const brand=header.querySelector(':scope > a,:scope > .brand,:scope > b');
    if(brand?.tagName==='A'&&(/MANIFOLD/i.test(brand.textContent)))brand.href='#/';
    if(brand?.tagName==='B'&&brand.textContent==='MANIFOLD'){const link=document.createElement('a');link.href='#/';link.textContent='MANIFOLD';brand.replaceChildren(link);}
    if(lab==='home'||header.querySelector('[data-directory]'))return;
    entryButton=document.createElement('button');entryButton.type='button';entryButton.className='product-menu-toggle';entryButton.dataset.directory='';entryButton.setAttribute('aria-haspopup','dialog');
    entryButton.textContent=t('目录 ☰','Labs ☰');(brand??header.firstElementChild)?.after(entryButton);
  },localize(){translateLinks();document.documentElement.lang=language.get()==='en'?'en':'zh-CN';if(entryButton)entryButton.textContent=t('目录 ☰','Labs ☰');if(dialog.open)draw();}};
}
