import { assertRadius } from './validation.js';

export function gaussianCurvature(radius) {
  assertRadius(radius);
  return 1 / (radius * radius);
}
