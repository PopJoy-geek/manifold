import * as THREE from 'three';
import { spherePosition } from '../math/sphere.js';

export function createCoordinateGrid(radius) {
  const group = new THREE.Group();
  group.name = 'Spherical coordinate grid';
  const gridMaterial = new THREE.LineBasicMaterial({ color: 0x81d1e3, transparent: true, opacity: 0.48 });
  const equatorMaterial = new THREE.LineBasicMaterial({ color: 0xb8eff4, transparent: true, opacity: 0.9 });
  // A tiny rendering offset prevents z-fighting with the triangulated surface.
  // This is display geometry only, not a different mathematical radius.
  const r = radius * 1.002;
  const segments = 192;

  // The independent math engine owns the parameterization; Three.js only
  // adapts the computed coordinates into rendering primitives.
  function point(theta, phi) {
    return new THREE.Vector3(...spherePosition(r, theta, phi));
  }

  for (let latitude = 1; latitude < 12; latitude += 1) {
    const theta = latitude * Math.PI / 12;
    const points = Array.from({ length: segments }, (_, i) => point(theta, i * Math.PI * 2 / segments));
    group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), latitude === 6 ? equatorMaterial : gridMaterial));
  }
  for (let longitude = 0; longitude < 24; longitude += 1) {
    const phi = longitude * Math.PI / 12;
    const points = Array.from({ length: segments / 2 + 1 }, (_, i) => point(i * Math.PI / (segments / 2), phi));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), gridMaterial));
  }
  return group;
}
