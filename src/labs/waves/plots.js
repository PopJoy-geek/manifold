const teal='#84e5df',gold='#f2c48a',blue='#a8aff1';
export function charts(canvas,model,t,full,noise,epoch,en){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const d=Math.min(devicePixelRatio,1.6),key=[w,h,d,full,noise,epoch,en].join('/');
  let cache=canvas.chartCache;
  if(!cache||cache.model!==model||cache.key!==key){
    const layer=document.createElement('canvas');layer.width=Math.round(w*d);layer.height=Math.round(h*d);const c=layer.getContext('2d');c.scale(d,d);
    c.fillStyle='#0b1725';c.fillRect(0,0,w,h);const name=(zh,english)=>en?english:zh;
    const series=full?[['h₊ / h×',['hp','hc']],['f GW · Hz',['f']],[name('应变振幅','Strain envelope'),['amp']],
      ...(model.bin?[[name('轨道间距 · km','Separation · km'),['R']],[name('辐射能量 · M☉c²','Radiated energy · M☉c²'),['energy']],[name('轨道相位 · rad','Orbital phase · rad'),['orbPhase']]]:[]),
      [name('探测应变','Detector strain'),noise?['strain','noise','mixed']:['strain']]]:[[name('发射 h₊ · h×','Emitted h₊ · h×'),['hp','hc']],[name('探测应变','Detector strain'),noise?['mixed','strain']:['strain']]];
    const cols=full?2:(w<420?1:2),rows=Math.ceil(series.length/cols),boxes=[];
    series.forEach(([title,fields],i)=>{const bw=w/cols,bh=h/rows,x=(i%cols)*bw+7,y=Math.floor(i/cols)*bh+4;
      const l=x+3,top=y+19,r=x+bw-18,bottom=y+bh-12;boxes.push([l,top,r,bottom]);c.font='11px system-ui';c.fillStyle='#c2d2dc';c.fillText(title,x,y+10);
      const val=(s,f)=>f==='R'?s.R*299792.458:f==='energy'?s.energy/4.9254909476412675e-6:f==='orbPhase'?s.phase/2:s[f];
      const observed=fields.includes('strain')||fields.includes('mixed'),empty=observed&&model.bin&&epoch==='source';
      let low=Infinity,high=-Infinity;
      if(!empty)for(const s of model.samples)for(const f of fields){const v=val(s,f);if(Number.isFinite(v)){low=Math.min(low,v);high=Math.max(high,v);}}
      if(low===Infinity){c.fillStyle='#caab83';c.fillText(empty?name('信号尚未抵达','Before arrival'):name('超出近似范围','Outside approximation'),l,top+12);return;}
      if(high===low){const span=Math.abs(low)*.12||1;high+=span;low-=span;}
      const Y=v=>bottom-(v-low)/(high-low)*(bottom-top),n=model.samples.length;
      c.strokeStyle='#29404c';c.beginPath();c.moveTo(l,(top+bottom)/2);c.lineTo(r,(top+bottom)/2);c.stroke();
      fields.forEach((f,j)=>{c.strokeStyle=[teal,gold,blue][j];c.lineWidth=1;c.beginPath();
        // Preserve high-frequency extrema at each display column.
        const pixels=Math.max(2,Math.floor(r-l));let open=false;
        for(let k=0;k<pixels;k++){let min=Infinity,max=-Infinity;const first=Math.floor(k*(n-1)/pixels),last=Math.max(first,Math.floor((k+1)*(n-1)/pixels));
          for(let a=first;a<=last;a++){const v=val(model.samples[a],f);if(Number.isFinite(v)){min=Math.min(min,v);max=Math.max(max,v);}}
          if(min===Infinity){open=false;continue;}const x=l+k;c[open?'lineTo':'moveTo'](x,Y(min));c.lineTo(x,Y(max));open=true;
        }c.stroke();});
      c.fillStyle='#94a9b5';c.font='9px monospace';c.fillText(high.toExponential(1),l+2,top+8);
      if(full){
        c.fillText(low.toExponential(1),l+2,bottom-2);
        c.fillText('0 s',l,bottom+10);const end=model.duration.toPrecision(3)+' s';
        c.fillText(end,r-c.measureText(end).width,bottom+10);
      }
    });
    cache={model,key,layer,boxes};canvas.chartCache=cache;
  }
  if(canvas.width!==cache.layer.width||canvas.height!==cache.layer.height){canvas.width=cache.layer.width;canvas.height=cache.layer.height;}
  const c=canvas.getContext('2d');c.setTransform(1,0,0,1,0,0);c.drawImage(cache.layer,0,0);c.scale(d,d);
  c.strokeStyle='#ebd2ac';c.lineWidth=1;for(const [l,top,r,bottom] of cache.boxes){const x=l+(r-l)*t/model.duration;if(x>=l&&x<=r){c.beginPath();c.moveTo(x,top);c.lineTo(x,bottom);c.stroke();}}
}

// Simultaneous samples in a distant radial segment, with an explicit clock origin.
export function farStrip(canvas,model,offset,en){
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,1.5);
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
  const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.fillStyle='#0b1b28';c.fillRect(0,0,w,h);
  const m=model.bin,lambda=1/m.f0,ref=122*lambda,left=120*lambda,right=124*lambda,hmax=m.orbit(m.duration).A*m.D/left;
  c.font='11px system-ui';c.fillStyle='#c8dfdd';c.fillText(en?'Far zone · outward strain →':'远区截面 · 应变向外传播 →',8,14);
  c.beginPath();let open=false;for(let i=5;i<w-5;i+=2){const r=left+(right-left)*(i-5)/(w-10),v=m.farField(ref,offset,r);
    if(v.status!=='received'){open=false;continue;}const y=h*.51-v.plus/hmax*h*.22;c[open?'lineTo':'moveTo'](i,y);open=true;}
  c.strokeStyle='#88e2dc';c.lineWidth=1.5;c.stroke();c.font='10px monospace';c.fillStyle='#c0d2db';
  c.fillText('120–124 λ₀ · t = 122/f₀ + Δt',8,h-5);
}
