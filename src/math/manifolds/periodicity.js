export function unwrapManifoldCoordinates(runtime, coordinates, reference) {
  const result = [...coordinates];
  if (reference) {
    runtime.definition.periodicCoordinates.forEach((periodic, i) => {
      if (periodic) {
        const period = runtime.definition.periodicPeriods?.[i] ?? 2 * Math.PI;
        result[i] += Math.round((reference[i] - result[i]) / period) * period;
      }
    });
  }
  return result;
}
