import { inverseMatrix, matrixVectorMultiply } from './matrix.js';
import { assertFinite, assertFiniteArray, assertRadius, assertTheta } from './validation.js';
import { wrapPhi } from './sphere.js';
import { createChristoffelEngine } from './christoffelEngine.js';
import { stereographicPosition } from './stereographic.js';

const POLE_SINGULARITY_TOLERANCE = 1e-14;
const CHART_SINGULAR_MARGIN = 1e-6;

function finiteCoordinates([u, v]) {
  assertFinite(u, 'u');
  assertFinite(v, 'v');
  return [u, v];
}

function sphericalToSouth(radius, theta, phi) {
  assertRadius(radius);
  assertTheta(theta);
  assertFinite(phi, 'phi');
  if (theta === Math.PI) {
    throw new RangeError('The south pole has no finite coordinates in the south stereographic chart.');
  }
  const rho = theta === 0 ? 0 : radius * Math.tan(theta / 2);
  return [rho * Math.cos(phi), rho * Math.sin(phi)];
}

function southPosition(radius, u, v) {
  finiteCoordinates([u, v]);
  const scale = Math.max(radius, Math.abs(u), Math.abs(v));
  const a = radius / scale;
  const b = u / scale;
  const c = v / scale;
  const d = a * a + b * b + c * c;
  return [
    radius * 2 * a * b / d,
    radius * 2 * a * c / d,
    radius * (a * a - b * b - c * c) / d,
  ];
}

function southSpherical(radius, u, v) {
  finiteCoordinates([u, v]);
  const scale = Math.max(radius, Math.abs(u), Math.abs(v));
  const rho = Math.hypot(u, v);
  return {
    theta: 2 * Math.atan2(rho / scale, radius / scale),
    phi: u === 0 && v === 0 ? 0 : wrapPhi(Math.atan2(v, u)),
    azimuthDefined: u !== 0 || v !== 0,
  };
}

function stereographicMetric(radius, u, v) {
  finiteCoordinates([u, v]);
  const scale = Math.max(radius, Math.abs(u), Math.abs(v));
  const a = radius / scale;
  const d = a * a + (u / scale) ** 2 + (v / scale) ** 2;
  const lambda = 2 * a * a / d;
  const factor = lambda * lambda;
  if (!Number.isFinite(factor) || factor === 0) {
    throw new RangeError('Stereographic metric is outside floating-point range.');
  }
  return [[factor, 0], [0, factor]];
}

function stereographicMetricDerivative(radius, coordinates) {
  const [u, v] = finiteCoordinates(coordinates);
  const scale = Math.max(radius, Math.abs(u), Math.abs(v));
  const a = radius / scale;
  const b = u / scale;
  const c = v / scale;
  const d = a * a + b * b + c * c;
  const metric = stereographicMetric(radius, u, v);
  // g = lambda^2 I and d_i log(lambda) = -2 q_i / D.
  const logarithmic = [
    -2 * b / (scale * d),
    -2 * c / (scale * d),
  ];
  return logarithmic.map((coordinateDerivative) =>
    metric.map((row) => row.map((value) => 2 * coordinateDerivative * value)));
}

function makeStereographicChart(radius, id, projectionPole) {
  const north = projectionPole === 'north';
  function fromSpherical(theta, phi) {
    if (north && theta <= CHART_SINGULAR_MARGIN) {
      throw new RangeError('The north pole is singular in this stereographic chart.');
    }
    if (!north && theta >= Math.PI - CHART_SINGULAR_MARGIN) {
      throw new RangeError('The south pole is singular in this stereographic chart.');
    }
    return north
      ? [
        radius * (Math.cos(phi) / Math.tan(theta / 2)),
        radius * (Math.sin(phi) / Math.tan(theta / 2)),
      ]
      : sphericalToSouth(radius, theta, phi);
  }
  function fromPosition(position) {
    assertFiniteArray(position, 3, 'position');
    const length = Math.hypot(...position);
    if (Math.abs(length - radius) > 1e-7 * Math.max(1, radius)) {
      throw new RangeError(`position must lie on the sphere of radius ${radius}.`);
    }
    const normalized = position.map((value) => value * radius / length);
    const denominator = north ? radius - normalized[2] : radius + normalized[2];
    if (Math.abs(denominator) <= POLE_SINGULARITY_TOLERANCE * radius) {
      throw new RangeError(`The ${projectionPole} pole is singular in this stereographic chart.`);
    }
    return [radius * normalized[0] / denominator, radius * normalized[1] / denominator];
  }
  function toPosition(coordinates) {
    const [u, v] = finiteCoordinates(coordinates);
    return north ? stereographicPosition(radius, u, v) : southPosition(radius, u, v);
  }
  function toSpherical(coordinates) {
    const [u, v] = finiteCoordinates(coordinates);
    if (north) {
      const scale = Math.max(radius, Math.abs(u), Math.abs(v));
      return {
        theta: 2 * Math.atan2(radius / scale, Math.hypot(u / scale, v / scale)),
        phi: u === 0 && v === 0 ? 0 : wrapPhi(Math.atan2(v, u)),
        azimuthDefined: u !== 0 || v !== 0,
      };
    }
    return southSpherical(radius, u, v);
  }
  function basis(coordinates) {
    const h = 1e-6 * Math.max(1, ...coordinates.map(Math.abs));
    return [0, 1].map((direction) => {
      const plus = [...coordinates];
      const minus = [...coordinates];
      plus[direction] += h;
      minus[direction] -= h;
      const a = toPosition(plus);
      const b = toPosition(minus);
      return a.map((value, i) => (value - b[i]) / (2 * h));
    });
  }
  function tangentComponents(coordinates, ambientVector) {
    assertFiniteArray(ambientVector, 3, 'ambient vector');
    const frame = basis(coordinates);
    const metric = stereographicMetric(radius, ...coordinates);
    const covector = frame.map((axis) =>
      axis.reduce((sum, value, i) => sum + value * ambientVector[i], 0));
    return matrixVectorMultiply(inverseMatrix(metric), covector);
  }
  function ambientVector(coordinates, components) {
    assertFiniteArray(components, 2, 'chart vector');
    const frame = basis(coordinates);
    return Array.from({ length: 3 }, (_, i) =>
      frame[0][i] * components[0] + frame[1][i] * components[1]);
  }
  const metric = (coordinates) => stereographicMetric(radius, ...coordinates);
  const christoffel = createChristoffelEngine(metric, {
    derivativeAt: (coordinates) => stereographicMetricDerivative(radius, coordinates),
  });
  return Object.freeze({
    id,
    projectionPole,
    singularPole: projectionPole,
    radius,
    fromSpherical: (point) => fromSpherical(point.theta, point.phi),
    fromPosition,
    toPosition,
    toSpherical,
    basis,
    metric,
    christoffel,
    tangentComponents,
    ambientVector,
  });
}

export function createSphereAtlas(radius) {
  assertRadius(radius);
  const north = makeStereographicChart(radius, 'stereographic-north', 'north');
  const south = makeStereographicChart(radius, 'stereographic-south', 'south');
  const charts = Object.freeze({ north, south });
  function chart(chartId) {
    const result = charts[chartId];
    if (!result) throw new RangeError(`Unknown sphere chart: ${chartId}`);
    return result;
  }
  function chartIdForPosition(position) {
    assertFiniteArray(position, 3, 'position');
    return position[2] >= 0 ? 'south' : 'north';
  }
  function transition(fromId, toId, oldCoordinates) {
    const source = chart(fromId);
    const target = chart(toId);
    if (source === target) {
      return { coordinates: [...oldCoordinates], jacobian: [[1, 0], [0, 1]] };
    }
    finiteCoordinates(oldCoordinates);
    const radiusSquared = radius * radius;
    const squaredNorm = oldCoordinates.reduce((sum, value) => sum + value * value, 0);
    if (squaredNorm <= POLE_SINGULARITY_TOLERANCE * radiusSquared) {
      throw new RangeError('The two sphere charts do not overlap at this coordinate point.');
    }
    // Both stereographic inversions have the same radial form:
    // q_target = R^2 q_source / |q_source|^2.
    const scale = radiusSquared / squaredNorm;
    const coordinates = oldCoordinates.map((value) => scale * value);
    const normFourth = squaredNorm * squaredNorm;
    const jacobian = [0, 1].map((i) => [0, 1].map((j) =>
      radiusSquared * Number(i === j) / squaredNorm
        - 2 * radiusSquared * oldCoordinates[i] * oldCoordinates[j] / normFourth));
    return { coordinates, jacobian };
  }
  return Object.freeze({
    radius,
    charts,
    chart,
    chartIdForPosition,
    transition,
    transitionVector: (fromId, toId, oldCoordinates, vector) => {
      const crossing = transition(fromId, toId, oldCoordinates);
      return { coordinates: crossing.coordinates, vector: matrixVectorMultiply(crossing.jacobian, vector), jacobian: crossing.jacobian };
    },
  });
}
