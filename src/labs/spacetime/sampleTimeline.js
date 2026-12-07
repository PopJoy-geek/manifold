// Locate the accepted integration event closest to the requested affine or proper time.
export function nearestSampleIndex(samples, fraction) {
  return nearestValueIndex(samples, fraction * samples.at(-1).lambda, sample => sample.lambda);
}

export function nearestValueIndex(samples, target, value) {
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (value(samples[mid]) < target) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && target - value(samples[lo - 1]) < value(samples[lo]) - target ? lo - 1 : lo;
}
