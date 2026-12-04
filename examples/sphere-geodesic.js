import { evaluateSpherePoint } from '../src/math/model.js';
import { solveGeodesic } from '../src/math/geodesic.js';

const radius = 2;
const initial = [1.05, 0.2, 0.25, 0.9]; // theta, phi, thetaDot, phiDot
const point = evaluateSpherePoint({ radius, theta: initial[0], phi: initial[1] });
const geodesic = solveGeodesic({ radius, initial, duration: 5, stepSize: 0.01 });

console.log(JSON.stringify({
  point,
  geodesic: {
    status: geodesic.status,
    message: geodesic.message,
    diagnostics: geodesic.diagnostics,
    first: geodesic.samples[0],
    last: geodesic.samples.at(-1),
  },
}, null, 2));
if (geodesic.status !== 'completed') process.exitCode = 1;
