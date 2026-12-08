import {starTexture} from '../appearance/textures.js';
const sky=starTexture(3072,1536);
self.postMessage(sky,[sky.bytes.buffer]);
