const asset=name=>import.meta.env.BASE_URL+'paper/2608.29229v1/'+name+'.webp';
export function paperReference(el,c,t){
 const figure=c.parameters.quadrants?2:c.parameters.bubble?3:c.id==='jet'?5:c.id==='m1a'?6:c.geometryId==='kerr'?7:null;
 if(!figure)return ()=>{};
 let timer,index=0;
 const frames=figure===3?[1,2,3,4,5]:figure===5?[1,2,3]:[];
 const label=i=>figure===3?'t = '+(90*i)+' / '+(100*i):'t = '+[60,80,100][i-1];
 el.innerHTML='<h3>'+t('论文原图','Paper reference')+' · Fu & Liu</h3><label>'+t('显示','Display')+' <select data-fig></select></label><span data-reference-time></span><figure><img style="width:100%;height:auto" alt=""><figcaption></figcaption></figure>';
 const credit=document.createElement('a');
 credit.href=import.meta.env.BASE_URL+'paper/2608.29229v1/ATTRIBUTION.txt';
 credit.textContent='Guosheng Fu & Jian-Guo Liu · arXiv:2608.29229v1 · CC BY-NC-ND 4.0';
 el.append(credit);
 const select=el.querySelector('select'),img=el.querySelector('img'),cap=el.querySelector('figcaption'),time=el.querySelector('span');
 for(const f of figure===3?[3,4]:figure===7?[7,8]:[figure])select.add(new Option('Fig. '+f,f));
 function draw(){
   const fig=+select.value,playing=frames.length&&fig===figure&&index>0;
   const id='fig'+fig+(playing?(fig===3?'-row':'-col')+index:'');
   img.src=asset(id);img.alt='Fu & Liu · Fig. '+fig+(playing?' · '+label(index):'');
   cap.textContent=img.alt+(fig===3?' · ln ρ · [−2.1, 0.9] / [−0.1, 2.1]':fig===4?' · sOE = 0.01, 0.02, 0.05':fig===5?' · ln ρ ∈ [−7.7, 1.9] · Sρ':fig===7?' · KS':fig===8?' · BL':'');
 }
 const stop=()=>{clearInterval(timer);timer=null;};
 function controls(){stop();index=0;time.replaceChildren();
   if(frames.length&&+select.value===figure){const pick=document.createElement('select'),play=document.createElement('button');
     pick.add(new Option(t('整幅图','Full figure'),0));frames.forEach(i=>pick.add(new Option(label(i),i)));pick.onchange=()=>{stop();play.textContent=t('播放参考帧','Play reference frames');index=+pick.value;draw();};
     play.textContent=t('播放参考帧','Play reference frames');play.onclick=()=>{if(timer){stop();play.textContent=t('播放参考帧','Play reference frames');return;}
       const advance=()=>{index=index%frames.length+1;pick.value=index;draw();};advance();play.textContent=t('暂停','Pause');timer=setInterval(advance,1000);};time.append(pick,play);}
   draw();}
 select.onchange=controls;controls();return stop;
}
