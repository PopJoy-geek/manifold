// Coordinate-space overlay using Schwarzschild areal radius in M. The camera
// matches the shader's eye and image-plane basis, but rays to glyphs are straight.
export function scenePosition([, r, theta, phi], mass) {
  const radius = r / mass, equatorial = radius * Math.sin(theta);
  return [equatorial * Math.cos(phi), radius * Math.cos(theta), equatorial * Math.sin(phi)];
}

const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];

export function projector({distance, inclination, azimuth, field, width, height}) {
  const si = Math.sin(inclination), ci = Math.cos(inclination);
  const sa = Math.sin(azimuth), ca = Math.cos(azimuth);
  const axis = [si * ca, ci, si * sa], right = [-sa, 0, ca], up = [-ci * ca, si, -ci * sa];
  const focal = height / (2 * Math.tan(field / 2));
  return {
    point(p) {
      const depth = distance - dot(p, axis);
      if (depth <= .1) return null;
      return [width / 2 + focal * dot(p, right) / depth, height / 2 - focal * dot(p, up) / depth, depth];
    },
    equator(x,y,mass) {
      const horizontal = (x - width / 2) / focal, vertical = (height / 2 - y) / focal;
      const ray = axis.map((component, i) => -component + horizontal * right[i] + vertical * up[i]);
      const length = -(distance * axis[1]) / ray[1];
      if (!Number.isFinite(length) || length <= .1) return null;
      const px = distance * axis[0] + length * ray[0], pz = distance * axis[2] + length * ray[2];
      return { r: Math.hypot(px,pz) * mass, phi: Math.atan2(pz,px) };
    }
  };
}

// The handle visualizes the coordinate-space rate dX/dτ in the equatorial
// plane over a display interval of 5M. The solver supplies normalized Uᵗ.
const velocityInterval=5;
export function velocityEndpoint({r,phi,m,ur,uphi}){
  const radial=r/m+velocityInterval*ur, tangential=velocityInterval*r*uphi;
  return [radial*Math.cos(phi)-tangential*Math.sin(phi),0,radial*Math.sin(phi)+tangential*Math.cos(phi)];
}
export function velocityFromEndpoint({r,phi,m},tip){
  const angle=tip.phi-phi;
  return {ur:(tip.r*Math.cos(angle)-r)/(velocityInterval*m),uphi:tip.r*Math.sin(angle)/(velocityInterval*m*r)};
}
