import * as THREE from 'three';
import { sphericalCoordinates, tangentComponents } from '../math/sphere.js';
import { VECTOR_DISPLAY_SCALE } from './tangentView.js';
import { rotateHandOrbit } from './handOrbit.js';

export function bindRaycaster({ canvas, camera, controls, store, getModel, tangent }) {
  let radius = store.getState().geometry.radius;
  const raycaster = new THREE.Raycaster();
  const sphere = new THREE.Sphere(new THREE.Vector3(), radius);
  let gesture = null;
  let frame = 0;
  let pending = null;
  let handKind = null;
  let orbitLast = null;
  let source = 'pointer';
  const activePointers = new Set();
  const message = (text) => store.dispatch({ type: 'interaction/message', message: text });

  function setRay(event) {
    radius = store.getState().geometry.radius;
    sphere.radius = radius;
    const rect = canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    raycaster.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), camera);
  }
  function sphereHit() { return raycaster.ray.intersectSphere(sphere, new THREE.Vector3()); }
  function visibleHit(object) {
    if (!tangent.group.visible || !object.visible) return false;
    tangent.group.updateMatrixWorld(true);
    const hit = raycaster.intersectObject(object, false)[0];
    if (!hit) return false;
    const front = sphereHit();
    return !store.getState().display.surface || !front || hit.distance <= front.distanceTo(raycaster.ray.origin) + 0.08 * radius;
  }
  function planeHit(model) {
    const p = new THREE.Vector3(...model.point.position);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(p.clone().normalize(), p);
    if (Math.abs(plane.normal.dot(raycaster.ray.direction)) < 0.04) return null;
    const hit = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    const front = sphereHit();
    if (hit && store.getState().display.surface && front && hit.distanceTo(raycaster.ray.origin) > front.distanceTo(raycaster.ray.origin) + 0.02 * radius) return null;
    return hit;
  }
  function movePoint(event) {
    setRay(event);
    const hit = sphereHit();
    if (!hit) { message('Pointer left the sphere; P stays at its last valid position.'); return; }
    try {
      const point = sphericalCoordinates(hit.toArray());
      store.dispatch({ type: 'point/set', theta: point.theta, phi: point.phi, source });
    } catch (error) { message(error.message); }
  }
  function moveVector(event) {
    setRay(event);
    const state = store.getState();
    const model = getModel(state);
    if (!model) return;
    const hit = planeHit(model);
    if (!hit) { message('Tangent plane is edge-on or occluded. Orbit the camera or use the component inputs.'); return; }
    const vector = hit.sub(new THREE.Vector3(...model.point.position)).divideScalar(VECTOR_DISPLAY_SCALE);
    const [thetaDot, phiDot] = tangentComponents(radius, state.point.theta, state.point.phi, vector.toArray());
    store.dispatch({ type: 'vector/set', thetaDot, phiDot, source });
  }
  function moveTransport(event) {
    setRay(event);
    const state = store.getState();
    const model = getModel(state);
    if (!model || model.speed < 1e-12) return;
    const hit = planeHit(model);
    if (!hit) { message('Tangent plane is edge-on or occluded. Orbit the camera or use the angle input.'); return; }
    const displacement = hit.sub(new THREE.Vector3(...model.point.position));
    const normal = new THREE.Vector3(...model.point.position).normalize();
    displacement.addScaledVector(normal, -displacement.dot(normal));
    if (displacement.lengthSq() < 1e-16) {
      message('Move farther from P to define a parallel-vector direction.');
      return;
    }
    const tangent = new THREE.Vector3(...model.parallelTransport.initialPathTangent).normalize();
    const binormal = new THREE.Vector3().crossVectors(normal, tangent).normalize();
    const angle = Math.atan2(displacement.dot(binormal), displacement.dot(tangent));
    store.dispatch({ type: 'parallel/set', angle, source });
  }
  function beginDraw(event) {
    setRay(event);
    const hit = sphereHit();
    if (!hit) { message('Start drawing on the sphere.'); return; }
    const position = hit.toArray();
    try {
      const point = sphericalCoordinates(position);
      store.dispatch({ type: 'point/set', theta: point.theta, phi: point.phi, source });
      store.dispatch({ type: 'path/begin', position, source });
    } catch (error) { message(error.message); }
  }
  function appendDraw(event) {
    setRay(event);
    const hit = sphereHit();
    if (!hit) return;
    store.dispatch({ type: 'path/append', position: hit.toArray(), source });
  }
  function flush() {
    frame = 0;
    if (pending && gesture?.kind === 'point') movePoint(pending);
    if (pending && gesture?.kind === 'vector') moveVector(pending);
    if (pending && gesture?.kind === 'transport') moveTransport(pending);
    if (pending && gesture?.kind === 'draw') appendDraw(pending);
    pending = null;
  }
  function down(event) {
    releaseHand();
    source = 'pointer';
    activePointers.add(event.pointerId);
    if (activePointers.size > 1) { if (gesture) gesture.moved = true; return; }
    if (event.button !== 0) return;
    setRay(event);
    const state = store.getState();
    const model = getModel(state);
    let kind = 'orbit';
    if (model && state.interaction.mode === 'transport' && planeHit(model)) kind = 'transport';
    else if (model && state.interaction.mode === 'vector' && planeHit(model)) kind = 'vector';
    else if (state.interaction.mode === 'draw' && sphereHit()) kind = 'draw';
    else if (visibleHit(tangent.point)) kind = 'point';
    else if (visibleHit(tangent.handle)) kind = 'vector';
    else if (state.interaction.mode === 'point' && sphereHit()) kind = 'point';
    gesture = { pointerId: event.pointerId, kind, x: event.clientX, y: event.clientY, moved: false };
    if (kind === 'orbit') return;
    event.stopImmediatePropagation();
    event.preventDefault();
    // Flush camera inertia before freezing the view for object manipulation.
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    if (kind === 'point') movePoint(event);
    else if (kind === 'transport') moveTransport(event);
    else if (kind === 'draw') beginDraw(event);
    else moveVector(event);
  }
  function move(event) {
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 5) gesture.moved = true;
    if (gesture.kind === 'orbit') return;
    event.stopImmediatePropagation();
    pending = { clientX: event.clientX, clientY: event.clientY };
    if (!frame) frame = requestAnimationFrame(flush);
  }
  function end(event) {
    activePointers.delete(event.pointerId);
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (gesture.kind !== 'orbit') {
      event.stopImmediatePropagation();
      cancelAnimationFrame(frame);
      frame = 0;
      if (event.type === 'pointerup') { pending = event; flush(); }
      if (gesture.kind === 'draw') store.dispatch({ type: 'path/end', source });
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    } else if (event.type === 'pointerup' && !gesture.moved && activePointers.size === 0) movePoint(event);
    cancelAnimationFrame(frame);
    frame = 0;
    pending = null;
    gesture = null;
    controls.enabled = true;
  }
  const listeners = [['pointerdown', down], ['pointermove', move], ['pointerup', end], ['pointercancel', end], ['lostpointercapture', end]];
  function releaseHand() {
    if (handKind === 'orbit') store.dispatch({ type: 'camera/status', status: 'Ready' });
    orbitLast = null;
    if (handKind === 'draw') store.dispatch({ type: 'path/end', source: 'hand' });
    if (handKind) { handKind = null; if (!gesture) controls.enabled = true; }
  }
  function handleHand(action) {
    if (store.getState().coordinates.view === 'chart') { releaseHand(); return; }
    if (!action || action.phase === 'end' || action.kind === 'zoom') { releaseHand(); return; }
    if (action.kind === 'orbit' && store.getState().interaction.mode !== 'orbit') { releaseHand(); return; }
    if (gesture || activePointers.size) return; // Mouse/touch has priority.
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const event = { clientX: rect.left + action.x * rect.width, clientY: rect.top + action.y * rect.height };
    source = 'hand';
    if (action.phase === 'begin') {
      releaseHand();
      setRay(event);
      const state = store.getState();
      const model = getModel(state);
      if (action.kind === 'orbit' && state.interaction.mode === 'orbit') {
        handKind = 'orbit';
        orbitLast = { x: action.x, y: action.y };
        store.dispatch({ type: 'camera/status', status: 'Hand rotating' });
      }
      else if (model && state.interaction.mode === 'transport' && planeHit(model)) handKind = 'transport';
      else if (model && state.interaction.mode === 'vector' && planeHit(model)) handKind = 'vector';
      else if (state.interaction.mode === 'draw' && sphereHit()) handKind = 'draw';
      else if (visibleHit(tangent.handle)) handKind = 'vector';
      else if (sphereHit()) handKind = 'point';
      if (handKind) {
        const damping = controls.enableDamping;
        controls.enableDamping = false; controls.update(); controls.enableDamping = damping;
        controls.enabled = false;
      }
    }
    if (handKind === 'orbit' && action.kind === 'orbit' && action.phase === 'move' && orbitLast) {
      rotateHandOrbit(camera, controls, action.x - orbitLast.x, action.y - orbitLast.y, rect.width / rect.height);
      orbitLast = { x: action.x, y: action.y };
    }
    if (handKind === 'point') movePoint(event);
    if (handKind === 'vector') moveVector(event);
    if (handKind === 'transport') moveTransport(event);
    if (handKind === 'draw') {
      if (action.phase === 'begin') beginDraw(event);
      else appendDraw(event);
    }
  }
  function releasePointer() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    pending = null;
    const previous = gesture;
    gesture = null;
    activePointers.clear();
    if (previous?.kind === 'draw') store.dispatch({ type: 'path/end', source: 'pointer' });
    if (previous && canvas.hasPointerCapture(previous.pointerId)) canvas.releasePointerCapture(previous.pointerId);
    controls.enabled = true;
  }
  const unsubscribeHand = store.subscribe((state, command) => {
    if (command.type === 'hand/frame' || command.type === 'hand/status') handleHand(state.hand.action);
    if (['view/reset', 'lab/reset', 'point/clear', 'camera/preset', 'interaction/mode', 'coordinates/chart', 'coordinates/view', 'parallel/path', 'manifold/select'].includes(command.type)) {
      releaseHand();
      releasePointer();
    }
  });
  // Capture precedes OrbitControls' bubbling listeners, avoiding camera drag
  // when a mathematical object is being manipulated.
  listeners.forEach(([name, listener]) => canvas.addEventListener(name, listener, true));
  return () => {
    unsubscribeHand();
    releaseHand();
    listeners.forEach(([name, listener]) => canvas.removeEventListener(name, listener, true));
    releasePointer();
  };
}
