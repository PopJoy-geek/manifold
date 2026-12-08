import { mkdir, readdir, copyFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const model = await readFile(new URL('../public/models/hand_landmarker.task', import.meta.url));
const checksum = createHash('sha256').update(model).digest('hex');
if (checksum !== 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1') throw new Error('Hand model checksum mismatch. See public/models/README.md.');
const source = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const target = new URL('../public/vendor/mediapipe/', import.meta.url);
await mkdir(target, { recursive: true });
for (const name of await readdir(source)) {
  if (/\.(js|wasm)$/.test(name)) await copyFile(new URL(name, source), new URL(name, target));
}
console.log('MediaPipe WASM assets prepared locally.');
