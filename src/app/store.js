import { createInitialState } from './state.js';
import { assertChart, assertFinite } from '../math/validation.js';
import { wrapPhi } from '../math/sphere.js';
import { stereographicToSpherical, sphericalToStereographic, inverseJacobian } from '../math/coordinates.js';
import { transformVector } from '../math/tensor.js';

export const VECTOR_LIMIT = 2;
export const MAX_DURATION = 20;
export const MIN_RADIUS = 0.5;
export const MAX_RADIUS = 2.5;
const interaction = (state, patch) => Object.freeze({ ...state.interaction, ...patch });

function reduce(state, command) {
  switch (command.type) {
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
      assertFinite(command.radius, 'radius');
      if (command.radius < MIN_RADIUS || command.radius > MAX_RADIUS) throw new RangeError('Radius must be between 0.5 and 2.5.');
      if (state.geometry.radius === command.radius) return state;
      return { ...state, geometry: Object.freeze({ ...state.geometry, radius: command.radius }),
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
      assertChart(command.theta);
      assertFinite(command.phi, 'phi');
      return { ...state, point: Object.freeze({ theta: command.theta, phi: wrapPhi(command.phi) }),
        interaction: interaction(state, { selectedObject: 'Point P', message: 'Drag P to move it. Drag the orange handle to edit v.' }) };
    case 'point/clear':
      return { ...state, point: null, interaction: interaction(state, { mode: 'orbit', selectedObject: 'None', message: 'Selection cleared. Click the sphere to select P.' }) };
    case 'vector/set':
      if (!state.point) throw new RangeError('Select a point before editing its tangent vector.');
      for (const key of ['thetaDot', 'phiDot']) {
        assertFinite(command[key], key);
        if (Math.abs(command[key]) > VECTOR_LIMIT) throw new RangeError(`Vector components must be between -${VECTOR_LIMIT} and ${VECTOR_LIMIT} rad/t.`);
      }
      return { ...state, vector: Object.freeze({ thetaDot: command.thetaDot, phiDot: command.phiDot }),
        interaction: interaction(state, state.interaction.mode === 'transport' && command.thetaDot === 0 && command.phiDot === 0
          ? { mode: 'orbit', selectedObject: 'Tangent vector', message: 'Zero velocity selected; parallel transport needs a nonzero path tangent. Returned to Orbit mode.' }
          : { selectedObject: 'Tangent vector', message: 'Vector updated in the coordinate basis at P.' }) };
    case 'parallel/set':
      assertFinite(command.angle, 'parallel transport angle');
      return { ...state, parallel: Object.freeze({ ...state.parallel, angle: wrapPhi(command.angle) }),
        interaction: interaction(state, { selectedObject: 'Parallel vector', message: 'Initial parallel vector angle updated relative to the current path tangent.' }) };
    case 'parallel/path':
      if (!['geodesic', 'latitude'].includes(command.path)) return state;
      return { ...state, parallel: Object.freeze({ ...state.parallel, path: command.path }),
        interaction: interaction(state, { selectedObject: 'Parallel path', message: command.path === 'latitude' ? 'Closed latitude loop selected for holonomy.' : 'Geodesic path selected for parallel transport.' }) };
    case 'geodesic/set':
      assertFinite(command.duration, 'duration');
      if (command.duration < 0 || command.duration > MAX_DURATION) throw new RangeError(`Duration must be in [0, ${MAX_DURATION}].`);
      return { ...state, geodesic: Object.freeze({ ...state.geodesic, duration: command.duration }) };
    case 'interaction/mode':
      if (!['orbit', 'point', 'vector', 'transport'].includes(command.mode)) return state;
      if (command.mode === 'vector' && !state.point) throw new RangeError('Select P before editing a vector.');
      if (command.mode === 'transport' && !state.point) throw new RangeError('Select P before editing parallel transport.');
      return { ...state, interaction: interaction(state, { mode: command.mode, message: command.mode === 'orbit' ? 'Drag empty space or move one open palm to orbit. Click or pinch the sphere to select P.' : command.mode === 'point' ? 'Drag on the sphere to move P. Outside the sphere, drag to orbit.' : command.mode === 'vector' ? 'Drag on the tangent plane to edit v. The orange handle is draggable in every mode.' : 'Drag in the tangent plane to set the initial parallel vector direction; the geodesic path remains fixed.' }) };
    case 'interaction/message':
      return { ...state, interaction: interaction(state, { message: String(command.message) }) };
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
      return { ...state, display: initial.display, camera: Object.freeze({ ...initial.camera, status: state.camera.status }) };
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
