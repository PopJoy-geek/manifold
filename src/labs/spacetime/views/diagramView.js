const ns = 'http://www.w3.org/2000/svg';
export function svgNode(tag, attributes) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}
export function labelLayer(svg, labels, screen) {
  for (const { coords, text } of labels) {
    const [x, y] = screen(coords);
    const label = svgNode('text', { x: x + 5, y: y - 5, fill: '#deebf2', 'font-size': 12, 'paint-order': 'stroke', stroke: '#101c28', 'stroke-width': 2 });
    label.textContent = text; svg.append(label);
  }
}
export function diagramView(host) {
  const svg = svgNode('svg', { 'aria-label': '1+1 spacetime diagram', role: 'img' }); host.replaceChildren(svg);
  return {
    draw(scene, camera) {
      const w = host.clientWidth, h = host.clientHeight;
      const scale = Math.min(w, h) * .39 * camera.zoom / scene.extent;
      const screen = ([x, t]) => [w / 2 + camera.panX + x * scale, h / 2 + camera.panY - t * scale];
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.replaceChildren();
      for (const { coords, color, style, kind, direction } of scene.shapes) {
        const xy = coords.map(screen);
        if (kind === 'point' || kind === 'selected') svg.append(svgNode('circle', { cx: xy[0][0], cy: xy[0][1], r: kind === 'selected' ? 6 : 3, fill: kind === 'selected' ? 'none' : color, stroke: color, 'stroke-width': 2 }));
        else svg.append(svgNode('polyline', {
          points: xy.map(p => p.join(',')).join(' '), stroke: color, 'stroke-width': kind === 'area' ? 0 : 1.5,
          'stroke-dasharray': style === 'dash' ? '5 4' : 'none', fill: kind === 'area' ? color : 'none', 'fill-opacity': .12
        }));
        if(direction){
          const i=Math.max(1,Math.floor(xy.length*.6)),[x,y]=xy[i],dx=x-xy[i-1][0],dy=y-xy[i-1][1];
          if(Math.hypot(dx,dy)>0)svg.append(svgNode('path',{d:'M-8 -3.5 L0 0 L-8 3.5',transform:'translate('+x+' '+y+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')',stroke:color,fill:'none','stroke-width':2}));
        }
      }
      labelLayer(svg, scene.labels, screen);
      return screen;
    }, dispose() { svg.remove(); }
  };
}
