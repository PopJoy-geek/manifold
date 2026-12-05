export function format(value, digits = 6) {
  if (value === 0) return '0';
  if (Math.abs(value) < 1e-5 || Math.abs(value) >= 1e6) return value.toExponential(2);
  return String(Number(value.toFixed(digits)));
}

function tickSpacing(span) {
  const rough = span / 5;
  const unit = 10 ** Math.floor(Math.log10(rough));
  return ([1, 2, 5, 10].find(size => size * unit >= rough) ?? 10) * unit;
}

// Project accepted four-dimensional samples. Both screen axes share a length scale.
export function renderDiagram(element, state, en) {
  const frame = state.frames[state.chartId];
  const all = [...frame.moving, ...frame.stationary];
  const xs = all.map(q => q[1]), ts = all.map(q => q[0]);
  const left = 62, top = 25, w = 520, h = 285;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), t0 = Math.min(...ts), t1 = Math.max(...ts);
  const scale = Math.min(w / Math.max(x1 - x0, 0.001), h / Math.max(t1 - t0, 0.001)) * .80;
  const xMid = x0 + (x1 - x0) / 2, tMid = t0 + (t1 - t0) / 2;
  const X = x => left + w / 2 + (x - xMid) * scale;
  const Y = t => top + h / 2 - (t - tMid) * scale;
  const path = list => list.map((q, i) => (i ? 'L' : 'M') + X(q[1]).toFixed(2) + ' ' + Y(q[0]).toFixed(2)).join(' ');
  const grid = [];
  const step = tickSpacing(h / scale);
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
  const event = frame.event, label = state.selected === 'arrival' ? 'B' : 'A';
  const px = X(event[1]), py = Y(event[0]);
  element.innerHTML = `<svg viewBox="0 0 620 365" role="img" aria-label="${en ? 'Worldlines in the x and ct plane' : 'x 与 ct 平面上的世界线'}">
    <g class="st-grid">${grid.join('')}</g>
    <path class="st-axis" d="M${left} ${top}v${h}h${w}"/>
    <g class="st-axis-label"><text x="18" y="17">ct${prime} (ls)</text><text x="580" y="354" text-anchor="end">x${prime} (ls)</text></g>
    <path class="st-rest-line" d="${path(frame.stationary)}"/><path class="st-clock-line" d="${path(frame.moving)}"/>
    <circle class="st-start" cx="${X(frame.moving[0][1])}" cy="${Y(frame.moving[0][0])}" r="4"/>
    <circle class="st-halo" cx="${px}" cy="${py}" r="10"/><circle class="st-event" cx="${px}" cy="${py}" r="4.5"/>
    <text class="st-event-label" x="${px + 12}" y="${py - 10}">${label}</text>
  </svg>`;
}
