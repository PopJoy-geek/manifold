import * as THREE from 'three';

// Display scale only; the solver always uses the true velocity.
export const VECTOR_DISPLAY_SCALE = 0.6;

export function createTangentView(radius) {
  const group = new THREE.Group();
  const point = new THREE.Mesh(new THREE.SphereGeometry(0.035 * radius, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffce80 }));
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.04 * radius, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffa75b }));
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 0.5, 0xffa75b, 0.09, 0.045);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.3, radius * 1.3), new THREE.MeshBasicMaterial({ color: 0x81d8eb, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false }));
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(plane.geometry), new THREE.LineBasicMaterial({ color: 0x87d5e5, transparent: true, opacity: 0.55 }));
  plane.add(outline);
  group.add(plane, arrow, point, handle);
  group.visible = false;
  function update(model, display) {
    group.visible = Boolean(model);
    if (!model) return;
    const currentRadius = model.point.radius;
    const ratio = currentRadius / radius;
    point.scale.setScalar(ratio);
    handle.scale.setScalar(ratio);
    plane.scale.setScalar(ratio);
    const p = new THREE.Vector3(...model.point.position);
    const normal = p.clone().normalize();
    const eTheta = new THREE.Vector3(...model.point.basis[0]).normalize();
    const ePhi = new THREE.Vector3(...model.point.basis[1]).normalize();
    plane.position.copy(p);
    plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(eTheta, ePhi, normal));
    plane.visible = display.tangentPlane;
    point.position.copy(p);
    const velocity = new THREE.Vector3(...model.velocity);
    const length = velocity.length() * VECTOR_DISPLAY_SCALE;
    arrow.position.copy(p);
    arrow.visible = display.tangentVector && length > 1e-9;
    if (length > 1e-9) {
      arrow.setDirection(velocity.normalize());
      arrow.setLength(length, Math.min(0.09 * currentRadius, length * 0.3), Math.min(0.045 * currentRadius, length * 0.15));
    }
    handle.position.copy(p).addScaledVector(new THREE.Vector3(...model.velocity), VECTOR_DISPLAY_SCALE);
    // At zero velocity the handle coincides with P; Edit v disambiguates.
    handle.visible = display.tangentVector;
  }
  return { group, point, handle, plane, arrow, update };
}
