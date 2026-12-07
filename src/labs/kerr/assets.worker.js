import {diskTexture,starTexture} from '../appearance/textures.js';
const sky=starTexture(2048,1024),disk=diskTexture(768,256);
postMessage({sky,disk},[sky.bytes.buffer,disk.bytes.buffer]);
