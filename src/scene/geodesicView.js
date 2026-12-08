import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export function createGeodesicView() {
  // Screen-space width distinguishes the path from the coordinate grid.
  // Line2 updates resolution from the renderer viewport before each draw.
  const line = new Line2(new LineGeometry(), new LineMaterial({ color: 0xa3f2b9, linewidth: 2.5 }));
  line.name = 'RK4 geodesic';
  line.visible = false;
  let previous;
  function update(model, visible) {
    const trajectory = model?.trajectory;
    if (trajectory !== previous) {
      previous = trajectory;
      // A 0.4% radial lift avoids z-fighting; mathematical samples are intact.
      const points = trajectory?.samples.flatMap((sample) =>
        model?.manifoldId === 'saddle' || model?.manifoldId === 'torus'
        ? sample.position
        : sample.position.map((value) => value * 1.004)) ?? [];
      const geometry = new LineGeometry();
      // One sample is a point, not a line. Avoid a negative-length buffer.
      if (points.length >= 6) geometry.setPositions(points);
      else geometry.instanceCount = 0;
      line.geometry.dispose();
      line.geometry = geometry;
    }
    line.visible = Boolean(visible && trajectory && trajectory.samples.length > 1 && model.speed > 1e-9);
  }
  return { line, update };
}
