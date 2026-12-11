const manifolds = new Set(['sphere', 'plane', 'cylinder', 'saddle', 'torus']);

export function resolveRoute(hash) {
  if (hash === '' || hash === '#' || hash === '#/') return { lab: 'home', model: null };
  if (hash === '#/geometry/tensor-calculator') return {lab:'tensorCalculator',model:null};
  const hydro=/^#\/hydrodynamics(?:\/(foundations|geometries|methods|experiments|benchmarks|simulation))?$/.exec(hash);
  if(hydro)return {lab:'hydrodynamics',model:hydro[1]??'experiments'};
  if (hash === '#/geometry') return { lab: 'geometry', model: null };
  if (hash === '#/geometry/sculptor') return { lab: 'sculptor', model: 'graph' };
  const match = /^#\/geometry\/([^/]+)$/.exec(hash);
  if (match && manifolds.has(match[1])) return { lab: 'geometry', model: match[1] };
  if (hash === '#/spacetime' || hash === '#/spacetime/minkowski') return { lab: 'spacetime', model: 'minkowski' };
  if (hash === '#/spacetime/gravitational-waves') return { lab: 'waves', model: 'linear-tt' };
  if (hash === '#/spacetime/cosmology') return { lab: 'cosmology', model: 'flrw' };
  if (hash === '#/spacetime/wormhole') return { lab: 'wormhole', model: 'morris-thorne' };
  if (hash === '#/spacetime/white-hole') return { lab: 'whitehole', model: 'schwarzschild-extension' };
  if (hash === '#/spacetime/kerr') return { lab: 'kerr', model: 'kerr' };
  if (hash === '#/spacetime/schwarzschild/science') return { lab: 'schwarzschildScience', model: 'schwarzschild' };
  if (hash === '#/spacetime/schwarzschild/appearance') return { lab: 'appearance', model: 'schwarzschild' };
  if (hash === '#/spacetime/schwarzschild') return { lab: 'schwarzschild', model: 'schwarzschild' };
  if (hash === '#/spacetime/navigator') return { lab: 'navigator', model: 'minkowski' };
  return { lab: 'missing' };
}

export function bindRouter(win, visit) {
  function route() {
    if (win.location.hash === '#/spacetime') win.history.replaceState(null, '', '#/spacetime/minkowski');
    visit(resolveRoute(win.location.hash));
  }
  win.addEventListener('hashchange', route);
  route();
  return () => win.removeEventListener('hashchange', route);
}
