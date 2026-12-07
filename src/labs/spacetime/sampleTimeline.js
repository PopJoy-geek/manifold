// Locate the accepted integration event closest to the requested affine or proper time.
export function nearestSampleIndex(samples, fraction) {
  const target = fraction * samples.at(-1).lambda;
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (samples[mid].lambda < target) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && target - samples[lo - 1].lambda < samples[lo].lambda - target ? lo - 1 : lo;
}
