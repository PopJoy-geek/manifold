import * as THREE from 'three';
import { VECTOR_DISPLAY_SCALE } from './tangentView.js';

// The field is a rendering of accepted parallel-transport samples. It never
// feeds displayed arrow lengths back into the Christoffel solver.
export function createParallelView() {
  const group = new THREE.Group();
  group.name = 'Parallel transport field';
  const geometry = new THREE.BufferGeometry();
  const material = new THREE.LineBasicMaterial({
    color: 0xd3a6ff,
    transparent: true,
    opacity: 0.78,
  });
  const field = new THREE.LineSegments(geometry, material);
  const pathGeometry = new THREE.BufferGeometry();
  const pathLine = new THREE.Line(
    pathGeometry,
    new THREE.LineBasicMaterial({ color: 0xb88be7, transparent: true, opacity: 0.42 }),
  );
  const endpoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.027, 18, 10),
    new THREE.MeshBasicMaterial({ color: 0xf0c8ff }),
  );
  group.add(pathLine, field, endpoint);
  group.visible = false;
  let previousTransport;
  let capacity = 0;
  let pathCapacity = 0;

  function setCapacity(count) {
    if (count <= capacity) return;
    capacity = Math.max(64, Math.ceil(count * 1.5));
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(capacity * 3), 3));
  }
  function setPathCapacity(count) {
    if (count <= pathCapacity) return;
    pathCapacity = Math.max(64, Math.ceil(count * 1.5));
    pathGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pathCapacity * 3), 3));
  }

  function update(model, display) {
    const transport = model?.parallelTransport;
    group.visible = Boolean(display.parallel && transport?.samples.length);
    if (!group.visible) return;
    if (transport !== previousTransport) {
      previousTransport = transport;
      const stride = Math.max(1, Math.ceil(transport.samples.length / 36));
      const selected = transport.samples.filter((_, index) =>
        index === 0 || index === transport.samples.length - 1 || index % stride === 0);
      setCapacity(selected.length * 2);
      setPathCapacity(selected.length);
      const positions = geometry.attributes.position;
      const pathPositions = pathGeometry.attributes.position;
      const lift = model?.manifoldId === 'saddle' || model?.manifoldId === 'torus' ? 0 : 0.004;
      selected.forEach((sample, index) => {
        const start = sample.position.map((value) => value * (1 + lift));
        const end = sample.position.map((value, dimension) =>
          (value + VECTOR_DISPLAY_SCALE * sample.vector[dimension]) * (1 + lift));
        positions.setXYZ(index * 2, ...start);
        positions.setXYZ(index * 2 + 1, ...end);
        pathPositions.setXYZ(index, ...start);
      });
      positions.needsUpdate = true;
      pathPositions.needsUpdate = true;
      geometry.setDrawRange(0, selected.length * 2);
      geometry.computeBoundingSphere();
      pathGeometry.setDrawRange(0, selected.length);
      pathGeometry.computeBoundingSphere();
      const last = transport.samples.at(-1);
      endpoint.position.fromArray(last.position.map((value) => value * (1 + lift)));
    }
  }

  return { group, field, endpoint, update };
}
