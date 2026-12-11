import assert from 'node:assert/strict';
import {presets} from '../src/math/hydrodynamics/presets.js';
import {simulation} from '../src/math/hydrodynamics/simulation.js';
const grid=Number(process.argv[2]??12);
for(const c of presets){
 const ny=c.id==='jet'?3*grid:c.id==='michel'?Math.max(4,Math.round(grid/4)):c.parameters.bubble?Math.max(4,Math.round(grid*90/325)):grid;
 const run=simulation(c,grid,ny),start=performance.now();
 while(run.time<c.finalTime)run.step();
 const {P,...frame}=run.snapshot();
 assert.equal(frame.t,c.finalTime);assert.ok(frame.stats.pMin>0&&frame.stats.rhoMin>0&&frame.stats.margin>0&&frame.stats.maxV<1);
 assert.ok(P.flat().every(Number.isFinite));
 console.log(JSON.stringify({id:c.id,...frame,seconds:(performance.now()-start)/1000}));
}
