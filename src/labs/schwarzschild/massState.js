// Shared across the three mounted Schwarzschild views. The original convention
// starts with one coordinate length equal to a kilometre.
export const blackHoleMass={lengthUnitMeters:1000,coordinateMass:1,
  get metres(){return this.lengthUnitMeters*this.coordinateMass;},
  setMetres(m){this.lengthUnitMeters=m/this.coordinateMass;}
};
