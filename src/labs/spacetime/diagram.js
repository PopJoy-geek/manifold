export function format(value, digits = 6) {
  if (value === 0) return '0';
  if (Math.abs(value) < 1e-5 || Math.abs(value) >= 1e6) return value.toExponential(2);
  return String(Number(value.toFixed(digits)));
}

function tickSpacing(span, ticks) {
  const rough = span / ticks;
  const unit = 10 ** Math.floor(Math.log10(rough));
  return ([1, 2, 5, 10].find(size => size * unit >= rough) ?? 10) * unit;
}

// Project accepted four-dimensional samples. Both screen axes share a length scale.
export function renderDiagram(element, state, en, selectFraction) {
  const frame = state.frames[state.chartId];
  const all = [...frame.moving, ...frame.stationary];
  const xs = all.map(q => q[1]), ts = all.map(q => q[0]);
  const width = Math.max(140, element.clientWidth), height = Math.max(90, element.clientHeight);
  const left = width < 350 ? 38 : 50, top = 20, w = width - left - 24, h = height - top - 32;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), t0 = Math.min(...ts), t1 = Math.max(...ts);
  const scale = Math.min(w / Math.max(x1 - x0, 0.001), h / Math.max(t1 - t0, 0.001)) * .80;
  const xMid = x0 + (x1 - x0) / 2, tMid = t0 + (t1 - t0) / 2;
  const X = x => left + w / 2 + (x - xMid) * scale;
  const Y = t => top + h / 2 - (t - tMid) * scale;
  const path = list => list.map((q, i) => (i ? 'L' : 'M') + X(q[1]).toFixed(2) + ' ' + Y(q[0]).toFixed(2)).join(' ');
  const grid = [];
  const step = tickSpacing(h / scale, Math.max(2, Math.min(8, Math.floor(h / 46))));
  for (const horizontal of [true, false]) {
    const center = horizontal ? tMid : xMid, span = (horizontal ? h : w) / scale;
    const first = Math.ceil((center - span / 2) / step);
    for (let i = 0; i < 24; i++) {
      const value = (first + i) * step;
      if (value > center + span / 2) break;
      const p = horizontal ? Y(value) : X(value);
      grid.push(horizontal ? '<path d="M' + left + ' ' + p + 'h' + w + '"/><text x="' + (left - 10) + '" y="' + (p + 4) + '" text-anchor="end">' + format(value, 3) + '</text>'
        : '<path d="M' + p + ' ' + top + 'v' + h + '"/><text x="' + p + '" y="' + (top + h + 20) + '" text-anchor="middle">' + format(value, 3) + '</text>');
    }
  }
  const prime = state.chartId === 'boosted' ? '′' : '';
  element.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${en ? 'Worldlines in the x and ct plane' : 'x 与 ct 平面上的世界线'}">
    <g class="st-grid">${grid.join('')}</g>
    <path class="st-axis" d="M${left} ${top}v${h}h${w}"/>
    <g class="st-axis-label"><text x="4" y="14">ct${prime} (ls)</text><text x="${width - 4}" y="${height - 3}" text-anchor="end">x${prime} (ls)</text></g>
    <path class="st-rest-line st-ghost" d="${path(frame.stationary)}"/><path class="st-clock-line st-ghost" d="${path(frame.moving)}"/>
    <path class="st-rest-line" data-trace="stationary"/><path class="st-clock-line" data-trace="moving"/>
    <circle class="st-start" cx="${X(frame.moving[0][1])}" cy="${Y(frame.moving[0][0])}" r="3"/>
    <rect class="st-bead-rest" data-bead="stationary" x="-7" y="-7" width="14" height="14"/>
    <circle class="st-bead-moving" data-bead="moving" r="5"/>
    <text class="st-event-label"></text>
  </svg>`;
  if(selectFraction){
    const svg=element.querySelector('svg'),a=frame.moving[0],b=frame.moving.at(-1);
    svg.onclick=e=>{
      const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()),dx=X(b[1])-X(a[1]),dy=Y(b[0])-Y(a[0]);
      const t=Math.max(0,Math.min(1,((pos.x-X(a[1]))*dx+(pos.y-Y(a[0]))*dy)/(dx*dx+dy*dy)));
      if(Math.hypot(pos.x-X(a[1])-t*dx,pos.y-Y(a[0])-t*dy)<16)selectFraction(t);
    };
  }
  const tracks = ['stationary', 'moving'].map(role => ({
    role, trace: element.querySelector('[data-trace="'+role+'"]'), bead: element.querySelector('[data-bead="'+role+'"]'),
  }));
  const label = element.querySelector('.st-event-label');
  return snapshot => {
    for (const { role, trace, bead } of tracks) {
      const clock = snapshot[role], q = clock[state.chartId];
      trace.setAttribute('d', path([...frame[role].slice(0, clock.end), q]));
      bead.setAttribute('transform', 'translate(' + X(q[1]) + ' ' + Y(q[0]) + ')');
      if (role === 'moving') {
        label.setAttribute('x', X(q[1]) + 9);
        label.setAttribute('y', Y(q[0]) - 9);
        label.textContent = snapshot.fraction === 1 ? 'B' : snapshot.fraction === 0 ? 'A' : '';
      }
    }
  };
}
