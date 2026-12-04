import * as THREE from 'three';

/**
 * Shared camera dolly for two-hand gestures. The hand-distance ratio is
 * measured from a fresh baseline and is never allowed to mutate geometry.
 */
export function createCameraGestureController(camera, controls, {
  smoothing = 0.35,
  deadZone = 0.035,
} = {}) {
  let active = null;
  function currentDistance() {
    return camera.position.distanceTo(controls.target);
  }
  function setDistance(distance) {
    const min = Number.isFinite(controls.minDistance) ? controls.minDistance : 0.1;
    const max = Number.isFinite(controls.maxDistance) ? controls.maxDistance : Infinity;
    const clamped = Math.min(max, Math.max(min, distance));
    const offset = camera.position.clone().sub(controls.target);
    if (offset.lengthSq() === 0) offset.set(0, 0, 1);
    camera.position.copy(controls.target).add(offset.setLength(clamped));
    camera.lookAt(controls.target);
    controls.update();
    return clamped;
  }
  function handle(action) {
    if (!action || action.kind !== 'zoom' || action.phase === 'end') {
      active = null;
      return null;
    }
    if (action.phase === 'begin') {
      active = { baselineDistance: currentDistance() };
      return active.baselineDistance;
    }
    if (!active || !Number.isFinite(action.ratio) || action.ratio <= 0) return currentDistance();
    const magnitude = Math.abs(action.ratio - 1);
    if (magnitude <= deadZone) return currentDistance();
    const adjustedRatio = action.ratio > 1
      ? action.ratio - deadZone
      : action.ratio + deadZone;
    const target = active.baselineDistance / adjustedRatio;
    const desired = currentDistance() + (target - currentDistance()) * smoothing;
    return setDistance(desired);
  }
  return { handle, reset: () => { active = null; }, get active() { return Boolean(active); } };
}
