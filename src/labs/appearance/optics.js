// Lengths in M. Every Schwarzschild null ray lies in a plane through the centre.
import { criticalImpact } from '../spacetime/experiments/blackHole.js';
import { lapseSquared } from '../../math/lorentzian/spacetimes/schwarzschild.js';

export const radii = Object.freeze({ horizon: 2, photon: 3, isco: 6, critical: criticalImpact(1) });
export const maxAngle = 5 * Math.PI;
export const columns = 1536;
export const rows = 640;
export const maxImpact = distance => distance / Math.sqrt(lapseSquared(distance, 1));
export const shadowAngle = distance => Math.asin(radii.critical / maxImpact(distance));

const acceleration = u => 3 * u * u - u;

// Integrate u = M/r in orbital angle. The derivative reverses continuously at
// pericentre, so the same RK4 step works on both legs of a scattered ray.
export function integrateRay(impact, distance, count = rows, record) {
  if (impact === 0) return { end: 0, captured: true, truncated: false };
  let u = 1 / distance;
  let slope = Math.sqrt(Math.max(0, 1 / impact ** 2 - u ** 2 * (1 - 2 * u)));
  const step = maxAngle / (count - 1);
  let end = maxAngle;
  let finished = false;
  // Subtract |dr*| before integrating dt. The residual stays finite at
  // the horizon, at pericentre and on the outgoing leg towards infinity.
  const delayRate = p => impact / (1 + impact*Math.abs(p));
  let residual = 0;
  let captured = impact < radii.critical; // Classification if the winding budget expires.
  for (let i = 0; i < count; i++) {
    record?.(i, u, slope, residual);
    if (finished || i === count - 1) continue;

    const a1 = acceleration(u);
    const slope2 = slope + step * a1 / 2;
    const a2 = acceleration(u + step * slope / 2);
    const slope3 = slope + step * a2 / 2;
    const a3 = acceleration(u + step * slope2 / 2);
    const slope4 = slope + step * a3;
    const a4 = acceleration(u + step * slope3);
    const next = u + step * (slope + 2 * slope2 + 2 * slope3 + slope4) / 6;
    residual += step*(delayRate(slope)+2*delayRate(slope2)+2*delayRate(slope3)+delayRate(slope4))/6;
    slope += step * (a1 + 2 * a2 + 2 * a3 + a4) / 6;

    if (next <= 0 || next >= 1 / radii.horizon) {
      captured = next >= 1 / radii.horizon;
      const limit = captured ? 1 / radii.horizon : 0;
      end = step * (i + (limit - u) / (next - u));
      u = limit;
      finished = true;
      if (!record) break;
    } else {
      u = next;
    }
  }
  return { end, captured, truncated: !finished };
}

// Separate the two ray families at the critical impact. Quadratic spacing
// resolves logarithmic winding without interpolating across the separatrix.
export function transferTable(distance, timed=false) {
  const stride=timed?4:1;
  const values = new Float32Array(stride*columns * (rows + 1));
  const half = columns / 2;
  const critical = radii.critical;
  const upper = maxImpact(distance);
  for (let x = 0; x < columns; x++) {
    const inside = x < half;
    const z = inside ? (half - x - .5) / half : (x - half + .5) / half;
    const impact = critical + (inside ? -critical : upper - critical) * z * z;
    const ray = integrateRay(impact, distance, rows, (y, u, p, extra) => {
      const index=stride*(y*columns+x);values[index]=u;
      if(timed){values[index+1]=p;values[index+2]=extra;}
    });
    values[stride*(rows * columns + x)] = ray.captured ? -ray.end : ray.end;
  }
  return values;
}
