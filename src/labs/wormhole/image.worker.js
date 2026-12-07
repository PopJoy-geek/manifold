import {directImage} from './optics.js';

let source;
self.onmessage=({data})=>{
  if(data.history){source=data;return;}
  try{
    const image=directImage(source.history,data.q,data.basis,source.a,source.alpha);
    self.postMessage({image});
  }catch(error){
    self.postMessage({image:null,error:error.message});
  }
};
