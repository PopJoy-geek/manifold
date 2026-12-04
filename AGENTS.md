# MANIFOLD — Long-term engineering rules

## Scope and delivery

- Current authorized scope: MANIFOLD v1.3.1 Unified Gesture Interaction, incrementally extending the accepted v1.3.0 Sphere/Plane/Cylinder laboratory. Preserve all mathematics and do not begin v1.4.0.
- Preserve existing files and naming. This app lives in `manifold/`; the parent directory contains unrelated study materials.
- Use Vite, vanilla JavaScript ES modules, Three.js, and npm. No React, backend, TypeScript, or UI framework without an explicit reason and user authorization.
- KaTeX and MediaPipe Hand Landmarker are installed. Webcam access starts only after the user presses Start camera and grants browser permission; never auto-start on page load.
- Do not create empty placeholder modules, mock mathematical values, fake gesture statuses, or image substitutes for geometry.

## v1.2.0 authorization

- v1.1.2 functionality must remain intact throughout v1.2.0 development and pass the existing regression suite.
- Universal Christoffel-based Parallel Transport is the primary objective. Generalise the mathematical kernel without making a large-scale rewrite of the application.
- No large-scale rewrite is permitted without explicit justification tied to a demonstrated requirement; preserve file ownership boundaries, central state, shared model and existing interaction routing where possible.
- Keep Rodrigues rotation only as an independent sphere-specific validation method. It is not the production parallel-transport solver.
- The mathematical metric and Christoffel engine must be dimension-independent and must accept non-degenerate Riemannian or Lorentzian metrics. Signature validation belongs at the metric/kernel boundary.
- Matrix determinant, inverse, eigen and signature tolerances must be relative to the matrix scale; do not use an absolute floor that turns a positively rescaled metric into a degenerate one.
- Implement the sphere experiment first, using overlapping coordinate charts to handle its coordinate singularities. Do not implement another manifold or General Relativity visualisation in v1.2.0.
- User-drawn paths store actual sphere positions and are approximated by piecewise geodesic arcs. Transport completion and source-path completion are separate statuses, and partial source paths must never be presented as complete.
- Closed sphere paths use signed solid-angle area. The 2D stereographic renderer must split at the selected chart singularity rather than connect points across it.
- Do not refactor the existing Geodesic Solver unless a demonstrated requirement makes it absolutely necessary.
- Do not update the application version number to 1.2.0 until the v1.2.0 acceptance tests pass.

## v1.3.0 authorization

- One registry and one set of Metric, Christoffel, curvature, geodesic and parallel-transport engines must serve Sphere, Plane and Cylinder. Sphere remains registered through an adapter and retains its v1.2 solver behavior.
- The generic geodesic solver uses `[x^1,...,x^n, v^1,...,v^n]` RK4, preserves unwrapped coordinates, reports domain failures, and tracks metric-speed drift.
- Plane and Cylinder definitions own their metric, derivatives, embedding, inverse embedding, periodicity and rendering domain. Mathematical engines must not branch on manifold-specific formulas.
- Application commands such as Zero vector and Transport angle editing must work through manifold-independent Store commands rather than sphere-only handlers.
- Two-hand scaling must read the active manifold's actual radius representation and must not dispatch geometry when no mathematical radius exists.
- Registry validation must reject duplicate/incomplete definitions and invalid parameter metadata. The generic Christoffel derivative contract accepts raw arrays or an explicit `at(coordinates)` provider.
- The finite Plane render window and Cylinder display height are visualization bounds unless a manifold definition explicitly declares a mathematical boundary.
- Switching manifolds must release active grabs and clear incompatible P, vector, trajectory, transport and drawn-path state.
- Do not introduce another MediaPipe instance or a second UI application.
- Do not update the application version number to 1.3.0 until v1.3.0 acceptance tests pass.

## v1.3.1 authorization

- Sphere, Plane and Cylinder must share the same gesture vocabulary: one-hand pinch moves P, two hands dolly the camera, one open palm orbits the camera.
- Two-hand gestures are camera operations only. They must never modify manifold radius, display size, Metric, embedding, P, vector, geodesic or transport state.
- Camera zoom uses a fresh two-hand baseline, distance dead zone, smoothing and OrbitControls distance clamps. Losing either hand releases zoom and discards its baseline.
- Gesture priority is two-hand zoom, one-hand pinch, then open-palm orbit. Incompatible single-hand captures release when two hands appear.
- Plane and Cylinder point picking uses analytic embedding intersections so finite render windows and display heights are not treated as mathematical boundaries.
- Cylinder point movement uses inverse embedding and continuous angular unwrapping across the seam.
- Changing manifold, view, or interaction mode releases active captures and pending camera gestures.

## Architecture

- `src/main.js` coordinates setup and cleanup; keep feature logic out of it.
- `src/app/` owns central state and command dispatch. UI and future gestures dispatch commands; views subscribe to state.
- `src/scene/` owns Three.js objects, camera controls, rendering, resizing, and GPU resource cleanup.
- `src/ui/` owns markup, UI events, accessibility, and KaTeX formula rendering.
- `src/math/` is implemented. Keep it independent of Three.js, DOM, webcam, and rendering. Surface/grid sampling uses `spherePosition`; future scene/inspector consumers should use `evaluateSpherePoint` with parameters from central state.
- `src/hand/` owns MediaPipe lifecycle, temporal recognition, and gesture commands; it must never directly mutate Three.js objects. `scene/raycaster.js` converts normalized screen commands into mathematical edits.
- Do not create separate sources of truth for model parameters. The workspace radius starts at 1 and accepts [0.5, 2.5] through `geometry/radius`; the math API supports arbitrary valid positive radii. Radius edits preserve point angles and coordinate velocity components, so metric, curvature, physical speed and rendered objects must all update. Do not fabricate a selected point merely to show numerical readouts.
- `src/app/model.js` derives and memoizes one mathematical snapshot for scene and UI. Camera, visibility, and status changes must not rerun RK4. Pointer movement is coalesced to at most one model update per animation frame.
- Dispatch `point/set`, `point/clear`, `vector/set`, `geodesic/set`, and `interaction/mode` for object edits. Reentrant commands are queued so subscribers observe consistent snapshots. Reject invalid edits with a visible reason and retain the previous valid model.
- `view/reset` restores camera and layers while preserving R, P, vector, and duration; `lab/reset` also clears the experiment and stops the webcam. Do not conflate these actions.
- `ui/formulaPanel.js` defines symbolic references and formats engine values. `ui/inspector.js` subscribes to the same cached model as the scene; it batches updates and renders only changed expressions. Do not rebuild reference formulas on every drag.
- Keep KaTeX CSS and fonts bundled locally. Use strict parsing, untrusted input mode, and HTML plus MathML output; report rendering failures without breaking scene controls. Dispose inspector subscriptions and pending frames on HMR.

## Mathematical conventions

- Mathematical correctness takes priority over visual effects. Verify uncertain mathematics before implementing it.
- Use z-up and the parameterization `X(theta, phi) = R(sin(theta)cos(phi), sin(theta)sin(phi), cos(theta))`.
- `theta` is colatitude measured from +z; `phi` is azimuth from +x toward +y. Angles in math modules are radians.
- Spherical-coordinate singularities at the poles are not physical surface singularities. Future solvers must explicitly handle them and disclose integration limits.
- Rendering tessellation and the small grid depth offset are display approximations, not modifications of the underlying radius.
- In Stage 1, verify metric/inverse consistency, Christoffel symbols, curvature scaling, RK4 convergence, speed conservation, and agreement with spherical great circles.
- `Gamma[k][i][j]` uses theta=0, phi=1 in the spherical chart and u=0, v=1 in the stereographic chart. Tangent components are in the coordinate basis, not an orthonormal frame.
- The RK4 state is `[theta, phi, thetaDot, phiDot]` with affine time and unwrapped phi. Never normalize velocity or silently clamp poles to disguise integration errors.
- The current fixed-step solver excludes a `1e-6` radian neighborhood of each pole, conservatively checks possible pole-crossing steps, and returns explicit `completed`, `chart-boundary`, `step-limit`, or `numerical-failure` status with last-valid samples. It does not switch charts or provide adaptive error control.
- Point inputs use degrees; central state and math use radians. Surface picking intersects the exact sphere. Vector dragging intersects the mathematical tangent plane and projects displacement onto the coordinate basis.
- Moving P preserves the two coordinate velocity components. This is not parallel transport; the physical speed can change as the basis changes.
- Arrow and handle displacement is `0.6 * V`; geodesic samples receive a 0.4% radial lift only for rendering. The tangent plane passes through the mathematical P. Never feed display offsets or arrow scaling back into RK4.
- Stage 2 UI bounds each velocity component to [-2, 2] rad/t and duration to [0, 20], with fixed step 0.01. Display actual partial integration status, zero velocity, and duration-zero cases. Do not imply a stopped path is complete.
- The inspector describes the initial point at t=0, not a moving point on the integrated path. Coordinate acceleration comes from `geodesicDerivative` in the math engine. Do not mistake it for ambient acceleration or covariant acceleration.
- Without P, show symbolic identities and actual global curvature only. Clearing selection must remove local values. Point inputs are degrees, while the inspector clearly labels its coordinates as radians.
- Format numerical values to at most five significant figures with approximate-equality notation. Use scientific notation for very small or large values; do not round nonzero near-pole terms to zero or feed display rounding back into the engine.

## UI and performance

- Maintain the dark three-column laboratory layout, readable cyan/blue geometry, and responsive fallback.
- Unavailable features must be clearly labeled. Never display a placeholder as a real measurement.
- Maintain keyboard-accessible controls, focus states, descriptive labels, and visible WebGL failure messages.
- Resize to the viewport container using ResizeObserver. Cap device pixel ratio; avoid rebuilding geometry every frame.
- Dispose Three.js geometry, materials, textures, controls, listeners, observers, and pending frames during teardown/HMR.

## Hand interaction

- Model, WASM and video processing remain local. No audio, recording, frame uploads or runtime CDN dependencies. Keep the model provenance and SHA-256 in `public/models/README.md`; preparation verifies the model and copies WASM from the lockfile-resolved SDK.
- Load MediaPipe lazily on Start camera. Use VIDEO mode, two hands, CPU inference, at most 20 inferences/second; skip duplicate video frames. Main-thread inference is still synchronous, so do not promise smooth performance on untested devices.
- New/reacquired hands must open before pinching. Normalize pinch distance by palm width, use on/off hysteresis and dwell, match wrists across result ordering, smooth cursors, and release ambiguous overlapping hands. Mirror preview and pointer consistently.
- A single pinch latches a point/vector target until release. Two pinches capture a scaling baseline; clamp R to the UI range, require both pinches released before returning to drag, and never resume an old pair after identity loss.
- Open-palm orbit is enabled only in Orbit mode with exactly one detected hand, four fingers extended and thumb separated for 200 ms. Use smoothed palm displacement, rebase on reacquisition, yield to pinch/scaling, and rotate the camera around its target with fixed distance and bounded polar angle. This is a view change, never a mathematical parameter edit.
- Mouse/touch has priority over gestures. Stop and release on page hiding, camera disconnect, lab reset, HMR teardown, or WebGL loss. Reset active grabs on view/mode/manual-radius edits. Restore OrbitControls after release.
- Use generation tokens around asynchronous model loading, camera permission, and video playback. Stop late streams/models after cancellation; never let a cancelled session start inference.
- Distinguish synthetic landmark/command tests, real blank-frame model inference, and actual webcam/hand testing in reports. None substitutes for the others.

## Verification and reporting

- Install dependencies using npm and commit the lockfile when version control is introduced. Do not commit `node_modules/` or `dist/`.
- Run `npm run build` after source changes and inspect the served app when browser tooling is available.
- Run `npm test` for math changes; `npm run math:demo` exercises the public model and RK4 API with actual computed output. Use Node's built-in test runner without another testing dependency.
- Check sphere/grid/axes, rotation, zoom, layer switches, reset, viewport resizing, desktop/mobile layout, and browser errors.
- Add meaningful tests for mathematical algorithms in their stage; avoid tests that simply mirror trivial UI implementation.
- Report exactly which checks ran. Never claim browser testing or mathematical verification that did not occur.
- Keep README setup, status, limitations, and roadmap accurate. Report completion to the user in Chinese.

## Coordinate transformation laboratory (v1.1)

- Keep spherical P and angular velocity as the canonical state. Chart/view switches change only representation and reuse the exact cached physical model and trajectory. `app/coordinateModel.js` caches derived chart values by model identity.
- Projection is from the north pole onto z=0: `(u,v)=R*cot(theta/2)*(cos(phi),sin(phi))`. Use stable `atan2` inversion and scaled embedding; reject nonfinite inputs and numerical range failures explicitly.
- `J=d(u,v)/d(theta,phi)` transforms contravariant vectors; `B=J^-1` transforms metrics as `B^T*g*B`. Christoffels are not tensors. For `D=R²+u²+v²`, the correct `Gamma^v_vv=-2v/D`; the positive sign in the original v1.1 request is inconsistent with its metric.
- The stereographic south pole is mathematically regular, but the preserved spherical canonical state and RK4 solver still exclude both pole margins. Do not pretend a UI chart switch enables solver chart switching or pole crossing.
- Map every accepted RK4 sample into the second chart. Compute both lengths from their respective metric speeds over the same accepted interval, including partial paths. Report actual differences/tolerances and label sampled path tables explicitly. Do not integrate a different curve or compare rounded display numbers.
- 3D and split views route hand commands to the original sphere receiver; 2D routes them only to the chart receiver. In 2D, open palm pans the chart; point/vector edits return through inverse maps. Reset active grabs when chart/view/mode changes. Mouse/touch retains priority.
- New 3D constant-u/v grid and 2D chart are views only. Display lifts, arrow scaling, pan and zoom must not enter mathematical state.
- The user reports real-hand acceptance of the previous MVP. Keep that evidence separate from synthetic v1.1 regression, and do not claim new real-camera testing without doing it.
