import { createDeviceLease } from '../shell/deviceLease.js';
import { createHandTracker } from '../hand/handTracker.js';
import { createGestureRecognizer } from '../hand/gestureRecognizer.js';
import { createGestureController } from '../hand/gestureController.js';

const CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

export function bindCameraPanel(root, store, devices = createDeviceLease()) {
  const video = root.querySelector('[data-hand-video]');
  const canvas = root.querySelector('[data-hand-landmarks]');
  const context = canvas.getContext('2d');
  const preview = root.querySelector('[data-hand-preview]');
  const start = root.querySelector('[data-hand-start]');
  const stop = root.querySelector('[data-hand-stop]');
  const status = root.querySelector('[data-hand-detail]');
  const cursors = [...root.querySelectorAll('[data-hand-cursor]')];
  const recognizer = createGestureRecognizer();
  const controller = createGestureController(store);
  const activePointers = new Set();
  const tracker = createHandTracker({
    video,
    onStatus(status, message) {
      recognizer.reset();
      controller.reset();
      store.dispatch({ type: 'hand/status', status, message });
    },
    onResults(result, time, aspect) {
      if (root.querySelector('[data-math-dialog]')?.open) { recognizer.reset(); controller.reset(); }
      else if (!activePointers.size) controller.update(recognizer.recognize(result, time, aspect), aspect, result.landmarks.length);
      if (!context) return;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      preview.style.aspectRatio = String(canvas.width / canvas.height);
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const hand of result.landmarks) {
        context.strokeStyle = '#82d8e8'; context.fillStyle = '#ffce80'; context.lineWidth = 2;
        for (const [a, b] of CONNECTIONS) {
          context.beginPath(); context.moveTo(hand[a].x * canvas.width, hand[a].y * canvas.height);
          context.lineTo(hand[b].x * canvas.width, hand[b].y * canvas.height); context.stroke();
        }
        for (const point of hand) {
          context.beginPath(); context.arc(point.x * canvas.width, point.y * canvas.height, 3, 0, Math.PI * 2); context.fill();
        }
      }
    },
  });
  const lease = devices.acquire(message => tracker.stop(message));
  const abort = new AbortController();
  const options = { signal: abort.signal };
  root.querySelector('[data-view-surfaces]').addEventListener('pointerdown', (event) => {
    activePointers.add(event.pointerId);
    recognizer.reset(); controller.reset();
    store.dispatch({ type: 'hand/frame', pointers: [], action: { phase: 'end' }, gesture: 'Mouse / touch control', detectedHands: 0 });
  }, { ...options, capture: true });
  for (const event of ['pointerup', 'pointercancel']) window.addEventListener(event, (e) => activePointers.delete(e.pointerId), { ...options, capture: true });
  start.addEventListener('click', () => lease.start(() => tracker.start()), options);
  stop.addEventListener('click', () => lease.stop(), options);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) lease.stop('Camera stopped while the page was hidden.');
    if (document.hidden) activePointers.clear();
  }, options);
  window.addEventListener('pagehide', () => lease.stop(), options);
  root.querySelector('#viewport').addEventListener('webglcontextlost', () => lease.stop('Camera stopped because 3D rendering was interrupted.'), { ...options, capture: true });
  function update(state, command = {}) {
    if (command.type === 'manifold/select' || command.type === 'lab/reset') activePointers.clear();
    if (command.type === 'lab/reset') { lease.stop('Camera stopped and laboratory reset.'); return; }
    if (['view/reset', 'camera/preset', 'point/clear', 'interaction/mode', 'coordinates/chart', 'coordinates/view', 'parallel/path', 'manifold/select'].includes(command.type) || (command.type === 'geometry/radius' && command.source !== 'hand')) {
      recognizer.reset(); controller.reset();
      store.dispatch({ type: 'hand/frame', pointers: [], action: { phase: 'end' }, gesture: 'None', detectedHands: 0 });
    }
    const active = ['loading', 'permission', 'tracking'].includes(state.hand.status);
    start.disabled = active;
    stop.disabled = !active;
    preview.hidden = state.hand.status !== 'tracking';
    status.textContent = state.hand.message;
    root.querySelector('[data-hand-count]').textContent = state.hand.status === 'tracking' ? `Detected hands: ${state.hand.detectedHands ?? 0}` : '';
    cursors.forEach((cursor, index) => {
      const host = root.querySelector(state.coordinates.view === 'chart' ? '[data-chart-panel]' : '#viewport');
      if (cursor.parentElement !== host) host.append(cursor);
      const pointer = state.hand.pointers[index];
      cursor.hidden = !pointer;
      if (pointer) {
        const orbiting = pointer.openPalm && state.hand.action?.kind === 'orbit';
        const position = orbiting ? pointer.palm : pointer;
        cursor.style.left = `${position.x * 100}%`;
        cursor.style.top = `${position.y * 100}%`;
        cursor.classList.toggle('pinching', pointer.pinching);
        cursor.classList.toggle('orbiting', orbiting);
      }
    });
  }
  update(store.getState());
  const unsubscribe = store.subscribe(update);
  return () => { unsubscribe(); abort.abort(); lease.release(); };
}
