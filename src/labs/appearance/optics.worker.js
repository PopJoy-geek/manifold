import {transferTable} from './optics.js';
import {diskTexture,starTexture} from './textures.js';
self.onmessage=({data})=>{
  const table=transferTable(data.distance,true);
  const message={...data,table},buffers=[table.buffer];
  if(data.initialize){
    message.disk=diskTexture(); message.sky=starTexture();
    buffers.push(message.sky.bytes.buffer,message.disk.bytes.buffer);
  }
  self.postMessage(message,buffers);
};
