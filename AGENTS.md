# MANIFOLD engineering rules

## Scope

The current scope is v1.4.0 final integration and acceptance for Sphere, Euclidean Plane, Cylinder, Saddle and Torus. Prepare the candidate on the Stage 6 branch from c8a98c8. The owner decides when to merge and tag. Historical milestone measurements are in docs/development-history.md.

## Ownership and lifecycle

- Keep the Vite / JavaScript ES modules application, its production manifold registry and serialized Store. Definitions own parameters, domain, periodic axes, metric, derivatives, embedding and inverse embedding. Validate Store edits before replacing valid state.
- Keep math independent of Three.js, DOM and webcam input. The scene and Inspector consume the shared model selector. Reuse mathematical results on camera, layer and status changes. Coalesce pointer and KaTeX updates. Preserve the responsive workspace, accessible controls and bilingual explanations.
- Manifold switching releases grabs and clears model-specific point, vector, path and transport state. Reset view preserves the experiment. Reset lab clears it and stops tracking. Release subscriptions, pending frames, pointer captures, observers, controls, GPU resources and the renderer/context when replacing a scene.
- Use one local MediaPipe session. Load on Start camera, retain cancellation tokens and stop stale streams/models. Mouse/touch has priority. Two hands zoom the camera, one pinch edits, one open palm orbits in Orbit mode. Rebase after identity loss and release on switching, cancellation or reset. In the pure 2D sphere view, pan/zoom the chart.

## Geometry and numerical conventions

- Use radians internally and z-up embeddings. Sphere θ is colatitude, φ is azimuth. Preserve the sphere adapter, validated solver, north/south transport charts and north-pole stereographic projection. A chart change re-expresses the same accepted physical samples. Geodesic integration observes the pole margin. Compare chart lengths over the same accepted interval.
- Use relative matrix tolerances for inversion and signature. The kernel supports nondegenerate Riemannian and Lorentzian metrics. Product experiments use Riemannian surfaces. Index Christoffels as Gamma[upper][lower][lower]. Preserve RK4 intermediate domain checks, accepted-sample diagnostics and numerical failure statuses.
- Store unwrapped periodic coordinates with physical positions. Unwrap each axis relative to the current point or stroke. Finite render windows do not bound the plane, cylinder or saddle mathematics. Torus requires R > r > 0.
- Tangent components refer to the coordinate basis. Map displayed vectors via the embedding differential. Use an orthonormal display frame for the tangent plane. Keep visual lifts and arrow scaling outside numerical calculations.
- Transport uses the Christoffel equation. Retain segment tangents at corners, integrate path length with the metric, and publish holonomy only for completed transport on a complete closed path. Preserve orientation, winding and closure diagnostics. Signed spherical polygon area is a sphere-specific comparison.
- Reject invalid edits with a visible reason. Distinguish zero, partial and failed results. Preserve raw numerical data and drift diagnostics. Round only for display.

## Calculation precision and workings

Every scientific laboratory and experiment must expose the calculation behind its readings in both interface languages. Bind inputs, coordinate chart and intermediate values to the selected event. Identify the arithmetic used and report a meaningful check such as an analytical reference, conserved quantity or step-refinement comparison. Surface unavailable or unresolved measurements explicitly. Keep GPU and CPU precision identified separately and generate expensive traces on demand.

## Verification

Run npm test and npm run build. For release candidates check Node 22 and 24, analytical reference curves and invariants, switching among all five manifolds, one active WebGL context, parameter validation, capture release, local assets and clean Git status. Preserve prior tests. Report synthetic input, browser rendering and user-confirmed real-device acceptance separately. Keep README, package metadata and the UI version synchronized.
