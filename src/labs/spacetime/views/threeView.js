import * as THREE from 'three';
import { labelLayer, svgNode } from './diagramView.js';

export function threeView(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const svg = svgNode('svg', { 'aria-hidden': 'true' });
  host.replaceChildren(renderer.domElement, svg);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera();
  let lastScene;
  const objects = new Map();
  function remove(shape, mesh) {
    scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); objects.delete(shape);
  }
  function populate(data) {
    const next = new Set(data.shapes);
    for (const [shape, mesh] of objects) if (!next.has(shape)) remove(shape, mesh);
    for (const shape of data.shapes) {
      if (objects.has(shape)) continue;
      const { coords, color, style, kind } = shape;
      const geom = new THREE.BufferGeometry().setFromPoints(coords.map(p => new THREE.Vector3(...p)));
      let item;
      if (kind === 'surface') {
        item = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      } else if (kind === 'point' || kind === 'selected') {
        item = new THREE.Points(geom, new THREE.PointsMaterial({ color, size: kind === 'selected' ? 9 : 5, sizeAttenuation: false }));
      } else {
        const mat = style === 'dash' ? new THREE.LineDashedMaterial({ color, dashSize: data.extent * .04, gapSize: data.extent * .025 }) : new THREE.LineBasicMaterial({ color });
        item = new THREE.Line(geom, mat); if (style === 'dash') item.computeLineDistances();
      }
      scene.add(item); objects.set(shape, item);
    }
  }
  return {
    draw(data, c) {
      if (lastScene !== data) { populate(data); lastScene = data; }
      const w = host.clientWidth, h = host.clientHeight;
      renderer.setSize(w, h, false);
      const aspect = Math.max(w, 1) / Math.max(h, 1);
      const half = data.extent * (data.fitSection ? 1.1 / Math.min(1, aspect) : 1.55) / c.zoom;
      camera.left = -half * aspect - 2 * half * c.panX / h; camera.right = camera.left + 2 * half * aspect;
      camera.top = half + 2 * half * c.panY / h; camera.bottom = camera.top - 2 * half;
      camera.near = .01; camera.far = data.extent * 60;
      camera.position.set(Math.cos(c.pitch) * Math.sin(c.yaw), Math.sin(c.pitch), Math.cos(c.pitch) * Math.cos(c.yaw)).multiplyScalar(data.extent * 10);
      camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); renderer.render(scene, camera);
      const project = p => { const v = new THREE.Vector3(...p).project(camera); return [(v.x + 1) * w / 2, (1 - v.y) * h / 2]; };
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.replaceChildren(); labelLayer(svg, data.labels, project);
      return project;
    }, dispose() { for (const [shape, mesh] of objects) remove(shape, mesh); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); svg.remove(); }
  };
}
