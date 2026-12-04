import test from 'node:test';
import assert from 'node:assert/strict';
import { createSphereView } from '../src/scene/sphereView.js';
import { createCoordinateGrid } from '../src/scene/coordinateGrid.js';

test('math-driven surface preserves outward normals and triangle winding', () => {
  const sphere = createSphereView(2);
  const positions = sphere.geometry.attributes.position;
  const normals = sphere.geometry.attributes.normal;
  const indices = sphere.geometry.index.array;
  const vector = (i) => [positions.getX(i), positions.getY(i), positions.getZ(i)];
  for (let i = 0; i < positions.count; i += 1) {
    const p = vector(i);
    const n = [normals.getX(i), normals.getY(i), normals.getZ(i)];
    assert.ok(Math.abs(Math.hypot(...p) - 2) < 1e-6);
    assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6);
    assert.ok(p.reduce((sum, value, j) => sum + value * n[j], 0) > 1.99);
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = vector(indices[i]);
    const b = vector(indices[i + 1]).map((value, j) => value - a[j]);
    const c = vector(indices[i + 2]).map((value, j) => value - a[j]);
    const cross = [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]];
    assert.ok(cross.reduce((sum, value, j) => sum + value * a[j], 0) > 0);
  }
  sphere.geometry.dispose();
  sphere.material.dispose();
});

test('coordinate grid remains on the sphere with only its documented display offset', () => {
  const grid = createCoordinateGrid(2);
  assert.equal(grid.children.length, 35);
  const materials = new Set();
  for (const line of grid.children) {
    const points = line.geometry.attributes.position;
    for (let i = 0; i < points.count; i += 1) {
      assert.ok(Math.abs(Math.hypot(points.getX(i), points.getY(i), points.getZ(i)) - 2.004) < 1e-6);
    }
    line.geometry.dispose();
    materials.add(line.material);
  }
  materials.forEach((material) => material.dispose());
});
