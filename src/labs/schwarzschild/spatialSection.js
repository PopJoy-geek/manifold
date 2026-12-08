// One branch of Flamm's embedding of a constant-t plane through the centre.
// Its induced radial coefficient is 1 + (dz/dr)² = r/(r - 2m).
import { svgNode } from '../spacetime/views/diagramView.js';

export function spatialSection(state) {
  const rs = 2 * state.runtime.parameters.m, lines = Object.values(state.worldlinesById);
  let outer = 1.5 * rs;
  for (const line of lines) for (const segment of line.segments) for (const sample of segment.samples) {
    outer = Math.max(outer, sample.event.q[1] * 1.17);
  }
  const height = r => 2 * Math.sqrt(rs) * Math.sqrt(r - rs);
  const top = height(outer);
  const point = (r, a) => [r * Math.cos(a), height(r) - top / 2, r * Math.sin(a)];
  // Radial experiments share a fixed azimuth. For off-equator events use the
  // meridian through them, with its equator crossing as angular origin.
  const meridian = ['clocks','light'].includes(state.spec.experiment) && state.spec.theta !== Math.PI / 2;
  const project = q => point(q[1], meridian ? q[2] - Math.PI / 2 : q[3]);
  const rings = [], shapes = [], triangles = [];
  const sectors = 80, levels = 20;
  for (let i = 0; i <= levels; i++) {
    const r = rs + (outer - rs) * (i / levels) ** 2;
    const ring = Array.from({ length: sectors + 1 }, (_, k) => point(r, 2 * Math.PI * k / sectors));
    rings.push(ring);
    shapes.push({ coords: ring, kind: 'line', color: i === 0 ? '#edb470' : '#436e81' });
    if (i) {
      const prev = rings[i - 1];
      for (let k = 0; k < sectors; k++) triangles.push(prev[k], ring[k], ring[k+1], prev[k], ring[k+1], prev[k+1]);
    }
  }
  for (let k = 0; k < sectors; k += 4) shapes.push({ coords: rings.map(r => r[k]), kind: 'line', color: '#385b70' });
  shapes.push({ coords: triangles, kind: 'surface', color: '#192f40' });
  const tracks = [];
  for (const line of lines) {
    if (line.role === 'observer') continue;
    for (const seg of line.segments) tracks.push({ dashed: line.role === 'light',
      color: line.role === 'light' ? '#fff297' : '#ffbd78', coords: seg.samples.map(v => project(v.event.q)) });
  }
  const labels=[{coords:point(rs,Math.PI),text:'r = 2m'}];
  if (['photon','bending'].includes(state.spec.experiment)) {
    shapes.push({kind:'line',color:'#b59fd8',coords:Array.from({length:81},(_,i)=>point(1.5*rs,2*Math.PI*i/80))});
    labels.push({coords:point(1.5*rs,Math.PI),text:'r = 3m'});
  }
  return { project, extent: outer, shapes, tracks, labels };
}

// Always-visible annotations project the accepted samples onto the same camera
// as the surface. Clock hands make elapsed proper time visible at fixed radius.
export function drawSectionOverlay(svg, section, scene, state, screen) {
  const overlay = svgNode('g', { 'aria-hidden': true });
  svg.prepend(overlay);
  for (const track of section.tracks) {
    const points = track.coords.map(q => screen(q).join(',')).join(' ');
    overlay.append(svgNode('polyline', { points, fill: 'none', stroke: '#07111b', 'stroke-width': 6 }));
    overlay.append(svgNode('polyline', { points, fill: 'none', stroke: track.color, 'stroke-width': 3,
      'stroke-dasharray': track.dashed ? '6 4' : 'none', 'data-track': track.dashed ? 'light' : 'particle' }));
  }
  for (const { id, events } of scene.intersections) for (const { sample } of events) {
    const line = state.worldlinesById[id], [x,y] = screen(section.project(sample.event.q));
    const color = line.color ?? ({ observer: '#76c8ff', particle: '#ffbd78', light: '#fff297' })[line.role];
    const marker = svgNode('g', { transform: 'translate(' + x + ' ' + y + ')', 'data-marker': id });
    overlay.append(marker);
    if (line.role === 'observer') {
      const angle = 2 * Math.PI * (sample.properTime % 1);
      marker.append(svgNode('circle', { r: 10, fill: '#0b1820', stroke: color, 'stroke-width': 2 }),
        svgNode('line', { x1: 0, y1: 0, x2: 7*Math.sin(angle), y2: -7*Math.cos(angle), stroke: color, 'stroke-width': 2 }));
    } else if (line.role === 'light') {
      marker.append(svgNode('path', { d: 'M0 -8 L5 0 L0 8 L-5 0 Z', fill: color, stroke: '#17212a' }));
    } else {
      marker.append(svgNode('circle', { r: 6, fill: color, stroke: '#17212a', 'stroke-width': 2 }));
    }
  }
}
