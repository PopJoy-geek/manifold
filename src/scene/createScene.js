import {colorSurface} from './surfaceColor.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSphereView } from './sphereView.js';
import { createCoordinateGrid } from './coordinateGrid.js';
import { createCoordinateAxes } from './coordinateAxes.js';
import { createTangentView } from './tangentView.js';
import { createGeodesicView } from './geodesicView.js';
import { bindRaycaster } from './raycaster.js';
import { createStereographicGrid } from './stereographicGrid.js';
import { createParallelView } from './parallelView.js';
import { createDrawnPathView } from './drawnPathView.js';
import { createCameraGestureController } from './cameraGestures.js';

export function createScene(container, store, getModel) {
  const sceneManifoldId = store.getState().manifoldId;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
  camera.up.set(0, 0, 1);
  camera.position.set(2.5, -3.6, 2.2);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D sphere. Drag to orbit; scroll to zoom. Use the view buttons for keyboard navigation.');
  renderer.domElement.setAttribute('role', 'img');
  container.append(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xc5eaff, 0x182a44, 2.1));
  const key = new THREE.DirectionalLight(0xb9edff, 3.2);
  key.position.set(2, -3, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x477eff, 1.5);
  fill.position.set(-3, 2, 1);
  scene.add(fill);

  // Unit geometry is scaled to the actual radius without re-tessellation.
  const radius = 1;
  const objects = { surface: createSphereView(radius), grid: createCoordinateGrid(radius), axes: createCoordinateAxes(radius) };
  scene.add(...Object.values(objects));
  const stereoGrid = createStereographicGrid(radius);
  scene.add(stereoGrid);
  const tangent = createTangentView(radius);
  const geodesic = createGeodesicView();
  const parallel = createParallelView();
  const drawnPath = createDrawnPathView();
  scene.add(tangent.group, geodesic.line, parallel.group, drawnPath.group);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 2.7;
  controls.maxDistance = 9;
  controls.zoomSpeed = 0.7;
  const cameraGestures = createCameraGestureController(camera, controls);
  let disposed = false;
  let contextLost = false;
  let frame = 0;
  let settleFrames = 0;

  // Render only while input, damping, or a resize changes the view.
  function render() {
    frame = 0;
    if (disposed || contextLost) return;
    const changed = controls.update();
    renderer.render(scene, camera);
    if (changed || settleFrames-- > 0) invalidate();
  }
  function invalidate() {
    if (!disposed && !contextLost && !frame) frame = requestAnimationFrame(render);
  }

  const presets = { Perspective: [2.5, -3.6, 2.2], Front: [0, -4.8, 0], Top: [0, -0.001, 4.8] };
  function setPreset(preset) {
    // Flush residual damping before setting a preset. reset() alone keeps
    // OrbitControls' pending angular deltas and would slightly skew the view.
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.reset();
    controls.enableDamping = damping;
    camera.position.set(...presets[preset]);
    camera.position.multiplyScalar(Math.max(1, store.getState().geometry.radius));
    controls.target.set(0, 0, 0);
    controls.update();
    invalidate();
  }
  setPreset('Perspective');
  controls.saveState();

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    invalidate();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  window.addEventListener('resize', resize);

  const start = () => store.dispatch({ type: 'camera/status', status: 'Orbiting / zooming' });
  const end = () => {
    settleFrames = 40;
    store.dispatch({ type: 'camera/status', status: 'Ready' });
    invalidate();
  };
  controls.addEventListener('change', invalidate);
  controls.addEventListener('start', start);
  controls.addEventListener('end', end);
  const update = (state, command = {}) => {
    if (state.manifoldId !== sceneManifoldId) return;
    for (const [key, object] of Object.entries(objects)) {
      object.visible = state.display[key];
      object.scale.setScalar(state.geometry.radius);
    }
    const range=colorSurface(objects.surface,state);
    if(range){const key=container.closest?.('#app')?.querySelector('[data-surface-scale]');if(key)key.textContent=state.surfaceField+'  '+range.map(v=>Number(v.toPrecision(5))).join(' → ');}
    objects.grid.visible = state.display.grid && state.coordinates.chart === 'spherical';
    stereoGrid.visible = state.display.grid && state.coordinates.chart === 'stereographic';
    stereoGrid.scale.setScalar(state.geometry.radius);
    controls.minDistance = state.geometry.radius * 2.7;
    controls.maxDistance = Math.max(9, state.geometry.radius * 9);
    // Only move the camera when required to keep it outside the sphere.
    if (camera.position.length() < controls.minDistance) camera.position.setLength(controls.minDistance);
    // A radius edit must not crop the newly enlarged sphere. Ordinary wheel
    // zoom keeps its existing limits and can still inspect the surface closely.
    if (command.type === 'geometry/radius' && camera.position.length() < 3.4 * state.geometry.radius) camera.position.setLength(3.4 * state.geometry.radius);
    const model = getModel(state);
    if (command.type === 'hand/frame' && state.coordinates.view !== 'chart') cameraGestures.handle(state.hand.action);
    if (command.type === 'hand/status' || command.type === 'coordinates/view' || command.type === 'view/reset' || command.type === 'lab/reset') {
      cameraGestures.reset();
    }
    tangent.update(model, state.display);
    geodesic.update(model, state.display.geodesic);
    parallel.update(model, state.display);
    drawnPath.update(state);
    if (['camera/preset', 'view/reset', 'lab/reset'].includes(command.type)) {
      setPreset(state.camera.preset);
      store.dispatch({ type: 'camera/status', status: contextLost ? 'WebGL context lost' : 'Ready' });
    }
    invalidate();
  };
  const unsubscribe = store.subscribe(update);
  update(store.getState());
  const unbindRaycaster = bindRaycaster({ canvas: renderer.domElement, camera, controls, store, getModel, tangent });
  const onLost = (event) => {
    event.preventDefault();
    contextLost = true;
    store.dispatch({ type: 'camera/status', status: 'WebGL context lost' });
    (container.closest('.scene-area') ?? container.parentElement).querySelector('[data-render-error]').hidden = false;
  };
  const onRestored = () => {
    contextLost = false;
    (container.closest('.scene-area') ?? container.parentElement).querySelector('[data-render-error]').hidden = true;
    store.dispatch({ type: 'camera/status', status: 'Ready' });
    resize();
  };
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  renderer.domElement.addEventListener('webglcontextrestored', onRestored);
  resize();
  store.dispatch({ type: 'camera/status', status: 'Ready' });

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      unsubscribe();
      unbindRaycaster();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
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
