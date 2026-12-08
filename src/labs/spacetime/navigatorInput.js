import { createHandTracker } from '../../hand/handTracker.js';
import { createGestureRecognizer } from '../../hand/gestureRecognizer.js';

export function handMotion(previous, pointers) {
  const hands = pointers.filter(p => p.openPalm).sort((a, b) => a.id - b.id);
  const key = hands.map(h => h.id).join(',');
  const [a, b] = hands.map(h => h.palm);
  if (!a) return {};
  const pose = { key, x: a.x, y: a.y, span: b ? Math.hypot(b.x - a.x, b.y - a.y) : 0 };
  if (previous?.key !== key) return { pose };
  return { pose, motion: b ? { zoom: previous.span > .02 ? pose.span / previous.span : 1 } : { dx: (a.x - previous.x) * 500, dy: (a.y - previous.y) * 500 } };
}

export function bindNavigatorInput({ root, plot, slider, devices, current, getState, update, move, pick, status }, services) {
  const abort = new AbortController(), opts = { signal: abort.signal };
  const held = new Map(), recognizer = createGestureRecognizer();
  let previousPose, lease, revision, disposed = false;
  const live = () => !disposed && current();
  const tracker = createHandTracker({
    video: root.querySelector('video'),
    onStatus(code, message) { previousPose = null; recognizer.reset(); if (live()) status(code, message); },
    onResults(result, time, aspect) {
      if (!live() || revision !== getState().modelRevision || held.size) { previousPose = null; return; }
      const { pose, motion } = handMotion(previousPose, recognizer.recognize(result, time, aspect));
      previousPose = pose; if (motion) move(motion);
    }
  }, services);
  function stop() { lease?.release(); lease = null; previousPose = null; }
  function start() {
    if (lease) return;
    revision = getState().modelRevision; lease = devices.acquire(() => tracker.stop()); lease.start(() => tracker.start());
  }
  function release(id) {
    const p = held.get(id);
    held.delete(id);
    if (p?.el.hasPointerCapture(id)) p.el.releasePointerCapture(id);
    if (!held.size) update({ type: 'input', owner: null });
  }
  const span = () => {
    const [a, b] = [...held.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  for (const el of [plot, slider]) {
    el.addEventListener('pointerdown', e => {
      if (!live() || (held.size && [...held.values()][0].el !== el)) { e.preventDefault(); return; }
      if (el === plot) e.preventDefault();
      const multi = held.size > 0;
      if (multi) for (const p of held.values()) p.dragged = true;
      held.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, el, dragged: multi });
      el.setPointerCapture(e.pointerId); update({ type: 'input', owner: el === plot ? 'view' : 'time' });
    }, opts);
    el.addEventListener('pointermove', e => {
      const p = held.get(e.pointerId);
      if (!p || p.el !== plot) return;
      const before = span(), dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (Math.hypot(p.x - p.startX, p.y - p.startY) > 3) p.dragged = true;
      if (held.size === 2 && before > 1) move({ zoom: span() / before });
      else if (p.dragged) move({ dx, dy, pan: e.shiftKey || e.buttons === 2 });
    }, opts);
    el.addEventListener('pointerup', e => {
      const p = held.get(e.pointerId);
      if (p?.el === plot && !p.dragged) { const r = plot.getBoundingClientRect(); pick([e.clientX - r.left, e.clientY - r.top]); }
      if (p) release(e.pointerId);
    }, opts);
    for (const type of ['lostpointercapture', 'pointercancel']) el.addEventListener(type, e => { if (held.has(e.pointerId)) release(e.pointerId); }, opts);
  }
  plot.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    move({ zoom: Math.exp(-Math.sign(e.deltaY) * .12) });
  }, { ...opts, passive: false });
  plot.addEventListener('contextmenu', e => e.preventDefault(), opts);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, opts);
  window.addEventListener('pagehide', stop, opts);
  return {
    start, stop, dispose() {
      if (disposed) return; disposed = true; abort.abort();
      for (const id of [...held.keys()]) release(id);
      stop();
    }
  };
}
