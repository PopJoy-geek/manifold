import {skyImage} from '../../math/lorentzian/infallOptics.js';
self.onmessage=({data:{r,width,height}})=>{
  try{
    const image=skyImage(r,width,height);
    self.postMessage(image,[image.pixels.buffer]);
  }catch(e){self.postMessage({r,error:e.message});}
};
