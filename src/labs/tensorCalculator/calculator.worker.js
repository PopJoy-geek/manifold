import {compare} from './comparisons.js';
import {calculate,derivativeTrace} from './derivation.js';
self.onmessage=({data})=>{
  try{postMessage({value:data.lesson!==undefined?compare(data.lesson):data.stage?derivativeTrace(data.config,data.stage,data.indices):calculate(data.config)});}
  catch(e){postMessage({error:e.message});}
};
