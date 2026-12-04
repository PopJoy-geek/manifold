import * as THREE from 'three';

// Orbit the complete mathematical scene without changing its coordinates.
// Match OrbitControls' screen-drag direction and preserve the zoom distance.
export function rotateHandOrbit(camera, controls, dx, dy, aspect) {
  if (![dx, dy, aspect].every(Number.isFinite) || aspect <= 0) return;
  const upToY = new THREE.Quaternion().setFromUnitVectors(camera.up.clone().normalize(), new THREE.Vector3(0, 1, 0));
  const offset = camera.position.clone().sub(controls.target).applyQuaternion(upToY);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  // Cap single-frame jumps caused by tracking noise or sudden hand movement.
  spherical.theta -= Math.max(-0.12, Math.min(0.12, dx)) * 2 * Math.PI * aspect;
  spherical.phi -= Math.max(-0.12, Math.min(0.12, dy)) * 2 * Math.PI;
  spherical.phi = Math.max(0.02, Math.min(Math.PI - 0.02, spherical.phi));
  offset.setFromSpherical(spherical).applyQuaternion(upToY.invert());
  camera.position.copy(controls.target).add(offset);
  camera.lookAt(controls.target);
  controls.update();
}
