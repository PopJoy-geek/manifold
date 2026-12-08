import {diskTexture,starTexture} from '../appearance/textures.js';
const sky=starTexture(4096,2048),disk=diskTexture(2048,768);
postMessage({sky,disk},[sky.bytes.buffer,disk.bytes.buffer]);
