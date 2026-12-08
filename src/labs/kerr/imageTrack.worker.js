import {imageOfEvent} from './launchImage.js';

let samples=[],generation=0,priority=0;
self.onmessage=({data})=>{
  if(data.samples)samples=data.samples;
  priority=data.index??0;
  if(!data.camera)return;
  const token=++generation;
  projectTrack(data.camera,data.id,token);
};
async function projectTrack(camera,id,token){
  const solved=new Map(),stride=Math.max(1,Math.ceil(samples.length/72));
  const order=[];
  for(let i=0;i<samples.length;i+=stride)order.push(i);
  if(samples.length)order.push(samples.length-1);
  for(let i=0;i<samples.length;i++)order.push(i);
  let cursor=0;
  while(cursor<order.length && token===generation){
    const batch=[],start=performance.now();
    function project(index){
      if(solved.has(index) || !samples[index])return;
      const nearby=solved.get(index-1)??solved.get(Math.floor(index/stride)*stride)??solved.get(index-stride);
      const image=imageOfEvent(camera,samples[index],nearby);
      solved.set(index,image);batch.push([index,image]);
    }
    project(priority);
    do{project(order[cursor++]);}while(cursor<order.length && performance.now()-start<12);
    if(batch.length)postMessage({id,batch});
    if(cursor<order.length)await new Promise(resolve=>setTimeout(resolve,0));
  }
}
