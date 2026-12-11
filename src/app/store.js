import { createInitialState } from './state.js';
import { assertChart, assertFinite, assertFiniteArray } from '../math/validation.js';
import { wrapPhi } from '../math/sphere.js';
import { stereographicToSpherical, sphericalToStereographic, inverseJacobian } from '../math/coordinates.js';
import { transformVector } from '../math/tensor.js';
import { createManifoldRuntime, getManifoldDefinition } from '../math/manifolds/index.js';

import { unwrapManifoldCoordinates } from '../math/manifolds/periodicity.js';

export const VECTOR_LIMIT = 2;
export const MAX_DURATION = 20;
export const MIN_RADIUS = 0.5;
export const MAX_RADIUS = 2.5;
const PATH_POINT_LIMIT = 4096;
const interaction = (state, patch) => Object.freeze({ ...state.interaction, ...patch });

function assertSpherePathPoint(position, radius) {
  assertFiniteArray(position, 3, 'drawn path position');
  if (Math.abs(Math.hypot(...position) - radius) > 1e-6 * Math.max(1, radius)) {
    throw new RangeError('Drawn path position must lie on the current sphere.');
  }
}

const sphereState = (state) => state.manifoldId === 'sphere';

function geometryForManifold(id) {
  const definition = getManifoldDefinition(id);
  const parameters = Object.freeze({ ...definition.defaultParameters });
  return Object.freeze({
    type: id,
    ...(id === 'sphere' ? { radius: parameters.radius } : {}),
    parameters,
  });
}

function manifoldPathPoint(state, command) {
  if (sphereState(state)) {
    assertSpherePathPoint(command.position, state.geometry.radius);
    return { position: Object.freeze([...command.position]), coordinates: null };
  }
  const runtime = createManifoldRuntime(state.manifoldId, state.geometry.parameters);
  const coordinates = runtime.validateCoordinates(command.coordinates);
  return {
    position: Object.freeze(runtime.embedding(coordinates)),
    coordinates: Object.freeze([...coordinates]),
  };
}

function reduce(state, command) {
  switch (command.type) {
    case 'manifold/select': {
      const definition = getManifoldDefinition(command.id);
      const geometry = geometryForManifold(command.id);
      return {
        ...state,
        manifoldId: command.id,
        geometry,
        coordinates: Object.freeze({ chart: definition.defaultChartId, view: 'sphere' }),
        point: null,
        vector: Object.freeze(command.id === 'sphere'
          ? { thetaDot: 0.35, phiDot: 0.65 }
          : { components: [0.8, 0.4] }),
        parallel: createInitialState().parallel,
        drawnPath: createInitialState().drawnPath,
        geodesic: createInitialState().geodesic,
        interaction: interaction(state, { mode: 'orbit', selectedObject: 'None', message: `Selected ${definition.name.en}. Click the surface to select P.` }),
      };
    }
    case 'geometry/parameter': {
      if (sphereState(state)) return reduce(state, { ...command, type: 'geometry/radius' });
      const definition = getManifoldDefinition(state.manifoldId);
      const specification = definition.parameterDefinitions.find((item) => item.id === command.key);
      if (!specification) return state;
      assertFinite(command.value, command.key);
      if (command.value < specification.min || command.value > specification.max) {
        throw new RangeError(`${specification.label} must be between ${specification.min} and ${specification.max}.`);
      }
      const nextParameters = Object.freeze({ ...state.geometry.parameters, [command.key]: command.value });
      const runtime = createManifoldRuntime(state.manifoldId, nextParameters);
      if (state.point) runtime.metric.at(state.point.coordinates);
      return {
        ...state,
        geometry: Object.freeze({
          ...state.geometry,
          [command.key]: command.value,
          parameters: nextParameters,
        }),
        drawnPath: createInitialState().drawnPath,
        interaction: interaction(state, { message: `${specification.label} updated; manifold-specific drawn path cleared.` }),
      };
    }
    case 'coordinates/chart':
      if (!['spherical', 'stereographic'].includes(command.chart)) return state;
      return { ...state, coordinates: Object.freeze({ ...state.coordinates, chart: command.chart }) };
    case 'coordinates/view':
      if (!['sphere', 'chart', 'split'].includes(command.view)) return state;
      return { ...state, coordinates: Object.freeze({ ...state.coordinates, view: command.view }) };
    case 'point/stereographic': {
      const { theta, phi } = stereographicToSpherical(state.geometry.radius, command.u, command.v);
      return reduce(state, { ...command, type: 'point/set', theta, phi });
    }
    case 'vector/stereographic': {
      if (!state.point) throw new RangeError('Select a point before editing its tangent vector.');
      const uv = sphericalToStereographic(state.geometry.radius, state.point.theta, state.point.phi);
      const [thetaDot, phiDot] = transformVector(inverseJacobian(state.geometry.radius, ...uv), [command.uDot, command.vDot]);
      return reduce(state, { ...command, type: 'vector/set', thetaDot, phiDot });
    }
    case 'geometry/radius':
      if (!sphereState(state)) return reduce(state, { type: 'geometry/parameter', key: 'radius', value: command.radius, source: command.source });
      assertFinite(command.radius, 'radius');
      if (command.radius < MIN_RADIUS || command.radius > MAX_RADIUS) throw new RangeError('Radius must be between 0.5 and 2.5.');
      if (state.geometry.radius === command.radius) return state;
      const scale = command.radius / state.geometry.radius;
      return { ...state, geometry: Object.freeze({ ...state.geometry, radius: command.radius }),
        drawnPath: Object.freeze({
          ...state.drawnPath,
          points: Object.freeze(state.drawnPath.points.map((point) =>
            Object.freeze(point.map((value) => value * scale)))),
        }),
        interaction: interaction(state, { message: 'Radius updated. Point angles and coordinate velocity components are preserved.' }) };
    case 'hand/status': {
      if (!['off', 'loading', 'permission', 'tracking', 'error'].includes(command.status)) return state;
      return { ...state, hand: Object.freeze({ status: command.status, message: String(command.message), pointers: [], action: { phase: 'end' } }),
        interaction: interaction(state, { handTracking: command.status === 'tracking' ? 'Active' : command.status, gesture: 'None' }) };
    }
    case 'hand/frame':
      if (state.hand.status !== 'tracking') return state;
      return { ...state, hand: Object.freeze({ ...state.hand, pointers: command.pointers, action: command.action, detectedHands: command.detectedHands }),
        interaction: interaction(state, { gesture: command.gesture }) };
    case 'point/set':
      if (!sphereState(state)) throw new RangeError('Use manifold coordinates for this surface.');
      assertChart(command.theta);
      assertFinite(command.phi, 'phi');
      return { ...state, point: Object.freeze({ theta: command.theta, phi: wrapPhi(command.phi) }),
        interaction: interaction(state, { selectedObject: 'Point P', message: 'Drag P to move it. Drag the orange handle to edit v.' }) };
    case 'point/coordinates': {
      if (sphereState(state)) throw new RangeError('Sphere points use spherical coordinates.');
      const runtime = createManifoldRuntime(state.manifoldId, state.geometry.parameters);
      runtime.metric.at(command.coordinates);
      const coordinates = command.coordinates;
      return { ...state, point: Object.freeze({ coordinates: Object.freeze([...coordinates]) }),
        interaction: interaction(state, { selectedObject: 'Point P', message: 'Point selected from manifold coordinates.' }) };
    }
    case 'point/clear':
      return { ...state, point: null, interaction: interaction(state, {
        mode: 'orbit', selectedObject: 'None',
        message: sphereState(state) ? 'Selection cleared. Click the sphere to select P.' : 'Selection cleared. Click the surface to select P.',
      }) };
    case 'vector/set':
      if (!sphereState(state)) throw new RangeError('Use manifold vector components for this surface.');
      if (!state.point) throw new RangeError('Select a point before editing its tangent vector.');
      for (const key of ['thetaDot', 'phiDot']) {
        assertFinite(command[key], key);
        if (Math.abs(command[key]) > VECTOR_LIMIT) throw new RangeError(`Vector components must be between -${VECTOR_LIMIT} and ${VECTOR_LIMIT} rad/t.`);
      }
      return { ...state, vector: Object.freeze({ thetaDot: command.thetaDot, phiDot: command.phiDot }),
        interaction: interaction(state, state.interaction.mode === 'transport' && command.thetaDot === 0 && command.phiDot === 0
          ? { mode: 'orbit', selectedObject: 'Tangent vector', message: 'Zero velocity selected; parallel transport needs a nonzero path tangent. Returned to Orbit mode.' }
          : { selectedObject: 'Tangent vector', message: 'Vector updated in the coordinate basis at P.' }) };
    case 'vector/components': {
      if (sphereState(state)) throw new RangeError('Sphere vectors use angular components.');
      if (!state.point) throw new RangeError('Select a point before editing its tangent vector.');
      if (!Array.isArray(command.components) || command.components.length !== 2) {
        throw new TypeError('Vector components must have length 2.');
      }
      command.components.forEach((value, i) => assertFinite(value, `vector component ${i}`));
      if (command.components.some((value) => Math.abs(value) > VECTOR_LIMIT)) {
        throw new RangeError(`Vector components must be between -${VECTOR_LIMIT} and ${VECTOR_LIMIT}.`);
      }
      return { ...state, vector: Object.freeze({ components: Object.freeze([...command.components]) }),
        interaction: interaction(state, state.interaction.mode === 'transport'
          && command.components[0] === 0 && command.components[1] === 0
          ? { mode: 'orbit', selectedObject: 'Tangent vector', message: 'Zero velocity selected; returned to Orbit mode.' }
          : { selectedObject: 'Tangent vector', message: 'Vector updated in the manifold coordinate basis.' }) };
    }
    case 'vector/zero':
      if (!state.point) throw new RangeError('Select a point before zeroing its tangent vector.');
      return sphereState(state)
        ? reduce(state, { type: 'vector/set', thetaDot: 0, phiDot: 0, source: command.source })
        : reduce(state, { type: 'vector/components', components: [0, 0], source: command.source });
    case 'parallel/set':
      assertFinite(command.angle, 'parallel transport angle');
      return { ...state, parallel: Object.freeze({ ...state.parallel, angle: wrapPhi(command.angle) }),
        interaction: interaction(state, { selectedObject: 'Parallel vector', message: 'Initial parallel vector angle updated relative to the current path tangent.' }) };
    case 'parallel/path':
      if (!['geodesic', 'latitude', 'equator', 'octant', 'octant-reverse', 'drawn'].includes(command.path)) return state;
      return { ...state, parallel: Object.freeze({ ...state.parallel, path: command.path }),
        interaction: interaction(state, { selectedObject: 'Parallel path', message: `Parallel transport path: ${command.path}.` }) };
    case 'path/begin': {
      const pathPoint = manifoldPathPoint(state, command);
      return { ...state, drawnPath: Object.freeze({
        points: Object.freeze([pathPoint.position]),
        pathCoordinates: Object.freeze(pathPoint.coordinates ? [pathPoint.coordinates] : []),
        status: 'drawing',
        closed: false,
        revision: state.drawnPath.revision + 1,
      }), interaction: interaction(state, {
        selectedObject: 'Drawn path',
        message: sphereState(state) ? 'Drawing path on the sphere. Finish or close the path when ready.' : 'Drawing path on the surface. Finish or close the path when ready.',
      }) };
    }
    case 'path/append': {
      if (state.drawnPath.status !== 'drawing') return state;
      const pathPoint = manifoldPathPoint(state, command);
      const last = state.drawnPath.points.at(-1);
      const threshold = 1e-4 * Math.max(1, state.geometry.radius ?? state.geometry.parameters?.radius ?? 1);
      if (Math.hypot(...pathPoint.position.map((value, i) => value - last[i])) < threshold) return state;
      if (state.drawnPath.points.length >= PATH_POINT_LIMIT) {
        throw new RangeError(`Drawn path is limited to ${PATH_POINT_LIMIT} samples.`);
      }
      return { ...state, drawnPath: Object.freeze({
        ...state.drawnPath,
        points: Object.freeze([...state.drawnPath.points, pathPoint.position]),
        pathCoordinates: Object.freeze(pathPoint.coordinates
          ? [...state.drawnPath.pathCoordinates, pathPoint.coordinates]
          : state.drawnPath.pathCoordinates),
        revision: state.drawnPath.revision + 1,
      }) };
    }
    case 'path/end':
      if (state.drawnPath.status !== 'drawing') return state;
      return { ...state, drawnPath: Object.freeze({ ...state.drawnPath, status: 'captured' }),
        interaction: interaction(state, { message: 'Path capture ended. Choose Finish path or Close path.' }) };
    case 'path/finish':
      if (state.drawnPath.points.length < 2) throw new RangeError('Draw at least two points before finishing the path.');
      return { ...state, drawnPath: Object.freeze({ ...state.drawnPath, status: 'finished', closed: false }),
        parallel: Object.freeze({ ...state.parallel, path: 'drawn' }),
        interaction: interaction(state, { selectedObject: 'Drawn path', message: 'Open drawn path finished and selected for parallel transport.' }) };
    case 'path/close': {
      if (state.drawnPath.points.length < 3) throw new RangeError('Draw at least three points before closing the path.');
      const first = state.drawnPath.points[0];
      const last = state.drawnPath.points.at(-1);
      const radiusScale = Math.max(1, state.geometry.parameters.radius ?? 1);
      const tolerance = sphereState(state) ? 1e-6 * Math.max(1, state.geometry.radius)
        : 16 * Number.EPSILON * radiusScale;
      const alreadyClosed = Math.hypot(...first.map((value, i) => value - last[i])) < tolerance;
      const points = alreadyClosed ? state.drawnPath.points : Object.freeze([...state.drawnPath.points, first]);
      let coordinates = state.drawnPath.pathCoordinates;
      if (!alreadyClosed && coordinates.length) {
        const runtime = createManifoldRuntime(state.manifoldId, state.geometry.parameters);
        const closing = unwrapManifoldCoordinates(runtime, coordinates[0], coordinates.at(-1));
        coordinates = Object.freeze([...coordinates, Object.freeze(closing)]);
      }
      return { ...state, drawnPath: Object.freeze({ points, pathCoordinates: coordinates, status: 'finished', closed: true, revision: state.drawnPath.revision + 1 }),
        parallel: Object.freeze({ ...state.parallel, path: 'drawn' }),
        interaction: interaction(state, { selectedObject: 'Drawn path', message: 'Closed drawn path selected for parallel transport and holonomy.' }) };
    }
    case 'path/clear':
      return { ...state, drawnPath: createInitialState().drawnPath };
    case 'geodesic/set':
      assertFinite(command.duration, 'duration');
      if (command.duration < 0 || command.duration > MAX_DURATION) throw new RangeError(`Duration must be in [0, ${MAX_DURATION}].`);
      return { ...state, geodesic: Object.freeze({ ...state.geodesic, duration: command.duration }) };
    case 'interaction/mode':
      if (!['orbit', 'point', 'vector', 'transport', 'draw'].includes(command.mode)) return state;
      if (command.mode === 'vector' && !state.point) throw new RangeError('Select P before editing a vector.');
      if (command.mode === 'transport' && !state.point) throw new RangeError('Select P before editing parallel transport.');
      return { ...state, interaction: interaction(state, {
        mode: command.mode,
        message: command.mode === 'orbit'
          ? (sphereState(state) ? 'Drag empty space or move one open palm to orbit. Click or pinch the sphere to select P.' : 'Drag empty space or move one open palm to orbit. Click or pinch the surface to select P.')
          : command.mode === 'point'
            ? (sphereState(state) ? 'Drag on the sphere to move P. Outside the sphere, drag to orbit.' : 'Drag on the surface to move P. Outside the surface, drag to orbit.')
            : command.mode === 'vector'
              ? 'Drag on the tangent plane to edit v. The orange handle is draggable in every mode.'
              : command.mode === 'draw'
                ? (sphereState(state) ? 'Draw directly on the sphere with pointer or pinch, then finish or close the path.' : 'Draw directly on the surface with pointer or pinch, then finish or close the path.')
                : 'Drag in the tangent plane to set the initial parallel vector direction; the path remains fixed.',
      }) };
    case 'interaction/message':
      return { ...state, interaction: interaction(state, { message: String(command.message) }) };
    case 'surface/field':return ['off','K','R'].includes(command.value)?{...state,surfaceField:command.value}:state;
    case 'display/set':
      if (!Object.hasOwn(state.display, command.key) || typeof command.value !== 'boolean') return state;
      return { ...state, display: Object.freeze({ ...state.display, [command.key]: command.value }) };
    case 'camera/preset':
      if (!['Perspective', 'Front', 'Top'].includes(command.preset)) return state;
      return { ...state, camera: Object.freeze({ ...state.camera, preset: command.preset }) };
    case 'camera/status':
      if (state.camera.status === command.status) return state;
      return { ...state, camera: Object.freeze({ ...state.camera, status: command.status }) };
    case 'view/reset': {
      const initial = createInitialState();
      return { ...state, display: initial.display, surfaceField:'off', camera: Object.freeze({ ...initial.camera, status: state.camera.status }) };
    }
    case 'lab/reset': {
      const initial = createInitialState();
      return { ...initial, camera: Object.freeze({ ...initial.camera, status: state.camera.status }) };
    }
    default: return state;
  }
}

// Reentrant commands are queued so every listener sees the same snapshot.
export function createStore() {
  let state = createInitialState();
  let notifying = false;
  const listeners = new Set();
  const queue = [];
  function dispatch(command) {
    queue.push(command);
    if (notifying) return;
    notifying = true;
    try {
      while (queue.length) {
        const nextCommand = queue.shift();
        let next;
        try { next = reduce(state, nextCommand); }
        catch (error) {
          if (!(error instanceof RangeError || error instanceof TypeError)) throw error;
          next = { ...state, interaction: interaction(state, { message: error.message }) };
        }
        if (next === state) continue;
        state = Object.freeze(next);
        for (const listener of listeners) listener(state, nextCommand);
      }
    } finally { notifying = false; }
  }
  return { getState: () => state, dispatch,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); } };
}
