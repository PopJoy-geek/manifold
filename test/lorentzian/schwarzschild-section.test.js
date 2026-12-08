import test from 'node:test';
import assert from 'node:assert/strict';
import { spatialSection } from '../../src/labs/schwarzschild/spatialSection.js';
import { compute, defaults } from '../../src/labs/schwarzschild/session.js';

test('embedded section reproduces radial proper distance and azimuthal arc length', () => {
  for (const m of [.5, 1.5]) {
    const { project } = spatialSection(compute({ ...defaults, m }));
    const r = 5*m, h = 1e-5;
    const distance = (a,b) => Math.hypot(...a.map((x,i) => x-b[i]));
    const p = (r,phi) => project([0,r,Math.PI/2,phi]);
    assert.ok(Math.abs(distance(p(r+h,.6),p(r-h,.6))/(2*h)-1/Math.sqrt(1-2*m/r)) < 1e-8);
    assert.ok(Math.abs(distance(p(r,.6+h),p(r,.6-h))/(2*h)-r) < 1e-8);
  }
});

test('off-equator radial events lie on a meridional section through their actual direction', () => {
  const theta = .73, state = compute({ ...defaults, theta, phi: .32 });
  const { project, tracks } = spatialSection(state);
  const [x,,z] = project(state.selectedEvent.sample.event.q);
  assert.ok(Math.abs(Math.atan2(z,x) - (theta - Math.PI/2)) < 1e-12);
  assert.equal(tracks.length,0);
});
