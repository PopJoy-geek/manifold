import * as THREE from 'three';

export function createDrawnPathView() {
  const group = new THREE.Group();
  group.name = 'User-drawn sphere path';
  const line = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xffd37a, transparent: true, opacity: 0.9 }),
  );
  group.add(line);
  group.visible = false;
  let capacity = 0;
  let previousRevision = -1;

  function ensureCapacity(count) {
    if (count <= capacity) return;
    capacity = Math.max(64, Math.ceil(count * 1.5));
    line.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(capacity * 3), 3));
  }
  function update(state) {
    const points = state.drawnPath.points;
    group.visible = Boolean(state.display.drawnPath && points.length > 0);
    if (!group.visible || state.drawnPath.revision === previousRevision) return;
    previousRevision = state.drawnPath.revision;
    ensureCapacity(points.length);
    const positions = line.geometry.attributes.position;
    const lift = state.manifoldId === 'saddle' || state.manifoldId === 'torus' ? 0 : 0.004;
    points.forEach((point, index) =>
      positions.setXYZ(index, ...point.map((value) => value * (1 + lift))));
    positions.needsUpdate = true;
    line.geometry.setDrawRange(0, points.length);
    line.geometry.computeBoundingSphere();
  }
  return { group, line, update };
}
