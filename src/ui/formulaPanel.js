import katex from 'katex';
import { gaussianCurvature } from '../math/curvature.js';
import { contractConnection } from '../math/tensor.js';

const tex = String.raw;
export const FORMULA_OPTIONS = Object.freeze({
  displayMode: true, output: 'htmlAndMathml', throwOnError: true,
  strict: 'error', trust: false,
});

// Symbolic identities explain the model; numbers come from the engine.
export const FORMULA_SECTIONS = [
  { id: 'coordinates', title: 'Coordinates', symbol: '(θ, φ)', reference: [
    tex`X=R\begin{pmatrix}\sin\theta\cos\phi\\\sin\theta\sin\phi\\\cos\theta\end{pmatrix}`,
  ], fields: ['angles', 'position'], note: 'Colatitude θ, azimuth φ. Angles below are radians.' },
  { id: 'metric', title: 'Metric Tensor', symbol: 'g', reference: [
    tex`g=R^2\begin{pmatrix}1&0\\0&\sin^2\theta\end{pmatrix}`,
  ], fields: ['metric'], note: 'Row and column order: θ, φ. Coordinate basis.' },
  { id: 'inverse', title: 'Inverse Metric', symbol: 'g⁻¹', reference: [
    tex`g^{-1}=\frac{1}{R^2}\begin{pmatrix}1&0\\0&\csc^2\theta\end{pmatrix}`,
  ], fields: ['inverse'], note: 'Large entries near a pole reflect a coordinate singularity.' },
  { id: 'connection', title: 'Christoffel Symbols', symbol: 'Γ', reference: [
    tex`\Gamma^\theta_{\phi\phi}=-\sin\theta\cos\theta`,
    tex`\Gamma^\phi_{\theta\phi}=\Gamma^\phi_{\phi\theta}=\cot\theta`,
  ], fields: ['gammaTheta', 'gammaPhi'], note: 'All other components vanish in this chart.' },
  { id: 'curvature', title: 'Curvature', symbol: 'K', reference: [
    tex`K=\frac{1}{R^2}`,
  ], fields: ['curvature'], note: 'Gaussian curvature is constant over the sphere.' },
  { id: 'geodesic', title: 'Geodesic Equation', symbol: 'γ', reference: [
    tex`\ddot{x}^{k}+\Gamma^{k}_{ij}\dot{x}^{i}\dot{x}^{j}=0`,
    tex`\ddot{\theta}=\sin\theta\cos\theta\,\dot{\phi}^{2}`,
    tex`\ddot{\phi}=-2\cot\theta\,\dot{\theta}\dot{\phi}`,
  ], fields: ['velocity', 'speed', 'acceleration'], note: 'Initial velocity and coordinate acceleration at t = 0. Affine time is not necessarily arc length.' },
  { id: 'parallel', title: 'Parallel Transport', symbol: '∇', reference: [
    tex`\nabla_{\dot\gamma}V=0`,
    tex`\frac{dV^k}{dt}+\Gamma^k_{ij}\dot\gamma^iV^j=0`,
  ], fields: ['parallelAngle', 'parallelStatus'], note: 'The production field is integrated through chart changes using Christoffel symbols. Rodrigues rotation is used only as an independent sphere validation oracle.' },
  { id: 'holonomy', title: 'Path Holonomy', symbol: 'Ω', reference: [
    tex`\Omega=\operatorname{angle}(V(0),V(T))\quad\text{for }\gamma(0)=\gamma(T)`,
    tex`A_{S^2}=\sum_t\Omega_{\triangle}(r,p_t,p_{t+1})`,
    tex`\Delta_{2\pi}=\operatorname{wrap}_{[-\pi,\pi)}(\Omega-A_{S^2}/R^2)`,
  ], fields: ['holonomy', 'signedArea', 'areaRatio', 'holonomyDifference'], note: 'Holonomy is reported only for a closed path within numerical closure tolerance. Open and partial paths show no fabricated angle.' },
];

// Five significant figures; retain small nonzero values. Display rounding
// must never feed back into state or the numerical integrator.
export function formatNumber(value) {
  if (!Number.isFinite(value)) throw new RangeError('Cannot display a non-finite mathematical value.');
  if (value === 0) return '0';
  const magnitude = Math.abs(value);
  if (magnitude < 1e-3 || magnitude >= 1e4) {
    const [mantissa, exponent] = value.toExponential(4).split('e');
    return tex`${Number(mantissa)}\times 10^{${Number(exponent)}}`;
  }
  return String(Number(value.toPrecision(5)));
}
export const column = (values) => tex`\begin{pmatrix}${values.map(formatNumber).join(tex`\\`)}\end{pmatrix}`;
export const matrix = (rows) => tex`\begin{pmatrix}${rows.map((row) => row.map(formatNumber).join('&')).join(tex`\\`)}\end{pmatrix}`;

export function inspectorValues(model, radius) {
  const values = { curvature: tex`R=${formatNumber(radius)},\quad K\approx ${formatNumber(gaussianCurvature(radius))}` };
  if (!model) return values;
  const p = model.point;
  const initial = model.trajectory.samples[0];
  const transport = model.parallelTransport;
  const closedHolonomy = transport
    ? Number.isFinite(transport.holonomyAngle) && Number.isFinite(transport.holonomyDegrees)
    : false;
  const transportFields = transport ? {
    parallelAngle: tex`\theta_P\approx ${formatNumber(model.parallelAngle)}\ \mathrm{rad}\quad({${formatNumber(model.parallelAngle * 180 / Math.PI)}}^\circ)`,
    parallelStatus: tex`\operatorname{${transport.status}}\quad ${transport.closed ? tex`\mathrm{closed}` : tex`\mathrm{open}`}`,
    holonomy: closedHolonomy
      ? tex`\Omega\approx {${formatNumber(transport.holonomyDegrees)}}^\circ\quad(${formatNumber(transport.holonomyAngle)}\ \mathrm{rad})`
      : transport.closed
        ? tex`\text{Holonomy unavailable for the partial result}`
        : tex`\text{Not defined for an open path}`,
    signedArea: Number.isFinite(transport.signedArea) && Number.isFinite(transport.areaOverRadiusSquared)
      ? tex`A\approx ${formatNumber(transport.signedArea)},\quad A/R^2\approx ${formatNumber(transport.areaOverRadiusSquared)}`
      : tex`\text{Requires a closed path}`,
    areaRatio: Number.isFinite(transport.solidAngle)
      ? tex`\Omega_A\approx ${formatNumber(transport.solidAngle)}`
      : tex`\text{Requires a closed path}`,
    holonomyDifference: Number.isFinite(transport.holonomyDifferenceModuloTwoPi)
      ? tex`\Delta_{2\pi}\approx ${formatNumber(transport.holonomyDifferenceModuloTwoPi)}`
      : tex`\text{Requires a closed path}`,
  } : {
    parallelAngle: tex`\text{Select a nonzero path tangent}`,
    parallelStatus: tex`\text{Unavailable}`,
    holonomy: tex`\text{Requires a closed path}`,
    signedArea: tex`\text{Requires a closed path}`,
    areaRatio: tex`\text{Requires a closed path}`,
    holonomyDifference: tex`\text{Requires a closed path}`,
  };
  return {
    ...values,
    angles: tex`\begin{aligned}\theta&\approx ${formatNumber(p.theta)}\\\phi&\approx ${formatNumber(p.phi)}\end{aligned}`,
    position: tex`X(P)\approx ${column(p.position)}`,
    metric: tex`g(P)\approx ${matrix(p.metric)}`,
    inverse: tex`g^{-1}(P)\approx ${matrix(p.inverseMetric)}`,
    gammaTheta: tex`\Gamma^\theta_{\phi\phi}(P)\approx ${formatNumber(p.christoffel[0][1][1])}`,
    gammaPhi: tex`\begin{aligned}\Gamma^\phi_{\theta\phi}(P)&=\Gamma^\phi_{\phi\theta}(P)\\&\approx ${formatNumber(p.christoffel[1][0][1])}\end{aligned}`,
    velocity: tex`\begin{pmatrix}\dot{\theta}_0\\\dot{\phi}_0\end{pmatrix}\approx ${column([initial.thetaDot, initial.phiDot])}`,
    speed: tex`\lVert v_0\rVert_g\approx ${formatNumber(model.speed)}`,
    acceleration: tex`\begin{pmatrix}\ddot{\theta}_0\\\ddot{\phi}_0\end{pmatrix}\approx ${column(model.initialAcceleration)}`,
    ...transportFields,
  };
}

export function renderFormula(element, expression) {
  try {
    katex.render(expression, element, FORMULA_OPTIONS);
    element.classList.remove('formula-error');
  } catch (error) {
    // Never let a broken formula block the scene or retain stale numbers.
    element.textContent = 'Formula unavailable.';
    element.classList.add('formula-error');
    console.error('MANIFOLD formula rendering failed:', error);
  }
}

export function coordinateSections(chart) {
  if(chart !== 'stereographic') return FORMULA_SECTIONS;
  const replacements={
    coordinates:{symbol:'(u, v)', reference:[tex`X=\frac{1}{D}\begin{pmatrix}2R^2u\\2R^2v\\R(u^2+v^2-R^2)\end{pmatrix}`], note:'D = R² + u² + v². North pole excluded; south pole maps to (0,0).'},
    metric:{reference:[tex`g'=\frac{4R^4}{D^2}I`],note:'Row and column order: u, v. Coordinate-dependent components.'},
    inverse:{reference:[tex`(g')^{-1}=\frac{D^2}{4R^4}I`],note:'Large inverse entries near the north pole reflect chart distortion.'},
    connection:{reference:[tex`\Gamma^u=\frac{2}{D}\begin{pmatrix}-u&-v\\-v&u\end{pmatrix}`,tex`\Gamma^v=\frac{2}{D}\begin{pmatrix}v&-u\\-u&-v\end{pmatrix}`],note:'Each matrix fixes the upper index; lower-index order u,v. Christoffel symbols are not a tensor.'},
    geodesic:{reference:[tex`\ddot{x}^{a}+\Gamma^{a}_{bc}\dot{x}^{b}\dot{x}^{c}=0`,tex`\ddot u=\frac{2}{D}(u\dot u^2+2v\dot u\dot v-u\dot v^2)`,tex`\ddot v=\frac{2}{D}(-v\dot u^2+2u\dot u\dot v+v\dot v^2)`],note:'Same RK4 curve expressed in u,v; no second integration. Values at t=0.'},
  };
  return FORMULA_SECTIONS.map(s=>({...s,...replacements[s.id]}));
}
export function coordinateInspectorValues(model,radius,chart,comparison) {
  const values=inspectorValues(model,radius);
  if(chart!=='stereographic'||!model) return values;
  const c=comparison;
  return {...values,
    angles:tex`\begin{pmatrix}u\\v\end{pmatrix}\approx ${column(c.uv)}`,
    metric:tex`g'(P)\approx ${matrix(c.metric)}`,
    inverse:tex`(g')^{-1}(P)\approx ${matrix(c.inverseMetric)}`,
    gammaTheta:tex`\Gamma^u(P)\approx ${matrix(c.christoffel[0])}`,
    gammaPhi:tex`\Gamma^v(P)\approx ${matrix(c.christoffel[1])}`,
    velocity:tex`\begin{pmatrix}\dot u_0\\\dot v_0\end{pmatrix}\approx ${column(c.vector)}`,
    speed:tex`\lVert v_0\rVert_{g'}\approx ${formatNumber(c.speed)}`,
    acceleration:tex`\begin{pmatrix}\ddot u_0\\\ddot v_0\end{pmatrix}\approx ${column(contractConnection(c.christoffel,c.vector).map(x=>-x))}`,
    curvature:tex`R=${formatNumber(radius)},\quad K'\approx ${formatNumber(c.curvature)}`,
  };
}

export function manifoldFormulaSections(manifoldId) {
  if (manifoldId === 'sphere') return coordinateSections('spherical');
  if (manifoldId === 'torus') {
    const replacements = {
      coordinates: {
        title: 'Torus Coordinates',
        symbol: '(u, v)',
        reference: [tex`X(u,v)=\begin{pmatrix}(R+r\cos v)\cos u\\(R+r\cos v)\sin u\\r\sin v\end{pmatrix}`],
        note: 'Both u and v are 2π-periodic. Continuous unwrapped coordinates preserve winding history.',
      },
      metric: {
        reference: [tex`g=\begin{pmatrix}(R+r\cos v)^2&0\\0&r^2\end{pmatrix}`],
        note: 'The coordinate basis is orthogonal; the metric remains nonconstant along the v direction.',
      },
      inverse: {
        reference: [tex`g^{-1}=\begin{pmatrix}(R+r\cos v)^{-2}&0\\0&r^{-2}\end{pmatrix}`],
        note: 'The inverse is computed by the shared matrix kernel and verified against this analytic formula.',
      },
      connection: {
        reference: [tex`\Gamma^u_{uv}=\Gamma^u_{vu}=-\frac{r\sin v}{R+r\cos v}`,tex`\Gamma^v_{uu}=\frac{(R+r\cos v)\sin v}{r}`],
        note: 'All other components vanish; lower-index symmetry is preserved by the shared engine.',
      },
      curvature: {
        reference: [tex`K(u,v)=\frac{\cos v}{r(R+r\cos v)}`],
        note: 'The outer equator is positive, the top and bottom have zero curvature, and the inner equator is negative.',
      },
      geodesic: {
        reference: [tex`\ddot u-\frac{2r\sin v}{R+r\cos v}\dot u\dot v=0`,tex`\ddot v+\frac{(R+r\cos v)\sin v}{r}\dot u^2=0`],
        note: 'The production solver is the shared generic Christoffel RK4 engine.',
      },
      parallel: {
        reference: [tex`\nabla_{\dot\gamma}V=0`,tex`\frac{dV^k}{dt}+\Gamma^k_{ij}\dot\gamma^iV^j=0`],
        note: 'Vectors are mapped through the embedding differential and measured with the full torus metric.',
      },
      holonomy: {
        reference: [tex`\Omega=\operatorname{angle}_{T_{\gamma(0)}M}(V(0),V(T)),\quad\gamma(0)=\gamma(T)`],
        note: 'A physically closed torus path may carry two independent winding numbers (m,n).',
      },
    };
    return FORMULA_SECTIONS.map((section) => ({ ...section, ...replacements[section.id] }));
  }
  if (manifoldId === 'saddle') {
    const replacements = {
      coordinates: {
        title: 'Graph Coordinates',
        symbol: '(u, v)',
        reference: [tex`X(u,v)=\begin{pmatrix}u\\v\\(u^2-v^2)/(2a)\end{pmatrix}`],
        note: 'The graph chart covers the whole plane. The finite rendering window is not a mathematical boundary.',
      },
      metric: {
        reference: [tex`g=\begin{pmatrix}1+u^2/a^2&-uv/a^2\\-uv/a^2&1+v^2/a^2\end{pmatrix}`],
        note: 'The coordinate basis is generally non-orthogonal because the off-diagonal component is nonzero.',
      },
      inverse: {
        reference: [tex`g^{-1}=\frac1{a^2+u^2+v^2}\begin{pmatrix}a^2+v^2&uv\\uv&a^2+u^2\end{pmatrix}`],
        note: 'The inverse is computed by the shared matrix kernel and verified against this analytic formula.',
      },
      connection: {
        reference: [tex`\Gamma^u=\frac1q\begin{pmatrix}u&0\\0&-u\end{pmatrix},\quad\Gamma^v=\frac1q\begin{pmatrix}-v&0\\0&v\end{pmatrix}`,tex`q=a^2+u^2+v^2`],
        note: 'All mixed lower-index components vanish; each matrix fixes the upper index.',
      },
      curvature: {
        reference: [tex`K(u,v)=-\frac{a^2}{(a^2+u^2+v^2)^2}`],
        note: 'Gaussian curvature is strictly negative and approaches zero at infinity.',
      },
      geodesic: {
        reference: [tex`\ddot u+\frac{u}{q}(\dot u^2-\dot v^2)=0`,tex`\ddot v+\frac{v}{q}(\dot v^2-\dot u^2)=0`],
        note: 'The production solver is the shared generic Christoffel RK4 engine; no Saddle-specific solver exists.',
      },
      parallel: {
        reference: [tex`\nabla_{\dot\gamma}V=0`,tex`\frac{dV^k}{dt}+\Gamma^k_{ij}\dot\gamma^iV^j=0`],
        note: 'Vectors are mapped to 3D through the embedding differential and the full non-diagonal metric.',
      },
      holonomy: {
        reference: [tex`\Omega=\operatorname{angle}_{T_{\gamma(0)}M}(V(0),V(T)),\quad\gamma(0)=\gamma(T)`],
        note: 'Holonomy is reported only for a physically closed path. Open or partial paths show no fabricated angle.',
      },
    };
    return FORMULA_SECTIONS.map((section) => ({ ...section, ...replacements[section.id] }));
  }
  const plane = manifoldId === 'plane';
  const replacements = {
    parallel: {
      reference: FORMULA_SECTIONS.find(section => section.id === 'parallel').reference,
      note: 'The shared transport solver measures vectors in the surface coordinate basis.',
    },
    holonomy: {
      reference: [tex`\Omega=\operatorname{angle}_g(V(0),V(T)),\quad \gamma(0)=\gamma(T)`],
      note: 'A completed closed path on the Euclidean plane or flat cylinder preserves the vector orientation.',
    },
    coordinates: {
      title: plane ? 'Cartesian Coordinates' : 'Cylindrical Coordinates',
      symbol: plane ? '(x, y)' : '(θ, z)',
      reference: [plane
        ? tex`X(x,y)=\begin{pmatrix}x\\y\\0\end{pmatrix}`
        : tex`X(\theta,z)=\begin{pmatrix}R\cos\theta\\R\sin\theta\\z\end{pmatrix}`],
      note: plane
        ? 'The finite displayed grid is not a mathematical boundary.'
        : 'The angular coordinate is periodic; z remains continuous and unwrapped.',
    },
    metric: {
      reference: [plane
        ? tex`g=\begin{pmatrix}1&0\\0&1\end{pmatrix}`
        : tex`g=\begin{pmatrix}R^2&0\\0&1\end{pmatrix}`],
      note: 'Values below are computed from the selected manifold metric.',
    },
    inverse: {
      reference: [plane
        ? tex`g^{-1}=I`
        : tex`g^{-1}=\begin{pmatrix}R^{-2}&0\\0&1\end{pmatrix}`],
      note: 'The inverse is computed by the shared matrix kernel.',
    },
    connection: {
      reference: [tex`\Gamma^k_{ij}=\frac12g^{k\ell}(\partial_i g_{j\ell}+\partial_j g_{i\ell}-\partial_\ell g_{ij})`],
      note: 'All components are evaluated by the shared Christoffel engine.',
    },
    curvature: {
      reference: [
        tex`R^\rho{}_{\sigma\mu\nu}=\partial_\mu\Gamma^\rho_{\nu\sigma}-\partial_\nu\Gamma^\rho_{\mu\sigma}+\Gamma^\rho_{\mu\lambda}\Gamma^\lambda_{\nu\sigma}-\Gamma^\rho_{\nu\lambda}\Gamma^\lambda_{\mu\sigma}`,
        tex`K=\frac{R_{1212}}{\det g}`,
      ],
      note: 'Plane and cylinder are intrinsically flat, even though the cylinder is extrinsically curved in 3D.',
    },
    geodesic: {
      reference: [
        tex`\ddot{x}^k+\Gamma^k_{ij}\dot{x}^i\dot{x}^j=0`,
      ],
      note: 'The production solver is dimension-independent and uses the shared Christoffel engine.',
    },
  };
  return FORMULA_SECTIONS.map((section) => ({ ...section, ...replacements[section.id] }));
}

export function genericManifoldInspectorValues(model) {
  if (!model) return {};
  const point = model.point;
  const initial = model.trajectory.samples[0];
  const transport = model.parallelTransport;
  const closedHolonomy = transport
    ? Number.isFinite(transport.holonomyAngle) && Number.isFinite(transport.holonomyDegrees)
    : false;
  const canonical = point.coordinates.map((value) => ((value % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
  return {
    curvature: tex`K(P)\approx ${formatNumber(model.curvature.gaussianCurvature)}`
      + (model.curvature.warnings.length ? tex`\quad\text{Limited numerical precision}` : ''),
    angles: model.manifoldId === 'torus'
      ? tex`\begin{pmatrix}u\\v\end{pmatrix}\approx ${column(point.coordinates)}\quad\text{canonical}\approx ${column(canonical)}`
      : column(point.coordinates),
    position: tex`X(P)\approx ${column(point.position)}`,
    metric: tex`g(P)\approx ${matrix(point.metric)}`,
    inverse: tex`g^{-1}(P)\approx ${matrix(point.inverseMetric)}`,
    gammaTheta: tex`\Gamma^0(P)\approx ${matrix(point.christoffel[0])}`,
    gammaPhi: tex`\Gamma^1(P)\approx ${matrix(point.christoffel[1])}`,
    velocity: column(initial.velocity),
    speed: tex`\lVert v_0\rVert_g\approx ${formatNumber(Math.sqrt(Math.abs(initial.speedSquared)))}`,
    acceleration: column(model.initialAcceleration),
    parallelAngle: tex`\theta_P\approx ${formatNumber(model.parallelAngle)}\ \mathrm{rad}`,
    parallelStatus: tex`\operatorname{${transport?.transportStatus ?? 'unavailable'}}`,
    holonomy: closedHolonomy
      ? model.manifoldId === 'torus'
        ? tex`\Omega\approx {${formatNumber(transport.holonomyDegrees)}}^\circ\quad(m,n)=(${transport.windingNumbers.join(',')})`
        : tex`\Omega\approx {${formatNumber(transport.holonomyDegrees)}}^\circ`
      : transport?.closed
        ? tex`\text{Holonomy unavailable for the partial result}`
        : tex`\text{Not defined for an open path}`,
    signedArea: tex`\text{Not applicable on this manifold}`,
    areaRatio: tex`\text{Not applicable on this manifold}`,
    holonomyDifference: tex`\text{Not applicable on this manifold}`,
  };
}
