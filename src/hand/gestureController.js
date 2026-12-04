import { MIN_RADIUS, MAX_RADIUS } from '../app/store.js';

// Converts recognition into commands only. Scene picking translates screen
// commands into mathematical point/vector edits; no Three.js here.
export function createGestureController(store) {
  let dragId = null;
  let scale = null;
  let awaitRelease = false;
  let orbitId = null;
  function reset() { dragId = null; scale = null; awaitRelease = false; orbitId = null; }
  function update(pointers, aspect = 1, detectedHands = pointers.length) {
    const pinches = pointers.filter((p) => p.pinching);
    let action = { phase: 'end' };
    let gesture = pointers.length ? 'Pointing' : 'None';
    if (pinches.length === 2) {
      dragId = null;
      const distance = Math.hypot((pinches[0].x - pinches[1].x) * aspect, pinches[0].y - pinches[1].y);
      const ids = pinches.map((p) => p.id).sort().join(':');
      const state = store.getState();
      const currentRadius = state.geometry.radius ?? state.geometry.parameters?.radius;
      if (scale && scale.ids !== ids) { scale = null; awaitRelease = true; }
      if (!Number.isFinite(currentRadius) || currentRadius <= 0) {
        scale = null;
        gesture = 'Two-hand radius unavailable';
      } else if (!scale && !awaitRelease && distance > 0.15) {
        scale = { distance, radius: currentRadius, ids };
      }
      if (scale && scale.ids === ids) {
        const raw = scale.radius * distance / scale.distance;
        const radius = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, raw));
        store.dispatch({ type: 'geometry/radius', radius, source: 'hand' });
        gesture = raw !== radius ? 'Scaling · radius limit' : 'Two-hand scaling';
      } else if (Number.isFinite(currentRadius) && currentRadius > 0) {
        gesture = 'Release both pinches';
      }
    } else {
      if (scale) { scale = null; awaitRelease = true; }
      if (!pinches.length) awaitRelease = false;
      const pointer = pinches[0];
      if (pointer && !awaitRelease) {
        action = { phase: dragId === pointer.id ? 'move' : 'begin', x: pointer.x, y: pointer.y };
        dragId = pointer.id;
        gesture = 'Pinch and drag';
      } else {
        dragId = null;
        if (awaitRelease) gesture = 'Release both pinches';
      }
    }
    const palm = pointers[0];
    if (!pinches.length && !awaitRelease && detectedHands === 1 && pointers.length === 1 && palm.openPalm && store.getState().interaction.mode === 'orbit') {
      action = { kind: 'orbit', phase: orbitId === palm.id ? 'move' : 'begin', x: palm.palm.x, y: palm.palm.y };
      orbitId = palm.id;
      gesture = 'Open palm · rotating';
    } else orbitId = null;
    store.dispatch({ type: 'hand/frame', pointers, action, gesture, detectedHands, source: 'hand' });
  }
  return { update, reset };
}
