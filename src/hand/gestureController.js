// Converts recognition into commands only. Scene picking translates screen
// commands into mathematical point/vector edits; no Three.js here.
export function createGestureController(store) {
  let dragId = null;
  let baselineDistance = null;
  let pairIds = null;
  let awaitPinchRelease = false;
  let orbitId = null;
  function reset() {
    dragId = null;
    baselineDistance = null;
    pairIds = null;
    awaitPinchRelease = false;
    orbitId = null;
  }
  function update(pointers, aspect = 1, detectedHands = pointers.length) {
    const pinches = pointers.filter((p) => p.pinching);
    const twoHands = pointers.length === 2 ? pointers : [];
    let action = { phase: 'end' };
    let gesture = pointers.length ? 'Pointing' : 'None';
    if (twoHands.length === 2) {
      dragId = null;
      const distance = Math.hypot((twoHands[0].x - twoHands[1].x) * aspect, twoHands[0].y - twoHands[1].y);
      const ids = twoHands.map((p) => p.id).sort().join(':');
      awaitPinchRelease = true;
      if (pairIds !== null && ids !== pairIds) {
        // End the old pair. If these identities persist, the next frame rebases.
        baselineDistance = null;
        gesture = 'Establish two-hand zoom';
      } else if (baselineDistance !== null) {
        action = { kind: 'zoom', phase: 'move', ratio: distance / baselineDistance };
        gesture = 'Camera zoom';
      } else if (distance > 0.15) {
        baselineDistance = distance;
        action = { kind: 'zoom', phase: 'begin', ratio: 1 };
        gesture = 'Camera zoom';
      } else {
        gesture = 'Establish two-hand zoom';
      }
      pairIds = ids;
    } else if (detectedHands >= 2) {
      dragId = null;
      pairIds = null;
      baselineDistance = null;
      awaitPinchRelease = true;
      gesture = 'Two hands detected · establish zoom';
    } else {
      pairIds = null;
      baselineDistance = null;
      if (!pinches.length) awaitPinchRelease = false;
      const pointer = pinches[0];
      if (pointer && !awaitPinchRelease) {
        action = { phase: dragId === pointer.id ? 'move' : 'begin', x: pointer.x, y: pointer.y };
        dragId = pointer.id;
        gesture = 'Pinch and drag';
      } else {
        dragId = null;
        if (awaitPinchRelease) gesture = 'Release both pinches';
      }
    }
    const palm = pointers[0];
    if (!pinches.length && !awaitPinchRelease && detectedHands === 1 && pointers.length === 1 && palm.openPalm && store.getState().interaction.mode === 'orbit') {
      action = { kind: 'orbit', phase: orbitId === palm.id ? 'move' : 'begin', x: palm.palm.x, y: palm.palm.y };
      orbitId = palm.id;
      gesture = 'Open palm · rotating';
    } else orbitId = null;
    store.dispatch({ type: 'hand/frame', pointers, action, gesture, detectedHands, source: 'hand' });
  }
  return { update, reset };
}
