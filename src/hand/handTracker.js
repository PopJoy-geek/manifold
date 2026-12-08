export async function loadLandmarker(numHands = 2) {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const base = import.meta.env.BASE_URL;
  const vision = await FilesetResolver.forVisionTasks(`${base}vendor/mediapipe`);
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: `${base}models/hand_landmarker.task`, delegate: 'CPU' },
    runningMode: 'VIDEO', numHands,
    minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.6, minTrackingConfidence: 0.6,
  });
}

export function cameraErrorMessage(error) {
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'Camera permission was denied. Allow camera access for this site, then retry.';
  if (error.name === 'NotFoundError') return 'No camera was found. Connect a camera, then retry.';
  if (error.name === 'NotReadableError') return 'Camera is unavailable or in use by another application.';
  return `Hand tracking failed: ${error.message || error.name}. Stop and retry.`;
}

// Services can be injected to test asynchronous cancellation and resource
// ownership without opening a real camera.
export function createHandTracker({ video, onResults, onStatus }, services = {}) {
  const env = {
    loadLandmarker,
    getUserMedia: () => {
      if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires HTTPS or localhost and a supported browser');
      return navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } });
    },
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
    now: () => performance.now(),
    ...services,
  };
  let generation = 0;
  let running = false;
  let stream = null;
  let landmarker = null;
  let frame = 0;
  let lastVideoTime = -1;
  let lastInference = -Infinity;
  let lastFreshFrame = 0;
  function stop(message = 'Camera is off.', status = 'off') {
    generation++;
    running = false;
    env.cancelFrame(frame);
    frame = 0;
    if (stream) {
      stream.getTracks().forEach((track) => { track.onended = null; track.stop(); });
      stream = null;
    }
    video.pause();
    video.srcObject = null;
    landmarker?.close();
    landmarker = null;
    onResults({ landmarks: [] }, env.now(), 1);
    onStatus(status, message);
  }
  async function start() {
    if (running) return;
    running = true;
    const token = ++generation;
    onStatus('loading', 'Loading the local hand model…');
    try {
      const model = await env.loadLandmarker();
      if (token !== generation) { model.close(); return; }
      landmarker = model;
      onStatus('permission', 'Waiting for camera permission…');
      const acquired = await env.getUserMedia();
      if (token !== generation) { acquired.getTracks().forEach((track) => track.stop()); return; }
      stream = acquired;
      stream.getTracks().forEach((track) => { track.onended = () => stop('Camera disconnected. Reconnect and start again.', 'error'); });
      video.srcObject = stream;
      await video.play();
      if (token !== generation) return;
      lastVideoTime = -1;
      lastInference = -Infinity;
      lastFreshFrame = env.now();
      onStatus('tracking', 'Camera active. Open your hand before pinching.');
      const tick = () => {
        if (token !== generation) return;
        const time = env.now();
        try {
          if (video.readyState >= 2 && video.videoWidth && video.currentTime !== lastVideoTime && time - lastInference >= 50) {
            lastVideoTime = video.currentTime;
            lastInference = time;
            lastFreshFrame = time;
            onResults(landmarker.detectForVideo(video, time), time, video.videoWidth / video.videoHeight);
          } else if (time - lastFreshFrame > 500) {
            onResults({ landmarks: [] }, time, 1);
            lastFreshFrame = time;
          }
          frame = env.requestFrame(tick);
        } catch (error) { stop(cameraErrorMessage(error), 'error'); }
      };
      frame = env.requestFrame(tick);
    } catch (error) {
      if (token === generation) stop(cameraErrorMessage(error), 'error');
    }
  }
  return { start, stop };
}
