import {colorSurface} from './surfaceColor.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createManifoldRuntime } from '../math/manifolds/index.js';
import { createCoordinateAxes } from './coordinateAxes.js';
import { createGeodesicView } from './geodesicView.js';
import { createParallelView } from './parallelView.js';
import { createDrawnPathView } from './drawnPathView.js';
import { rotateHandOrbit } from './handOrbit.js';
import { VECTOR_DISPLAY_SCALE } from './tangentView.js';
import { createCameraGestureController } from './cameraGestures.js';
import { createSaddleGridGeometry, nearestSaddleRayIntersection } from '../math/saddleGeometry.js';
import { createTorusGridGeometry } from '../math/torusGeometry.js';

import { unwrapManifoldCoordinates } from '../math/manifolds/periodicity.js';
export { unwrapManifoldCoordinates };

export function embeddedTransportAngle(model, ambientVector) {
  if (!model?.parallelTransport) return null;
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const unit = (vector) => {
    const length = Math.hypot(...vector);
    return length > 0 ? vector.map((value) => value / length) : null;
  };
  const normal = unit(cross(model.point.basis[0], model.point.basis[1]));
  const tangent = unit(model.parallelTransport.initialPathTangent);
  if (!normal || !tangent) return null;
  const binormal = unit(cross(normal, tangent));
  if (!binormal) return null;
  return Math.atan2(
    ambientVector.reduce((sum, value, i) => sum + value * binormal[i], 0),
    ambientVector.reduce((sum, value, i) => sum + value * tangent[i], 0),
  );
}

export function manifoldCoordinatesFromRay(runtime, ray, reference = null) {
  let position = null;
  if (runtime.definition.id === 'plane') {
    const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
    if (hit) position = hit.toArray();
  } else if (runtime.definition.id === 'saddle') {
    const hit = nearestSaddleRayIntersection(
      ray.origin.toArray(),
      ray.direction.toArray(),
      runtime.parameters.a,
    );
    if (hit) position = hit.position;
  } else if (runtime.definition.id === 'cylinder') {
    const radius = runtime.parameters.radius;
    const origin = ray.origin;
    const direction = ray.direction;
    const horizontalSpeed = Math.hypot(direction.x, direction.y);
    if (horizontalSpeed === 0) return null;
    // In the XY plane the line cuts a chord. Its perpendicular distance
    // avoids subtracting two squared distances of order |origin|².
    const ux = direction.x / horizontalSpeed;
    const uy = direction.y / horizontalSpeed;
    const perpendicular = -uy * origin.x + ux * origin.y;
    const distanceToAxis = Math.abs(perpendicular);
    if (distanceToAxis > radius) return null;
    const halfChord = Math.sqrt((radius - distanceToAxis) * (radius + distanceToAxis));
    const along = ux * origin.x + uy * origin.y;
    if (along > halfChord) return null;
    const hitAlong = along <= -halfChord ? -halfChord : halfChord;
    const time = (hitAlong - along) / horizontalSpeed;
    position = [
      ux * hitAlong - uy * perpendicular,
      uy * hitAlong + ux * perpendicular,
      origin.z + time * direction.z,
    ];
  }
  if (!position) return null;
  let coordinates = runtime.inverseEmbedding(position);
  coordinates = unwrapManifoldCoordinates(runtime, coordinates, reference);
  runtime.validateCoordinates(coordinates);
  return { coordinates, position };
}

function samplingDomain(state) {
  if (state.manifoldId === 'plane') {
    return { u0: -5, u1: 5, v0: -5, v1: 5, nu: 48, nv: 48 };
  }
  if (state.manifoldId === 'saddle') {
    return { u0: -4, u1: 4, v0: -4, v1: 4, nu: 64, nv: 64 };
  }
  return {
    u0: 0,
    u1: 2 * Math.PI,
    v0: -state.geometry.parameters.height / 2,
    v1: state.geometry.parameters.height / 2,
    nu: 96,
    nv: 28,
  };
}

function createSurface(runtime, state) {
  if (state.manifoldId === 'torus') {
    const { positions, normals, indices } = createTorusGridGeometry({
      R: runtime.parameters.R,
      r: runtime.parameters.r,
      nu: 96,
      nv: 48,
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshStandardMaterial({
      color: 0x2a5d73,
      roughness: 0.68,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'torus surface';
    return mesh;
  }
  if (state.manifoldId === 'saddle') {
    const { positions, normals, indices } = createSaddleGridGeometry({
      a: runtime.parameters.a,
      u0: -4,
      u1: 4,
      v0: -4,
      v1: 4,
      nu: 64,
      nv: 64,
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshStandardMaterial({
      color: 0x205a74,
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'saddle surface';
    return mesh;
  }
  const { u0, u1, v0, v1, nu, nv } = samplingDomain(state);
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  const indices = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const u = u0 + (u1 - u0) * i / nu;
      const v = v0 + (v1 - v0) * j / nv;
      positions.push(...runtime.embedding([u, v]));
    }
  }
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = j * (nu + 1) + i;
      const b = a + 1;
      const c = a + nu + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: state.manifoldId === 'plane' ? 0x174b61 : 0x1b5870,
    roughness: 0.8,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `${state.manifoldId} surface`;
  return mesh;
}

function createGrid(runtime, state) {
  const group = new THREE.Group();
  const material = new THREE.LineBasicMaterial({ color: 0x83d9e9, transparent: true, opacity: 0.48 });
  if (state.manifoldId === 'torus') {
    const materialU = new THREE.LineBasicMaterial({ color: 0x83d9e9, transparent: true, opacity: 0.6 });
    const materialV = new THREE.LineBasicMaterial({ color: 0xffd0a1, transparent: true, opacity: 0.56 });
    const samples = 160;
    for (const v of Array.from({ length: 8 }, (_, index) => 2 * Math.PI * index / 8)) {
      const line = Array.from({ length: samples + 1 }, (_, i) => {
        const u = 2 * Math.PI * i / samples;
        const coordinates = [u, v];
        const normal = new THREE.Vector3().crossVectors(
          new THREE.Vector3(...runtime.basis(coordinates)[0]),
          new THREE.Vector3(...runtime.basis(coordinates)[1]),
        ).normalize();
        return new THREE.Vector3(...runtime.embedding(coordinates)).addScaledVector(normal, 0.008);
      });
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), materialU));
    }
    for (const u of Array.from({ length: 8 }, (_, index) => 2 * Math.PI * index / 8)) {
      const line = Array.from({ length: samples + 1 }, (_, i) => {
        const v = 2 * Math.PI * i / samples;
        const coordinates = [u, v];
        const normal = new THREE.Vector3().crossVectors(
          new THREE.Vector3(...runtime.basis(coordinates)[0]),
          new THREE.Vector3(...runtime.basis(coordinates)[1]),
        ).normalize();
        return new THREE.Vector3(...runtime.embedding(coordinates)).addScaledVector(normal, 0.008);
      });
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), materialV));
    }
    return group;
  }
  if (state.manifoldId === 'saddle') {
    const materialU = new THREE.LineBasicMaterial({ color: 0x83d9e9, transparent: true, opacity: 0.62 });
    const materialV = new THREE.LineBasicMaterial({ color: 0xffd0a1, transparent: true, opacity: 0.58 });
    const samples = 120;
    const levels = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
    for (const fixed of levels) {
      const line = Array.from({ length: samples + 1 }, (_, i) => {
        const v = -4 + 8 * i / samples;
        const coordinates = [fixed, v];
        const basis = runtime.basis(coordinates);
        const normal = new THREE.Vector3().crossVectors(
          new THREE.Vector3(...basis[0]),
          new THREE.Vector3(...basis[1]),
        ).normalize();
        return new THREE.Vector3(...runtime.embedding(coordinates))
          .addScaledVector(normal, 0.006);
      });
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), materialU));
    }
    for (const fixed of levels) {
      const line = Array.from({ length: samples + 1 }, (_, i) => {
        const u = -4 + 8 * i / samples;
        const coordinates = [u, fixed];
        const basis = runtime.basis(coordinates);
        const normal = new THREE.Vector3().crossVectors(
          new THREE.Vector3(...basis[0]),
          new THREE.Vector3(...basis[1]),
        ).normalize();
        return new THREE.Vector3(...runtime.embedding(coordinates))
          .addScaledVector(normal, 0.006);
      });
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), materialV));
    }
    return group;
  }
  const { u0, u1, v0, v1, nu, nv } = samplingDomain(state);
  const samples = 80;
  const levels = state.manifoldId === 'plane' ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : [-1, -0.5, 0, 0.5, 1];
  for (const fixed of state.manifoldId === 'plane' ? levels : [0, 0.25, 0.5, 0.75, 1]) {
    const uFixed = state.manifoldId === 'plane' ? fixed : fixed * Math.PI * 2;
    const line = Array.from({ length: samples + 1 }, (_, i) => {
      const v = v0 + (v1 - v0) * i / samples;
      return new THREE.Vector3(...runtime.embedding([uFixed, v]).map((value) => value * 1.002));
    });
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), material));
  }
  for (const fixed of state.manifoldId === 'plane' ? levels : [0, 0.25, 0.5, 0.75]) {
    const vFixed = state.manifoldId === 'plane' ? fixed : v0 + (v1 - v0) * fixed;
    const line = Array.from({ length: samples + 1 }, (_, i) => {
      const u = u0 + (u1 - u0) * i / samples;
      const base = runtime.embedding([u, vFixed]);
      if (state.manifoldId === 'cylinder') base[0] *= 1.002, base[1] *= 1.002;
      return new THREE.Vector3(...base);
    });
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), material));
  }
  void nu; void nv;
  return group;
}

function createTangentObjects() {
  const group = new THREE.Group();
  const point = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xffce80 }),
  );
  const handle = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xffa75b }),
  );
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({ color: 0x81d8eb, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 0.5, 0xffa75b, 0.1, 0.05);
  group.add(plane, arrow, point, handle);
  group.visible = false;
  return { group, point, handle, plane, arrow };
}

function updateTangent(tangent, model, display) {
  tangent.group.visible = Boolean(model);
  if (!model) return;
  const p = new THREE.Vector3(...model.point.position);
  const e0 = new THREE.Vector3(...model.point.basis[0]).normalize();
  const normal = new THREE.Vector3().crossVectors(
    new THREE.Vector3(...model.point.basis[0]),
    new THREE.Vector3(...model.point.basis[1]),
  ).normalize();
  const e1 = normal.clone().cross(e0).normalize();
  tangent.point.position.copy(p);
  tangent.plane.position.copy(p);
  tangent.plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e0, e1, normal));
  tangent.plane.visible = display.tangentPlane;
  const velocity = new THREE.Vector3(...model.velocity);
  const length = velocity.length() * VECTOR_DISPLAY_SCALE;
  tangent.arrow.position.copy(p);
  tangent.arrow.visible = display.tangentVector && length > 1e-9;
  if (length > 1e-9) tangent.arrow.setLength(length, Math.min(0.1, length * 0.3), Math.min(0.05, length * 0.15));
  if (length > 1e-9) tangent.arrow.setDirection(velocity.clone().normalize());
  tangent.handle.position.copy(p).addScaledVector(velocity, VECTOR_DISPLAY_SCALE);
  tangent.handle.visible = display.tangentVector;
}

export function createGenericSurfaceScene(container, store, getModel,
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })) {
  const sceneManifoldId = store.getState().manifoldId;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 100);
  camera.up.set(0, 0, 1);
  camera.position.set(6, -8, 6);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.domElement.setAttribute('aria-label', 'Interactive embedded manifold surface.');
  renderer.domElement.setAttribute('role', 'img');
  container.append(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xc5eaff, 0x182a44, 2.2));
  const key = new THREE.DirectionalLight(0xb9edff, 3);
  key.position.set(4, -5, 8);
  scene.add(key);

  let state = store.getState();
  let runtime = createManifoldRuntime(state.manifoldId, state.geometry.parameters);
  let surface = createSurface(runtime, state);
  let grid = createGrid(runtime, state);
  const axes = createCoordinateAxes(1);
  const tangent = createTangentObjects();
  const geodesic = createGeodesicView();
  const parallel = createParallelView();
  const drawnPath = createDrawnPathView();
  scene.add(surface, grid, axes, tangent.group, geodesic.line, parallel.group, drawnPath.group);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.target.set(0, 0, 0);
  const cameraGestures = createCameraGestureController(camera, controls);
  function updateDistanceLimits() {
    if (state.manifoldId === 'plane') {
      controls.minDistance = 2;
      controls.maxDistance = 30;
    } else if (state.manifoldId === 'torus') {
      const boundingRadius = runtime.parameters.R + runtime.parameters.r;
      controls.minDistance = Math.max(2.4, boundingRadius + camera.near);
      controls.maxDistance = Math.max(15, boundingRadius * 6);
    } else if (state.manifoldId === 'saddle') {
      controls.minDistance = 2.4;
      controls.maxDistance = 30;
    } else {
      const { radius, height } = runtime.parameters;
      const boundingRadius = Math.hypot(radius, height / 2);
      controls.minDistance = Math.max(2.4, radius * 2.2, boundingRadius + camera.near);
      controls.maxDistance = Math.max(15, radius * 10, height * 3);
    }
    controls.update();
  }
  updateDistanceLimits();
  const raycaster = new THREE.Raycaster();
  let active = null;
  let pointerFrame = 0;
  let pending = null;
  let handKind = null;
  let orbitLast = null;
  let disposed = false;
  let frame = 0;
  const message = (text) => store.dispatch({ type: 'interaction/message', message: text });
  const invalidate = () => {
    if (!disposed && !frame) frame = requestAnimationFrame(render);
  };
  const lastControlsPosition = camera.position.clone();
  function onControlsChange() {
    // At a distance clamp OrbitControls can emit changes for roundoff alone.
    if (lastControlsPosition.distanceToSquared(camera.position) <= 1e-16) return;
    lastControlsPosition.copy(camera.position);
    invalidate();
  }
  controls.addEventListener('change', onControlsChange);
  function render() {
    frame = 0;
    if (disposed) return;
    controls.update();
    renderer.render(scene, camera);
  }
  function setRay(screenX, screenY) {
    const rect = renderer.domElement.getBoundingClientRect();
    camera.updateMatrixWorld();
    raycaster.setFromCamera(new THREE.Vector2(
      (screenX - rect.left) / rect.width * 2 - 1,
      -(screenY - rect.top) / rect.height * 2 + 1,
    ), camera);
  }
  function surfaceCoordinates(screenX, screenY, reference = state.point?.coordinates) {
    setRay(screenX, screenY);
    if (sceneManifoldId === 'plane' || sceneManifoldId === 'cylinder') {
      return manifoldCoordinatesFromRay(runtime, raycaster.ray, reference);
    }
    if (sceneManifoldId === 'saddle') {
      return manifoldCoordinatesFromRay(runtime, raycaster.ray, reference);
    }
    const hit = raycaster.intersectObject(surface, false)[0];
    if (!hit) return null;
    let coordinates = runtime.inverseEmbedding(hit.point.toArray());
    coordinates = unwrapManifoldCoordinates(runtime, coordinates, reference);
    runtime.validateCoordinates(coordinates);
    return { coordinates, position: hit.point.toArray() };
  }
  function tangentComponents(screenX, screenY, model) {
    setRay(screenX, screenY);
    const p = new THREE.Vector3(...model.point.position);
    const e0 = new THREE.Vector3(...model.point.basis[0]).normalize();
    const e1 = new THREE.Vector3(...model.point.basis[1]).normalize();
    const normal = new THREE.Vector3().crossVectors(e0, e1).normalize();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, p);
    const hit = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    if (!hit) return null;
    return runtime.tangentComponents(model.point.coordinates, hit.sub(p).divideScalar(VECTOR_DISPLAY_SCALE).toArray());
  }
  function transportAngle(screenX, screenY, model) {
    setRay(screenX, screenY);
    const p = new THREE.Vector3(...model.point.position);
    const e0 = new THREE.Vector3(...model.point.basis[0]).normalize();
    const e1 = new THREE.Vector3(...model.point.basis[1]).normalize();
    const normal = new THREE.Vector3().crossVectors(e0, e1).normalize();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, p);
    const hit = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    if (!hit) return null;
    return embeddedTransportAngle(model, hit.sub(p).toArray());
  }
  function selectPoint(screenX, screenY) {
    try {
      const point = surfaceCoordinates(screenX, screenY);
      if (!point) return;
      store.dispatch({ type: 'point/coordinates', coordinates: point.coordinates, source: active?.source ?? 'pointer' });
    } catch (error) { message(error.message); }
  }
  function applyAction(screenX, screenY, kind) {
    if (kind === 'draw') {
      try {
        const path = store.getState().drawnPath;
        const drawing = path.status === 'drawing';
        const point = surfaceCoordinates(screenX, screenY, drawing ? path.pathCoordinates.at(-1) : undefined);
        if (!point) return;
        if (!drawing) {
          store.dispatch({ type: 'point/coordinates', coordinates: point.coordinates, source: active?.source ?? 'pointer' });
          store.dispatch({ type: 'path/begin', coordinates: point.coordinates, position: point.position, source: active?.source ?? 'pointer' });
        } else {
          store.dispatch({ type: 'path/append', coordinates: point.coordinates, position: point.position, source: active?.source ?? 'pointer' });
        }
      } catch (error) { message(error.message); }
      return;
    }
    if (kind === 'vector') {
      const model = getModel(store.getState());
      if (!model) return;
      const components = tangentComponents(screenX, screenY, model);
      if (components) store.dispatch({ type: 'vector/components', components, source: active?.source ?? 'pointer' });
      return;
    }
    if (kind === 'transport') {
      const model = getModel(store.getState());
      if (!model?.parallelTransport) return;
      const angle = transportAngle(screenX, screenY, model);
      if (angle !== null) {
        store.dispatch({ type: 'parallel/set', angle, source: active?.source ?? 'pointer' });
      }
      return;
    }
    selectPoint(screenX, screenY);
  }
  function begin(event) {
    if (event.button !== 0) return;
    const current = store.getState();
    const model = getModel(current);
    let kind = 'orbit';
    if (model && current.interaction.mode === 'transport' && model.parallelTransport) kind = 'transport';
    else if (model && current.interaction.mode === 'vector') kind = 'vector';
    else if (current.interaction.mode === 'draw') {
      if (surfaceCoordinates(event.clientX, event.clientY)) kind = 'draw';
    } else if (current.interaction.mode === 'point') {
      if (surfaceCoordinates(event.clientX, event.clientY)) kind = 'point';
    }
    if (kind === 'orbit') {
      active = { id: event.pointerId, kind, source: 'pointer', moved: false, x: event.clientX, y: event.clientY };
      return;
    }
    event.stopImmediatePropagation();
    event.preventDefault();
    controls.enabled = false;
    renderer.domElement.setPointerCapture(event.pointerId);
    active = { id: event.pointerId, kind, source: 'pointer', moved: false, x: event.clientX, y: event.clientY };
    applyAction(event.clientX, event.clientY, kind);
  }
  function move(event) {
    if (!active || active.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - active.x, event.clientY - active.y) > 4) active.moved = true;
    if (active.kind === 'orbit') return;
    event.stopImmediatePropagation();
    pending = [event.clientX, event.clientY];
    if (!pointerFrame && active) {
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        if (pending && active) applyAction(...pending, active.kind);
        pending = null;
      });
    }
  }
  function finishPointer(type, event) {
    if (!active || active.id !== event.pointerId) return;
    if (type === 'pointerup' && active.kind !== 'orbit') applyAction(event.clientX, event.clientY, active.kind);
    if (active.kind === 'draw') store.dispatch({ type: 'path/end', source: 'pointer' });
    else if (type === 'pointerup' && active.kind === 'orbit' && !active.moved) selectPoint(event.clientX, event.clientY);
    if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
    active = null;
    controls.enabled = true;
  }
  const listeners = [
    ['pointerdown', begin, true],
    ['pointermove', move, true],
    ['pointerup', (event) => finishPointer('pointerup', event), true],
    ['pointercancel', (event) => finishPointer('pointercancel', event), true],
  ];
  listeners.forEach(([name, listener, capture]) => renderer.domElement.addEventListener(name, listener, capture));

  function releaseHand() {
    if (handKind === 'draw') store.dispatch({ type: 'path/end', source: 'hand' });
    if (handKind === 'orbit') store.dispatch({ type: 'camera/status', status: 'Ready' });
    handKind = null;
    orbitLast = null;
    if (!active) controls.enabled = true;
  }
  function handleHand(action, handState) {
    if (!action || action.phase === 'end' || action.kind === 'zoom') { releaseHand(); return; }
    if (active) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = rect.left + action.x * rect.width;
    const y = rect.top + action.y * rect.height;
    if (action.phase === 'begin') {
      releaseHand();
      if (action.kind === 'orbit' && handState.interaction.mode === 'orbit') {
        handKind = 'orbit';
        orbitLast = { x: action.x, y: action.y };
      } else if (handState.interaction.mode === 'draw' && surfaceCoordinates(x, y)) handKind = 'draw';
      else if (handState.interaction.mode === 'transport' && getModel(handState)?.parallelTransport) handKind = 'transport';
      else if (handState.interaction.mode === 'vector' && getModel(handState)) handKind = 'vector';
      else if (surfaceCoordinates(x, y)) handKind = 'point';
      if (handKind) controls.enabled = false;
    }
    if (handKind === 'orbit' && action.kind === 'orbit' && orbitLast) {
      rotateHandOrbit(camera, controls, action.x - orbitLast.x, action.y - orbitLast.y, rect.width / rect.height);
      orbitLast = { x: action.x, y: action.y };
    } else if (handKind) {
      active = { source: 'hand' };
      applyAction(x, y, handKind);
      active = null;
    }
  }

  function releaseInteractions() {
    cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    pending = null;
    if (active?.kind === 'draw') store.dispatch({ type: 'path/end', source: active.source });
    if (active?.id != null && renderer.domElement.hasPointerCapture(active.id)) {
      renderer.domElement.releasePointerCapture(active.id);
    }
    active = null;
    releaseHand();
    cameraGestures.reset();
    controls.enabled = true;
  }

  const update = (current, command = {}) => {
    if (current.manifoldId !== sceneManifoldId) return;
    if (['interaction/mode', 'view/reset', 'lab/reset'].includes(command.type)) {
      releaseInteractions();
    }
    const parametersChanged = current.geometry.parameters !== state.geometry.parameters;
    state = current;
    if (parametersChanged) {
      runtime = createManifoldRuntime(state.manifoldId, state.geometry.parameters);
      updateDistanceLimits();
      scene.remove(surface, grid);
      surface.geometry.dispose(); surface.material.dispose();
      grid.traverse((object) => { object.geometry?.dispose(); object.material?.dispose(); });
      surface = createSurface(runtime, state);
      grid = createGrid(runtime, state);
      scene.add(surface, grid);
    }
    const range=colorSurface(surface,state,runtime);
    if(range){const key=container.closest?.('#app')?.querySelector('[data-surface-scale]');if(key)key.textContent=state.surfaceField+'  '+range.map(v=>Number(v.toPrecision(5))).join(' → ');}
    surface.visible = state.display.surface;
    grid.visible = state.display.grid;
    axes.visible = state.display.axes;
    const model = getModel(state);
    if (command.type === 'hand/frame') cameraGestures.handle(state.hand.action);
    if (command.type === 'hand/status' || command.type === 'view/reset' || command.type === 'lab/reset') {
      cameraGestures.reset();
    }
    updateTangent(tangent, model, state.display);
    geodesic.update(model, state.display.geodesic);
    parallel.update(model, state.display);
    drawnPath.update(state);
    if (['camera/preset', 'view/reset', 'lab/reset'].includes(command.type)) {
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = true;
      const distance = camera.position.distanceTo(controls.target);
      if (state.camera.preset === 'Front') camera.position.set(0, -distance, 0);
      else if (state.camera.preset === 'Top') camera.position.set(0, -0.0001, distance);
      else camera.position.set(6, -8, 6);
      controls.target.set(0, 0, 0);
      controls.update();
    }
    if (command.type === 'hand/frame') handleHand(state.hand.action, state);
    invalidate();
  };
  const unsubscribe = store.subscribe(update);
  update(state);
  const resize = () => {
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(rect.width, rect.height);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    invalidate();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  window.addEventListener('resize', resize);
  resize();
  store.dispatch({ type: 'camera/status', status: 'Ready' });
  return {
    dispose() {
      disposed = true;
      unsubscribe();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(pointerFrame);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      listeners.forEach(([name, listener, capture]) => renderer.domElement.removeEventListener(name, listener, capture));
      if (active?.id != null && renderer.domElement.hasPointerCapture(active.id)) {
        renderer.domElement.releasePointerCapture(active.id);
      }
      pending = null;
      active = null;
      handKind = null;
      orbitLast = null;
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      const geometries = new Set();
      const materials = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => { material.map?.dispose(); material.dispose(); });
      renderer.dispose();
      renderer.domElement.remove();
      renderer.forceContextLoss?.();
    },
  };
}
