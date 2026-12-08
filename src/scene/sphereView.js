import * as THREE from 'three';
import { spherePosition } from '../math/sphere.js';

export function createSphereView(radius) {
  const widthSegments = 96;
  const heightSegments = 64;
  const geometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  // Keep Three.js topology/UVs, but source every surface vertex from the same
  // pure parameterization as the coordinate grid. The pi offset matches the
  // original SphereGeometry seam after rotating its polar axis to +z.
  for (let row = 0; row <= heightSegments; row += 1) {
    for (let column = 0; column <= widthSegments; column += 1) {
      const index = row * (widthSegments + 1) + column;
      const position = spherePosition(radius, row * Math.PI / heightSegments, column * 2 * Math.PI / widthSegments + Math.PI);
      positions.setXYZ(index, ...position);
      normals.setXYZ(index, ...position.map((value) => value / radius));
    }
  }
  positions.needsUpdate = true;
  normals.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    color: 0x19566f,
    roughness: 0.78,
    metalness: 0.12,
  });
  const sphere = new THREE.Mesh(geometry, material);
  sphere.name = 'Unit sphere';
  return sphere;
}
