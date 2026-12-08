// Both the 3D camera distance and the 2D chart span shrink as hands move apart.
export function createViewZoom(getDistance, setDistance, { smoothing = 0.35, deadZone = 0.035 } = {}) {
  let baseline = null;
  function reset() { baseline = null; }
  function handle(action) {
    if (action?.kind !== 'zoom' || action.phase === 'end') {
      reset();
      return null;
    }
    const current = getDistance();
    if (action.phase === 'begin') {
      baseline = current;
      return current;
    }
    if (baseline === null || !Number.isFinite(action.ratio) || action.ratio <= 0) return current;
    const delta = action.ratio - 1;
    const ratio = Math.abs(delta) <= deadZone ? 1 : action.ratio - Math.sign(delta) * deadZone;
    const target = baseline / ratio;
    if (current === target) return current;
    return setDistance(current + smoothing * (target - current));
  }
  return { handle, reset, get active() { return baseline !== null; } };
}

export function createCameraGestureController(camera, controls, options) {
  const offset = camera.position.clone();
  return createViewZoom(() => camera.position.distanceTo(controls.target), distance => {
    const min = Number.isFinite(controls.minDistance) ? controls.minDistance : 0.1;
    const max = Number.isFinite(controls.maxDistance) ? controls.maxDistance : Infinity;
    const clamped = Math.min(max, Math.max(min, distance));
    offset.copy(camera.position).sub(controls.target);
    if (offset.lengthSq() === 0) offset.set(0, 0, 1);
    camera.position.copy(controls.target).add(offset.setLength(clamped));
    camera.lookAt(controls.target);
    controls.update();
    return clamped;
  }, options);
}
