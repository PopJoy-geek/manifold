import { signedProduct } from '../../../math/lorentzian/index.js';
import { unwrap } from '../../../math/lorentzian/results.js';
import { viewAxes } from '../navigatorStore.js';
import { atTime } from '../timeNavigation.js';
import { projectSegments } from './picking.js';
import { coordinateSlice, intersectSlice, sliceGeometry } from './slice.js';
import { coneSection, observerInChart } from './lightCone.js';

export const axisNames = ['ct', 'x', 'y', 'z'];
export const colors = { observer: '#76c8ff', particle: '#ffca7c', light: '#f8f59a', future: '#61d5c0', past: '#bc9be9', grid: '#334251', axis: '#93a5b8', selected: '#ffffff' };
export function buildScene(s, section) {
  const { axes, hiddenAxes } = viewAxes(s);
  const slice = s.viewMode === 'slice';
  const event = s.selectedEvent?.sample.event, anchor = event ?? s.runtime.event([0, 0, 0, 0]);
  const points = section?.project ?? (q => axes.map(k => q[k]));
  const shapes = [], pickIndex = [], labels = [], intersections = [], omittedRanges = [];
  const lines = Object.values(s.worldlinesById);
  const extent = section?.extent ?? Math.max(2, ...lines.flatMap(l => l.segments.flatMap(seg => [seg.samples[0], seg.samples.at(-1)].flatMap(v => v.event.q.map(Math.abs)))));
  const gridStep = 10 ** Math.floor(Math.log10(extent)) * (extent / 10 ** Math.floor(Math.log10(extent)) > 5 ? 2 : 1);
  const radius = Math.ceil(extent / gridStep) * gridStep;
  const shape = (coords, color, style = 'solid', kind = 'line') => shapes.push({ coords, color, style, kind });
  const geometry = slice ? sliceGeometry(s.runtime, anchor, [0, 1, 2, 3].map(k => Number(k === s.slice.axis))) : null;
  if (slice && !geometry.spacelike) return { axes, hiddenAxes, shapes, labels, pickIndex, geometry, extent, intersections, omittedRanges };
  if (section) {
    shapes.push(...section.shapes);
    labels.push(...section.labels);
  } else {
    for (let v = -radius; v <= radius; v += gridStep) {
      if (axes.length === 2) {
        shape([[v, -radius], [v, radius]], colors.grid); shape([[-radius, v], [radius, v]], colors.grid);
      } else {
        shape([[v, 0, -radius], [v, 0, radius]], colors.grid); shape([[-radius, 0, v], [radius, 0, v]], colors.grid);
      }
    }
    for (const [i, k] of axes.entries()) {
      const a = axes.map(() => 0), b = [...a]; a[i] = -radius; b[i] = radius;
      shape([a, b], colors.axis); labels.push({ coords: b, text: s.axisLabels?.[k] ?? axisNames[k] + ' (ls)' });
    }
  }
  const fixed = s.filter === 'fixed' ? Object.fromEntries(hiddenAxes.map(k => [k, s.fixed[k]])) : {};
  for (const line of lines) {
    if (s.visible[line.id] === false) continue;
    const color = line.color ?? colors[line.role];
    if (slice) {
      const monotonic = line.segments.every(segment => segment.monotonicTime);
      const hits = monotonic ? { events: [atTime(line, s.coordinateTimeCursor)].filter(Boolean), coincidentRanges: [], unresolved: [] }
        : intersectSlice(line, coordinateSlice(0, s.coordinateTimeCursor));
      intersections.push({ id: line.id, ...hits });
      for (const ref of hits.events) {
        const coords = points(ref.sample.event.q);
        shape([coords], color, 'solid', 'point'); pickIndex.push([{ ...ref, line, coords }]);
        labels.push({ coords, text: line.name });
      }
    } else {
      if (s.showClockMarkers && line.role === 'observer') {
        const marker = atTime(line, s.coordinateTimeCursor);
        if (marker) shape([points(marker.sample.event.q)], color, 'solid', 'point');
      }
      const p = projectSegments(line, { axes, fixed, chartId: s.runtime.chartId });
      pickIndex.push(...p.pickIndex); omittedRanges.push(...p.omittedRanges);
      for (const run of p.primitives) {
        shape(run.map(v => v.coords), color, line.role === 'light' ? 'dash' : 'solid', run.length === 1 ? 'point' : 'line');
        // Mark progression only on actual worldlines, never on a cone generator or grid axis.
        if(!section && axes.length===2 && run.length>1)shapes.at(-1).direction=true;
        const end = run.at(-1);
        if (end?.sample === line.segments.at(-1).samples.at(-1)) labels.push({ coords: end.coords, text: line.name + (line.integrationStatus === 'completed' ? '' : ' ⊣') });
        if (line.segments[run[0].segment].corner) shape([run[0].coords], color, 'solid', 'point');
      }
    }
  }
  let observer, observerError, cone;
  if (event) {
    const center = points(event.q);
    const shown = slice ? Math.abs(event.q[0] - s.coordinateTimeCursor) < 1e-8 : Object.entries(fixed).every(([k, v]) => Math.abs(event.q[k] - v) < 1e-8);
    if (shown) shape([center], colors.selected, 'solid', 'selected');
    try {
      let vector = s.observer === 'chart-reference' ? s.runtime.chart.futureTimelikeAt(event.q,s.runtime.parameters) : [1, s.observer === 'boosted' ? s.observerBeta : 0, 0, 0];
      const canonical = s.canonical ?? s, sourceEvent = canonical.selectedEvent.sample.event;
      if (s.observer.startsWith('line:')) {
        const source = canonical.worldlinesById[s.observer.slice(5)];
        const ref = source?.id === s.selectedWorldlineId ? canonical.selectedEvent : source && atTime(source, sourceEvent.q[0]);
        if (!ref) throw new Error('Observer velocity unavailable at this coordinate time.');
        vector = ref.sample.u;
      }
      observer = observerInChart(canonical.runtime, sourceEvent, vector, s.runtime.chartId);
      const tangent = { baseEvent: event, components: s.selectedEvent.sample.u };
      observer.measured = ['U', 'e1', 'e2', 'e3'].map((key, i) =>
        (i === 0 ? -1 : 1) * unwrap(signedProduct(s.runtime, event, observer.frame[key], tangent)));
      if (!slice && shown && s.coneSettings) {
        const spatial = axes.filter(k => k !== 0);
        cone = coneSection(s.runtime, event, observer.frame, spatial);
        const tip = (v, scale) => points(event.q.map((q, k) => q + scale * v[k]));
        const length = extent * .42;
        cone.rings.forEach((ring, index) => {
          const color = index ? colors.past : colors.future, style = index ? 'dash' : 'solid';
          const ends = ring.map(g => tip(g.components, length / Math.abs(g.components[0])));
          if (axes.length === 3) shape([...ends, ends[0]], color, style);
          else shape([center, ...ends, center], color, style, 'area');
          ends.forEach((e, i) => { if (i % 4 === 0 || axes.length === 2) shape([center, e], color, style); });
        });
        const U = observer.frame.U.components, end = tip(U, length * .78 / U[0]);
        shape([center, end], colors.observer); labels.push({ coords: end, text: 'U' });
      }
    } catch (error) { observerError = error.message; }
  }
  return { axes, hiddenAxes, shapes, pickIndex, labels, extent, fitSection: Boolean(section), gridStep, observer, observerError, cone, geometry, intersections, omittedRanges };
}
