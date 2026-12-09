import { schwarzschildRuntime } from '../../math/lorentzian/spacetimes/schwarzschild.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { staticClock } from '../spacetime/experiments/staticClocks.js';
import { exteriorTrajectory } from '../spacetime/experiments/schwarzschildGeodesics.js';
import { blackHoleExperiment, integrateEF } from '../spacetime/experiments/blackHole.js';
import { switchChart } from './history.js';
import { sampleRefs } from '../spacetime/timeNavigation.js';

import {blackHoleMass} from './massState.js';

export const defaults = { experiment: 'clocks', m: 1, r: 6, rB: 10, t: 0, theta: Math.PI / 2, phi: 0,
  duration: 3, impact: 6, perturb: 0, direction: -1, ur: -.15, uphi: .055 };
export const advanced = id => ['horizon','radial-ef','photon','bending'].includes(id);
export function preset(id,m) {
  const settings = { horizon:{r:4*m,duration:5*m}, 'radial-ef':{r:3*m,duration:3*m,direction:-1},
    photon:{r:3*m,duration:12*m,perturb:0}, bending:{r:30*m,duration:70*m,impact:6} };
  return settings[id] ?? {};
}
let runRevision=0;
export function compute(spec, previousRuntime, { nativeChart = false, maxSteps } = {}) {
  const start = performance.now(), model = previousRuntime?.parameters.m === spec.m && previousRuntime.lengthUnitMeters===blackHoleMass.lengthUnitMeters ? previousRuntime : unwrap(schwarzschildRuntime(spec.m,blackHoleMass.lengthUnitMeters));
  const rt = model.inChart(advanced(spec.experiment) ? 'ingoing-ef' : 'static');
  const initial = [spec.t, spec.r, spec.experiment === 'particle' ? Math.PI / 2 : spec.theta, spec.phi];
  const lines = advanced(spec.experiment) ? [blackHoleExperiment(rt,spec)] : spec.experiment === 'clocks' ?
    [staticClock(rt, 'A', spec.r, spec.duration, initial), staticClock(rt, 'B', spec.rB, spec.duration, initial)] :
    [exteriorTrajectory(rt, { ...spec, role: spec.experiment, initial, maxSteps })];
  if (lines.length === 2) lines[1].color = '#ffca7c';
  const history=Object.fromEntries(lines.map(l=>[l.id,l]));
  const state={ spec:{...spec},runtime:rt,modelRevision:rt.modelRevision,runRevision:++runRevision,chartId:rt.chartId,
    history,emissions:0,chartViews:new Map([[rt.chartId,history]]),worldlinesById:history,
    selectedWorldlineId:lines[0].id,selectedEvent:sampleRefs(lines[0])[0],elapsedMs:performance.now()-start,
    axisLabels:[rt.chartId==='static'?'t':'v','r','θ (rad)','φ (rad)'] };
  if (!nativeChart && ['horizon','photon','bending'].includes(spec.experiment) && state.selectedEvent.sample.event.q[1]>=2.2*spec.m) switchChart(state,'static');
  return state;
}

// Append from the last accepted event and its actual four-vector, even when
// the prefix was originally computed in the exterior chart.
export function continueEF(s,duration) {
  if(s.chartId!=='ingoing-ef') throw new Error('Select ingoing EF coordinates.');
  const line=s.worldlinesById[s.selectedWorldlineId];
  if(line.role==='observer') throw new Error('A supported clock is not a geodesic.');
  const last=line.segments.at(-1).samples.at(-1);
  if(line.termination.details?.boundaryId==='singularity-safety-limit') throw new Error('已到达数值截止 / Numerical cutoff reached.');
  const tail=integrateEF(s.runtime,{event:last.event,u:last.u,role:line.role,id:line.id,name:line.name,
    start:last.lambda,tau:last.properTime,duration});
  if(tail.segments[0].samples.length<2) throw new Error(tail.error?.message ?? tail.termination.reason);
  const combined={ ...line,extended:true,termination:tail.termination,integrationStatus:tail.integrationStatus,error:tail.error,
    coveredRange:[line.segments[0].samples[0].lambda,tail.coveredRange[1]],segments:[...line.segments,...tail.segments],
    warnings:[...line.warnings,...tail.warnings],energyDrift:Math.max(line.energyDrift,tail.energyDrift+Math.abs(tail.first.E-line.first.E)),
    momentumDrift:Math.max(line.momentumDrift,tail.momentumDrift+Math.abs(tail.first.L-line.first.L)) };
  s.history={...s.history,[line.id]:combined};s.worldlinesById={...s.worldlinesById,[line.id]:combined};
  s.chartViews=new Map([[s.chartId,s.worldlinesById]]);s.runRevision=++runRevision;
}
// Launch both future radial null directions at the selected physical event.
export function emitLight(s) {
  if(s.chartId!=='ingoing-ef') throw new Error('Select ingoing EF coordinates.');
  const event=s.selectedEvent.sample.event, m=s.runtime.parameters.m;
  const f=1-2*m/event.q[1];
  const emission=1+(s.emissions ?? 0), rays={};
  for(const [suffix,u] of [['in',[0,-1,0,0]],['out',[1,f/2,0,0]]]){
    const id='γ'+emission+'-'+suffix;
    rays[id]=integrateEF(s.runtime,{event,u,role:'light',id,name:id,duration:Math.min(s.spec.duration,4*m)});
    rays[id].color=suffix==='in'?'#6ecac8':'#d29fed';
  }
  s.emissions=emission;
  s.history={...s.history,...rays};
  s.worldlinesById={...s.worldlinesById,...rays};
  s.chartViews=new Map([[s.chartId,s.worldlinesById]]);
}
export function createSession() {
  return { ...compute(defaults), savedExperiments:new Map(), viewMode: 'slice', projectionAxes: [1, 3], fixed: [0, 0, 0, 0],
    visible: {}, filter: 'projection', slice: { axis: 0 }, observer: 'stationary', coneSettings: false,
    axisLabels: ['t', 'r', 'θ (rad)', 'φ (rad)'], showClockMarkers: true, si: false };
}
