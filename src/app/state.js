export function createInitialState() {
  return Object.freeze({
    manifoldId: 'sphere',
    geometry: Object.freeze({ type: 'sphere', radius: 1, parameters: Object.freeze({ radius: 1 }) }),
    coordinates: Object.freeze({ chart: 'spherical', view: 'sphere' }),
    point: null,
    vector: Object.freeze({ thetaDot: 0.35, phiDot: 0.65 }),
    parallel: Object.freeze({ angle: Math.PI / 2, path: 'geodesic' }),
    drawnPath: Object.freeze({ points: Object.freeze([]), pathCoordinates: Object.freeze([]), status: 'idle', closed: false, revision: 0 }),
    geodesic: Object.freeze({ duration: 6, stepSize: 0.01 }),
    surfaceField:'off',
    display: Object.freeze({ surface: true, grid: true, axes: true, tangentPlane: true, tangentVector: true, geodesic: true, parallel: true, drawnPath: true }),
    camera: Object.freeze({ status: 'Initializing', preset: 'Perspective' }),
    hand: Object.freeze({ status: 'off', message: 'Camera is off.', pointers: [], action: null }),
    interaction: Object.freeze({ handTracking: 'off', gesture: 'None', selectedObject: 'None', mode: 'orbit', message: 'Click the sphere to select P, or use Apply point.' }),
  });
}
