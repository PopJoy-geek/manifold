// Chart axes opt into these SI display conversions. Coordinates and tangent
// integrations always stay in internal geometric units.
export const SPEED_OF_LIGHT = 299792458;
const length = {
  toInternal: (metres, lengthUnitMeters) => metres / lengthUnitMeters,
  fromInternal: (coordinate, lengthUnitMeters) => coordinate * lengthUnitMeters,
};
const time = {
  toInternal: (seconds, lengthUnitMeters) => seconds * (SPEED_OF_LIGHT / lengthUnitMeters),
  fromInternal: (coordinate, lengthUnitMeters) => coordinate * (lengthUnitMeters / SPEED_OF_LIGHT),
};
const angle = { toInternal: radians => radians, fromInternal: radians => radians };
export const coordinateUnits = Object.freeze({
  metres: Object.freeze(length), seconds: Object.freeze(time), radians: Object.freeze(angle),
});
