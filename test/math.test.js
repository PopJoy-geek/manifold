import test from 'node:test';
import assert from 'node:assert/strict';
import { spherePosition, tangentBasis, tangentVelocity, wrapPhi } from '../src/math/sphere.js';
import { metricTensor, inverseMetric } from '../src/math/metric.js';
import { christoffelSymbols } from '../src/math/christoffel.js';
import { gaussianCurvature } from '../src/math/curvature.js';
import { innerProduct } from '../src/math/tensor.js';
import { evaluateSpherePoint } from '../src/math/model.js';
import { geodesicDerivative, rk4Step, solveGeodesic } from '../src/math/geodesic.js';
import { ChartBoundaryError, POLE_MARGIN } from '../src/math/validation.js';

const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const norm = (a) => Math.hypot(...a);
const distance = (a, b) => norm(a.map((value, i) => value - b[i]));
function near(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${actual} ≈ ${expected} (tolerance ${tolerance})`);
}

test('embedding respects z-up axes, poles, radius, and periodic azimuth', () => {
  assert.ok(distance(spherePosition(2, Math.PI / 2, 0), [2, 0, 0]) < 1e-14);
  assert.ok(distance(spherePosition(2, Math.PI / 2, Math.PI / 2), [0, 2, 0]) < 1e-14);
  assert.deepEqual(spherePosition(2, 0, 0), [0, 0, 2]);
  assert.ok(distance(spherePosition(2, Math.PI, 0), [0, 0, -2]) < 1e-14);
  for (const radius of [0.1, 1, 7]) {
    for (const theta of [0.1, 0.7, Math.PI / 2, 2.9]) {
      near(norm(spherePosition(radius, theta, -0.6)), radius);
      assert.ok(distance(spherePosition(radius, theta, -0.6), spherePosition(radius, theta, -0.6 + 8 * Math.PI)) < 1e-12);
    }
  }
  near(wrapPhi(-Math.PI / 2), 3 * Math.PI / 2);
  near(wrapPhi(8 * Math.PI), 0);
});

test('coordinate basis agrees with finite differences of the embedding', () => {
  const radius = 2.3;
  const theta = 0.83;
  const phi = 1.21;
  const h = 1e-5;
  const basis = tangentBasis(radius, theta, phi);
  const derivativeTheta = spherePosition(radius, theta + h, phi).map((v, i) => (v - spherePosition(radius, theta - h, phi)[i]) / (2 * h));
  const derivativePhi = spherePosition(radius, theta, phi + h).map((v, i) => (v - spherePosition(radius, theta, phi - h)[i]) / (2 * h));
  assert.ok(distance(basis[0], derivativeTheta) < 1e-9);
  assert.ok(distance(basis[1], derivativePhi) < 1e-9);
  const position = spherePosition(radius, theta, phi);
  basis.forEach((vector) => near(dot(position, vector), 0));
});

for (const radius of [0.25, 1, 3]) {
  test(`metric is the embedding Gram matrix; inverse identity; radius=${radius}`, () => {
    for (const theta of [0.15, 0.7, Math.PI / 2, 2.8]) {
      const basis = tangentBasis(radius, theta, 0.91);
      const metric = metricTensor(radius, theta);
      const inverse = inverseMetric(radius, theta);
      for (let i = 0; i < 2; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          near(metric[i][j], dot(basis[i], basis[j]));
          near(metric[i].reduce((sum, value, k) => sum + value * inverse[k][j], 0), Number(i === j));
        }
      }
      const velocity = [0.6, -0.8];
      near(innerProduct(metric, velocity, velocity), norm(tangentVelocity(radius, theta, 0.91, ...velocity)) ** 2);
      assert.ok(innerProduct(metric, velocity, velocity) > 0);
    }
  });
}

test('Christoffel components follow independently differentiated metric formula', () => {
  const h = 1e-5;
  for (const theta of [0.3, 1.2, Math.PI / 2, 2.7]) {
    const radius = 2.1;
    const inverse = inverseMetric(radius, theta);
    const plus = metricTensor(radius, theta + h);
    const minus = metricTensor(radius, theta - h);
    const dg = (direction, i, j) => direction === 0 ? (plus[i][j] - minus[i][j]) / (2 * h) : 0;
    const gamma = christoffelSymbols(theta);
    for (let k = 0; k < 2; k += 1) {
      for (let i = 0; i < 2; i += 1) {
        for (let j = 0; j < 2; j += 1) {
          let expected = 0;
          for (let l = 0; l < 2; l += 1) expected += 0.5 * inverse[k][l] * (dg(i, l, j) + dg(j, l, i) - dg(l, i, j));
          near(gamma[k][i][j], expected, 1e-8);
          near(gamma[k][i][j], gamma[k][j][i]);
        }
      }
    }
  }
});

test('Gaussian curvature agrees with Riemann tensor contraction and radius scaling', () => {
  for (const radius of [0.5, 1, 4]) {
    for (const theta of [0.4, 1.1, 2.4]) {
      const h = 1e-5;
      const gamma = christoffelSymbols(theta);
      // R^theta_phi_theta_phi = d_theta Gamma^theta_phi_phi
      //   + Gamma^theta_theta_m Gamma^m_phi_phi
      //   - Gamma^theta_phi_m Gamma^m_theta_phi (all phi derivatives vanish).
      let riemann = (christoffelSymbols(theta + h)[0][1][1] - christoffelSymbols(theta - h)[0][1][1]) / (2 * h);
      for (let m = 0; m < 2; m += 1) riemann += gamma[0][0][m] * gamma[m][1][1] - gamma[0][1][m] * gamma[m][0][1];
      const g = metricTensor(radius, theta);
      const calculatedK = g[0][0] * riemann / (g[0][0] * g[1][1]);
      near(gaussianCurvature(radius), calculatedK, 3e-8);
    }
    near(gaussianCurvature(2 * radius), gaussianCurvature(radius) / 4);
  }
});

test('derived model contains consistent values and no shared mutable arrays', () => {
  const input = { radius: 2, theta: 0.8, phi: 0.3 };
  const first = evaluateSpherePoint(input);
  near(norm(first.position), 2);
  near(first.gaussianCurvature, 0.25);
  near(first.metric[1][1], dot(first.basis[1], first.basis[1]));
  first.metric[0][0] = 999;
  near(evaluateSpherePoint(input).metric[0][0], 4);
});

test('geodesic acceleration is tangent-free in the ambient embedding', () => {
  const state = [1.1, 0.6, 0.3, -0.9];
  const [theta, phi, a, b] = state;
  const radius = 2;
  const derivative = geodesicDerivative(state);
  const basis = tangentBasis(radius, theta, phi);
  const position = spherePosition(radius, theta, phi);
  const xThetaPhi = [-radius * Math.cos(theta) * Math.sin(phi), radius * Math.cos(theta) * Math.cos(phi), 0];
  const xPhiPhi = [-position[0], -position[1], 0];
  const acceleration = position.map((value, i) => -value * a * a + 2 * xThetaPhi[i] * a * b + xPhiPhi[i] * b * b + basis[0][i] * derivative[2] + basis[1][i] * derivative[3]);
  const speedSquared = innerProduct(metricTensor(radius, theta), [a, b], [a, b]);
  assert.ok(distance(acceleration, position.map((v) => -speedSquared / radius ** 2 * v)) < 1e-12);
});

test('equator integrates through several azimuth wraps without discontinuities', () => {
  const initial = [Math.PI / 2, 6.2, 0, 1];
  const result = solveGeodesic({ radius: 2, initial, duration: 4 * Math.PI, stepSize: 0.01 });
  assert.equal(result.status, 'completed');
  const last = result.samples.at(-1);
  near(last.theta, Math.PI / 2);
  near(last.phi, initial[1] + 4 * Math.PI, 1e-11);
  near(last.speedSquared, 4);
  near(last.time, 4 * Math.PI);
  assert.ok(distance(last.position, result.samples[0].position) < 1e-10);
});

test('meridian is linear in theta before reaching a pole', () => {
  const result = solveGeodesic({ initial: [0.7, 0.3, 0.4, 0], duration: 2, stepSize: 0.03 });
  assert.equal(result.status, 'completed');
  near(result.samples.at(-1).theta, 1.5);
  near(result.samples.at(-1).phi, 0.3);
  near(result.samples.at(-1).thetaDot, 0.4);
  near(result.samples.at(-1).phiDot, 0);
});

// Independent analytic oracle: an affinely parameterized great circle in R³.
// Used only for validation; production trajectories are actually RK4 results.
function exactGreatCircle(radius, initial, time) {
  const position = spherePosition(radius, ...initial.slice(0, 2));
  const velocity = tangentVelocity(radius, ...initial);
  const speed = norm(velocity);
  if (speed === 0) return position;
  const angle = speed * time / radius;
  return position.map((value, i) => value * Math.cos(angle) + radius * velocity[i] / speed * Math.sin(angle));
}

test('general geodesic shows fourth-order RK4 convergence against a great circle', (context) => {
  const initial = [0.85, 0.37, 0.31, 0.82];
  const radius = 1.7;
  const duration = 1.6;
  const exact = exactGreatCircle(radius, initial, duration);
  const errors = [0.08, 0.04, 0.02].map((stepSize) => {
    const result = solveGeodesic({ radius, initial, duration, stepSize });
    assert.equal(result.status, 'completed');
    return distance(result.samples.at(-1).position, exact);
  });
  const ratios = [errors[0] / errors[1], errors[1] / errors[2]];
  context.diagnostic(JSON.stringify({ stepSizes: [0.08, 0.04, 0.02], positionErrors: errors, errorRatios: ratios }));
  ratios.forEach((ratio) => assert.ok(ratio > 13 && ratio < 19, `RK4 error ratio ${ratio} should approach 16`));
});

test('longer trajectory conserves speed, axial momentum, and great-circle plane', (context) => {
  const radius = 2.4;
  const initial = [1.05, 0.2, 0.25, 0.9];
  const result = solveGeodesic({ radius, initial, duration: 20, stepSize: 0.01 });
  assert.equal(result.status, 'completed');
  const x = result.samples[0].position;
  const v = result.samples[0].velocity;
  const planeNormal = [x[1] * v[2] - x[2] * v[1], x[2] * v[0] - x[0] * v[2], x[0] * v[1] - x[1] * v[0]];
  for (const point of result.samples) {
    near(norm(point.position), radius);
    near(dot(point.position, point.velocity), 0, 1e-12);
    near(dot(point.position, planeNormal), 0, 1e-7);
    assert.ok(distance(point.position, exactGreatCircle(radius, initial, point.time)) < 1e-7);
  }
  assert.ok(result.diagnostics.maxRelativeSpeedSquaredDrift < 1e-8);
  assert.ok(result.diagnostics.maxAbsoluteAngularMomentumDrift < 1e-8);
  context.diagnostic(JSON.stringify(result.diagnostics));
});

test('zero velocity is stationary, including zero requested duration', () => {
  const result = solveGeodesic({ initial: [0.7, -0.9, 0, 0], duration: 0.103, stepSize: 0.03 });
  assert.equal(result.status, 'completed');
  assert.equal(result.samples.length, 5);
  assert.equal(result.samples.at(-1).time, 0.103);
  result.samples.forEach((point) => assert.deepEqual(point.position, result.samples[0].position));
  near(result.diagnostics.maxRelativeSpeedSquaredDrift, 0);
  const zero = solveGeodesic({ initial: [0.7, 0, 0.2, 0.1], duration: 0 });
  assert.equal(zero.status, 'completed');
  assert.equal(zero.samples.length, 1);
});

test('radius rescales physical speed without changing the coordinate trajectory', () => {
  const options = { initial: [0.8, 0.2, 0.2, 0.7], duration: 0.3 };
  const unit = solveGeodesic({ ...options, radius: 1 }).samples.at(-1);
  const larger = solveGeodesic({ ...options, radius: 3 }).samples.at(-1);
  near(larger.theta, unit.theta);
  near(larger.phi, unit.phi);
  near(larger.speedSquared, 9 * unit.speedSquared);
  assert.ok(distance(larger.position, unit.position.map((v) => 3 * v)) < 1e-12);
});

test('pole approach returns a partial trajectory and explicit chart-boundary status', () => {
  for (const initial of [[0.2, 0, -1, 0], [Math.PI - 0.2, 0, 1, 0]]) {
    const result = solveGeodesic({ initial, duration: 1, stepSize: 0.01 });
    assert.equal(result.status, 'chart-boundary');
    assert.ok(result.diagnostics.integratedDuration < 0.2);
    assert.ok(result.samples.length > 1);
    result.samples.forEach((point) => {
      assert.ok(point.theta > POLE_MARGIN && point.theta < Math.PI - POLE_MARGIN);
      point.position.forEach((value) => assert.ok(Number.isFinite(value)));
    });
  }
  const leap = solveGeodesic({ initial: [0.2, 0, -1, 0], duration: 10, stepSize: 8 });
  assert.equal(leap.status, 'chart-boundary');
  assert.equal(leap.samples.length, 1);
});

test('RK4 substeps detect chart exits and callers cannot mutate the initial state', () => {
  assert.throws(() => rk4Step([0.1, 0, -1, 0], 0.3), ChartBoundaryError);
  const initial = Object.freeze([1, 0.2, 0.3, 0.4]);
  solveGeodesic({ initial, duration: 0.1 });
  assert.deepEqual(initial, [1, 0.2, 0.3, 0.4]);
});

test('step budget returns bounded samples and never claims completion', () => {
  const result = solveGeodesic({ initial: [1, 0, 0.1, 0.2], duration: 3, stepSize: 0.1, maxSteps: 2 });
  assert.equal(result.status, 'step-limit');
  assert.equal(result.samples.length, 3);
  near(result.diagnostics.integratedDuration, 0.2);
});

test('roundoff does not consume an extra step at an exact duration multiple', () => {
  for (const [duration, stepSize, maxSteps] of [[5, 0.01, 500], [0.9, 0.3, 3]]) {
    const result = solveGeodesic({ initial: [1, 0, 0, 0.1], duration, stepSize, maxSteps });
    assert.equal(result.status, 'completed');
    assert.equal(result.diagnostics.steps, maxSteps);
    assert.equal(result.samples.at(-1).time, duration);
  }
});

test('reject invalid numeric inputs and singular chart coordinates', () => {
  for (const radius of [0, -1, Infinity, NaN, 1e200, 1e-200]) {
    assert.throws(() => metricTensor(radius, 1), RangeError);
    assert.throws(() => gaussianCurvature(radius), RangeError);
  }
  for (const theta of [0, Math.PI, POLE_MARGIN / 2, Math.PI - POLE_MARGIN / 2, -1, NaN]) {
    assert.throws(() => inverseMetric(1, theta), RangeError);
    assert.throws(() => christoffelSymbols(theta), RangeError);
    assert.throws(() => solveGeodesic({ initial: [theta, 0, 0, 1] }), RangeError);
  }
  for (const options of [{ duration: -1 }, { stepSize: 0 }, { stepSize: Infinity }, { maxSteps: 0 }, { maxSteps: 1.5 }, { maxSteps: 100001 }]) {
    assert.throws(() => solveGeodesic({ initial: [1, 0, 0, 1], ...options }), RangeError);
  }
  assert.throws(() => solveGeodesic({ initial: [1, 0] }), TypeError);
  assert.throws(() => solveGeodesic({ initial: [1, Infinity, 0, 1] }), RangeError);
  assert.throws(() => innerProduct([[1, 0], [0, 1]], [NaN, 1], [1, 1]), RangeError);
  assert.throws(() => spherePosition(1, -1, 0), RangeError);
});
