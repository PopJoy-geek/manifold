import {simulation} from '../../math/hydrodynamics/simulation.js';
let run;
self.onmessage=({data})=>{
  try{
    if(data.type==='init')run=simulation(data.preset,data.nx,data.ny);
    else if(data.type==='advance'){
      for(let i=0;i<data.count && run.time<data.target;i++)run.step(data.target);
    }
    self.postMessage({frame:run.snapshot()});
  }catch(error){self.postMessage({error:error.message});}
};
