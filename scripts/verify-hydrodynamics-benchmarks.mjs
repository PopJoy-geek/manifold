import {readFileSync} from 'node:fs';
import {planarWaveDG} from '../src/math/hydrodynamics/dgsem.js';
const reference=JSON.parse(readFileSync(new URL('../src/data/hydrodynamics/convergence.json',import.meta.url)))['2'];
const meshes=(process.argv[2]??'4,8,16').split(',').map(Number),sOE=Number(process.argv[3]??0);
let previous;
for(const mesh of meshes){
 const start=performance.now(),v=planarWaveDG({mesh,sOE}),paper=reference.find(row=>row.mesh===mesh&&row.sOE===sOE);
 const order=previous?v.error.map((x,k)=>Math.log(previous.error[k]/x)/Math.log(mesh/previous.mesh)):null;
 console.log(JSON.stringify({...v,order,paperErrors:paper?.error??null,seconds:(performance.now()-start)/1000}));
 previous=v;
}
