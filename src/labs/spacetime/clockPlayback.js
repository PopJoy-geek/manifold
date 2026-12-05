// Both trajectories were integrated with laboratory elapsed time as their
// affine parameter. Use that same parameter even when drawing in S′.
function clockAt(clock, frames, role, fraction) {
  const samples = clock.samples;
  const elapsed = fraction * clock.coordinateSeconds;
  let end = 1;
  while (end < samples.length - 1 && samples[end].lambda < elapsed) end++;
  const a = samples[end - 1].lambda, b = samples[end].lambda;
  const weight = Math.max(0, Math.min(1, (elapsed - a) / (b - a)));
  const position = chart => {
    const points = frames[chart][role];
    if (fraction === 0) return points[0];
    if (fraction === 1) return points.at(-1);
    return points[end - 1].map((x, i) => x + weight * (points[end][i] - x));
  };
  // Proper time is linear in lab time on each of these inertial clock paths.
  return { end, cartesian: position('cartesian'), boosted: position('boosted'),
    properSeconds: fraction * clock.properSeconds };
}

export function clockSnapshot(state, fraction) {
  return { fraction, elapsed: fraction * state.experiment.moving.coordinateSeconds,
    moving: clockAt(state.experiment.moving, state.frames, 'moving', fraction),
    stationary: clockAt(state.experiment.stationary, state.frames, 'stationary', fraction) };
}
