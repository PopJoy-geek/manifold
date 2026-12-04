export function unwrapManifoldCoordinates(runtime, coordinates, reference) {
  const result = [...coordinates];
  if (reference) {
    runtime.definition.periodicCoordinates.forEach((periodic, i) => {
      if (periodic) result[i] += Math.round((reference[i] - result[i]) / (2 * Math.PI)) * 2 * Math.PI;
    });
  }
  return result;
}
