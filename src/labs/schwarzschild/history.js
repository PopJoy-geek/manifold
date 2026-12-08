import { changeChart, classifyTangent } from '../../math/lorentzian/index.js';
import { withinInterval } from '../spacetime/views/worldlines.js';
import { unwrap } from '../../math/lorentzian/results.js';
import { integrationFloor } from '../../math/lorentzian/spacetimes/schwarzschild.js';

function transform(rt, sample, target) {
  const tangent = { baseEvent: sample.event, components: sample.u };
  const moved = unwrap(changeChart(rt,sample.event,[tangent],target));
  const point={ ...sample, event: moved.event, u: moved.vectorList[0].components };
  if (sample.causal) {
    point.causal=unwrap(classifyTangent(rt.inChart(target),point.event,moved.vectorList[0],{
      expectedClass:sample.causal.kind,tolerances:{model:1e-7}
    }));
    point.normSquared=point.causal.normSquared;
  }
  return point;
}

// View caches retain the source samples, affine parameter and worldline identity.
// The static view ends at its safe display boundary even when EF history continues.
function lineInChart(line, target) {
  if (line.runtime.chartId === target) return line;
  const rt = line.runtime, segments = [];
  let clipped = false;
  for (const seg of line.segments) {
    const samples = [];
    for (const sample of seg.samples) {
      if (target === 'static' && sample.event.q[1] < integrationFloor(rt.parameters.m)) { clipped = true; break; }
      samples.push(transform(rt,sample,target));
    }
    if (samples.length) {
      const dense = seg.dense.slice(0,samples.length-1).map(piece => ({
        at: lambda => transform(rt,piece.at(lambda),target)
      }));
      segments.push({ ...seg,chartId:target,samples,dense,monotonicTime:target==='static' || samples.every((s,i)=>!i || s.event.q[0]>samples[i-1].event.q[0]) });
    }
    if (clipped) break;
  }
  return { ...line, runtime:rt.inChart(target), segments, clipped };
}
export function switchChart(s, target) {
  if (s.chartId === target) return;
  const ref=s.selectedEvent, rt=s.runtime;
  const sample=transform(rt,ref.sample,target);
  const view=s.chartViews.get(target) ?? Object.fromEntries(Object.entries(s.history).map(([id,line])=>[id,lineInChart(line,target)]).filter(([,line])=>line.segments.length));
  const line=view[ref.id], seg=line?.segments[ref.segment];
  if (!seg || sample.lambda>seg.samples.at(-1).lambda) throw new Error('此事件超出静态图安全范围 / Event outside safe static view.');
  s.chartViews.set(target,view);
  Object.assign(s,{chartId:target,runtime:rt.inChart(target),worldlinesById:view,
    selectedEvent:{...ref,sample:seg.samples.find(p=>p.lambda===sample.lambda) ?? sample}});
  s.axisLabels=[target==='static'?'t':'v','r','θ (rad)','φ (rad)'];
  if (target==='ingoing-ef' && s.viewMode==='slice') s.viewMode='diagram';
}

// T = v-r increases along every future causal curve (including v=constant rays).
// This scalar synchronizes different worldlines. It is independent of which
// chart is displayed and does not change the integration parameter.
export function historyTime(event,m) {
  const [time,r]=event.q;
  return event.chartId==='ingoing-ef' ? time-r : time+2*m*Math.log((r-2*m)/(2*m));
}
export function atHistoryTime(line,time) {
  const m=line.runtime.parameters.m;
  for (const [segment,seg] of line.segments.entries()) {
    for (const [i,a] of seg.samples.entries()) {
      const start=historyTime(a.event,m), b=seg.samples[i+1];
      if (Math.abs(time-start)<=8*Number.EPSILON*Math.max(1,Math.abs(time))) return {id:line.id,segment,sample:a};
      if (!b || time<start || time>=historyTime(b.event,m)) continue;
      let lo=0,hi=1;
      for (let j=0;j<44;j++) {
        const mid=(lo+hi)/2;
        const p=seg.dense[i].at(a.lambda+mid*(b.lambda-a.lambda));
        if (historyTime(p.event,m)<time) lo=mid; else hi=mid;
      }
      const sample=withinInterval(line,segment,i,(lo+hi)/2);
      return sample ? {id:line.id,segment,sample} : null;
    }
  }
  return null;
}
