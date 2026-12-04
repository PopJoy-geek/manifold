import * as THREE from 'three';

export function createCoordinateAxes(radius) {
  const group = new THREE.Group();
  group.name = 'Cartesian axes';
  const length = radius * 1.6;
  const axes = [
    { name: 'x', direction: new THREE.Vector3(1, 0, 0), color: '#e696a0' },
    { name: 'y', direction: new THREE.Vector3(0, 1, 0), color: '#91cdb1' },
    { name: 'z', direction: new THREE.Vector3(0, 0, 1), color: '#8fbcff' },
  ];
  for (const { name, direction, color } of axes) {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([direction.clone().multiplyScalar(-length), direction.clone().multiplyScalar(length)]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.65 }),
    );
    group.add(line);
    const arrow = new THREE.ArrowHelper(direction, direction.clone().multiplyScalar(length - 0.1), 0.1, color, 0.08, 0.045);
    group.add(arrow);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    context.font = 'italic 42px Georgia';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = color;
    context.fillText(name, 32, 30);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
    label.position.copy(direction).multiplyScalar(length + 0.15);
    label.scale.setScalar(0.18);
    group.add(label);
  }
  return group;
}
