# MANIFOLD

[中文](README.md) · **English**

[Open the MANIFOLD v2.1 online laboratory](https://popjoy-geek.github.io/manifold/v2.1/#/)

Open any laboratory and select **Precision & workings** in the lower-right corner to inspect the current experiment’s formulas, numerical substitutions and error checks. You can also go straight to the [Schwarzschild collapse and horizon-crossing experiment](https://popjoy-geek.github.io/manifold/v2.1/#/spacetime/schwarzschild/science).

MANIFOLD is an interactive laboratory for geometry and general relativity. Its home page groups experiments into Geometry and Spacetime and shows previews rendered by the app. [Open the v2.0 release candidate](https://popjoy-geek.github.io/manifold/#/)

![MANIFOLD laboratory home page](readme-home.png)

The Geometry labs include a five-surface explorer and a gesture-controlled Geometry Sculptor. The Spacetime labs cover Minkowski spacetime, spacetime navigation, Schwarzschild spacetime and black hole optics, Kerr spacetime, white holes, wormholes, cosmology, and gravitational waves. The Inspector exposes quantities such as metrics, curvature, geodesics, parallel transport, light rays, clock readings, cosmological distances, and detector strain. Open the catalog for the language switcher, scientific explanations, and the scope of each model.

First-time visitors can start with the [user guide](docs/user-guide.md) or the [gesture guide](docs/gesture-guide.md). Use an open palm to change the view or pinch to select or sculpt. Mouse and touch provide equivalent controls. See the [scientific models](docs/scientific-models.md) for conventions and approximations and the [changelog](CHANGELOG.md) for release changes.

3D scenes require WebGL 2. Hand tracking requires a camera and a secure context, such as localhost or HTTPS. The optical images depend on emission, occlusion, and numerical convergence. The white-hole emission model, traversable wormhole model, and linear gravitational waves each have a specific domain of validity. See the [release candidate validation](docs/v2.0-stage12-final-validation.md) for the scope of performance and real-device checks. MANIFOLD’s original work is available under the [Apache License 2.0](LICENSE). See [deployment and attribution](docs/deployment.md) for third-party software, font, and model notices.

## Run locally

Run these commands from the `manifold/` directory with Node.js 22.12 or later.

```bash
npm ci
npm run dev
```

Open the address printed in the terminal on the same computer. The default is `http://127.0.0.1:5173/`.

```bash
npm test
npm run build
npm run preview
```

The production build is in `dist/`. The initial installation downloads the npm dependencies. At runtime, the app serves fonts, the hand-tracking model, and WASM locally. Run `npm run math:demo` to inspect spherical calculations in the terminal. The repository’s GitHub Actions workflow tests and publishes the site when changes are pushed to `main`.

## White Hole Explorer

Open [White Hole](https://popjoy-geek.github.io/manifold/#/spacetime/white-hole) from the catalog. The default experiment uses coral and gold trajectories to compare particles falling into a black hole with particles escaping from a white hole. Choose **Compare diagrams** to track the same event in the Penrose and Kruskal diagrams. Time runs toward the top in both diagrams. The experiment settings scroll independently below or beside the timeline.

The cosmic view shows particles, rays, and the selected event using the areal radius. In the side-by-side mathematical view, select the Penrose or Kruskal diagram and click a highlighted event to synchronize the other diagram and the Inspector. Drag to orbit and use the scroll wheel or a two-finger pinch to zoom. Dashed lines mark `r = 2M`. The luminous shell and starlight deflection are illustrative. Both views use the same integration samples. [Cosmic view validation](docs/v2.0-stage7-cinematic-white-hole-validation.md)

For a light ray or particle experiment, choose the launch region, click an event on the diagram or enter T and X, then select **Launch from this event**. In the two-event experiment, select A and B on the diagram to inspect radial causal reachability and the geodesic interval. The model uses the maximal analytic extension of eternal Schwarzschild spacetime. [Numerical limits and validation](docs/v2.0-stage7-white-hole-validation.md)

## Minkowski Explorer

Open [Minkowski Explorer](https://popjoy-geek.github.io/manifold/#/spacetime/minkowski) or choose **Spacetime Lab ↗** from the sphere lab. The default experiment compares two clocks that depart from the same event. After 5 seconds in the laboratory frame, a clock moving at 0.6c reads 4 seconds while the stationary clock reads 5 seconds.

Change the speed or laboratory time interval and choose **Run clock experiment**. A circle represents the moving clock and a square represents the stationary clock. Scrub or pause the timeline to update the diagram, clock readings, and event Inspector together. Settings and Inspector panels scroll independently on wide screens. On portrait phones, the panels scroll below the fixed diagram.

Switch between **S / S′** above the diagram to see the selected event from either frame. The Inspector lists all four coordinates in both frames. The β slider sets the relative frame velocity. The clock speed and laboratory time interval in the experiment settings determine the worldlines. Diagram axes use light-seconds and proper time is given in seconds. Switch between **English / 中文** to change the explanation language. Committed experiment settings are restored when switching labs within the same session.

## Spacetime Navigator

Open [Spacetime Navigator](https://popjoy-geek.github.io/manifold/#/spacetime/navigator) from the top of the Minkowski lab. The three views share the selected four-dimensional event. Choose **Ray C** to inspect a light ray propagating along y. With x on the horizontal axis in the 1+1 view, the ray projects onto the time axis while the Inspector still classifies it as null. Set the hidden axes to a fixed-coordinate slice with y = z = 0 to display only its departure event.

In the spatial slice, scrub the timeline to see where the worldlines intersect a constant coordinate-time surface. Use the arrow keys to step through samples and Home or End to reach either boundary. Enter initial events and velocities in the laboratory frame S. Select an event within a trajectory and change the velocity to create a piecewise trajectory. The camera is off by default. When enabled, one open palm moves the view and the distance between two open palms controls zoom.

## Schwarzschild Explorer

Open [Schwarzschild spacetime](https://popjoy-geek.github.io/manifold/#/spacetime/schwarzschild) from the Minkowski experiment settings or the Navigator. The default diagram shows the curved geometry of a constant-time spatial slice. In the two stationary clocks experiment, each marker stays at its own radius and the proper-time readings update together. Clock A, at the smaller radius, accumulates less proper time. Switching experiments updates the diagram and starts playback. The radius versus time diagram collects events at different times so you can compare worldlines. In the radial light-ray experiment, switch between inward and outward propagation. In the free-fall experiment, set Uφ = 0 for radial motion, then increase Uφ to see the particle’s azimuth change.

Inputs and axes use geometrized units. Time readings and areal radius can be displayed in SI units. Geodesic integration in the exterior static chart uses a safety boundary of `r = 2.2m`. The Inspector retains the integrated samples, the termination reason, and the analytical comparison. [Stage 4 mathematical and browser validation](docs/v2.0-stage4-validation.md)

### Horizon crossing and photon experiments

Choose the observer horizon-crossing experiment. During playback, switch the coordinate chart from Schwarzschild to **Eddington–Finkelstein** to follow P across `r = 2m`. The Inspector records P’s proper time, areal-radius difference, and tidal curvature. Pause inside the shaded region and emit two light rays in opposite radial directions from the current event to compare both rays with P. The common time `T = v − r` aligns events on different worldlines. The Eddington–Finkelstein integration stops at the last valid sample at `r = 0.5m` or at an earlier error threshold.

In the photon-sphere experiment, compare the circular orbit with the two radial perturbations. In the gravitational light-deflection experiment, try the weak-field, strong-scattering, critical, and capture presets. Returning to a previous advanced experiment restores its calculation and cursor. Changing the mass and running the experiment creates a new version of the physical model. [Stage 5 validation and manual acceptance checks](docs/v2.0-stage5-validation.md)

### Schwarzschild black hole optics

Open [Schwarzschild black hole optics](https://popjoy-geek.github.io/manifold/#/spacetime/schwarzschild/appearance) from the geometry or spacetime navigation. The default scene shows a particle on a circular orbit at `8M`. A dashed ring marks the received image of the particle. Use the timeline to pause, scrub, or loop playback. **Compare views** pairs the optical image with the 3D coordinate trajectory. The coordinate view shows the emission event and the optical view shows the signal arriving at the camera. Diamond markers for test rays appear in the coordinate view.

Open the science experiments panel and select an experiment to read its purpose and instructions. **Run alone** replaces the current scene, **Overlay run** adds to it, and **Update selected run** changes the selected experiment. Expand any Inspector readout to see its definition. The language switch is in the top-right corner. [Imaging method and numerical limits](docs/black-hole-appearance.md)

To use gestures, enable the camera in the science experiments panel. Hold your thumb and index finger apart and point with your index finger to move the cursor. It turns yellow over the particle, play button, or timeline. Touch your fingertips and pause until the cursor fills to indicate a detected pinch. Pinch over Play to pause or resume, or pinch and drag along the timeline to scrub. Release before the next pinch.

Move one open palm to orbit. Change the distance between two open palms to zoom. To modify a free-fall trajectory, select the particle and edit its initial conditions. Drag the yellow starting point or cyan velocity ring with the mouse or touch, then choose **Confirm and solve**. **Restore original run** reintegrates the experiment with its initial parameters.

## Kerr Explorer

Open [Kerr black hole](https://popjoy-geek.github.io/manifold/#/spacetime/kerr) and choose **Compare views** to see the optical and coordinate views together. Both share the viewing direction, zoom, and experiment samples. In a geodesic experiment, the gold line in the optical view connects images of localization flashes at sampled worldline events. The bright marker identifies the current event, with emission and arrival times displayed. Flashes in photon experiments are hypothetical beacons used to locate events.

Select a pixel in the optical view to trace its ray in the coordinate view. The Inspector reports the frequency shift, the image order from disk crossings, and the termination reason. The coordinate view shows the horizon, ergoregion, and frame-dragging arrows and supports prograde, retrograde, infall, and photon experiments. Use the χ = 0 comparison to see the zero-spin limit with the same camera. The camera is off by default. When enabled, an open palm rotates the camera and a pointed pinch selects an object. Hold two open palms steady, then move them apart to zoom in or closer to zoom out. The scroll wheel and field-of-view slider also zoom. [Kerr mathematical and Chrome validation](docs/v2.0-stage6-kerr-validation.md)

## Five surfaces

| Manifold | Coordinates and parameters | Experiments |
|---|---|---|
| Sphere | Colatitude θ, azimuth φ, radius R | Great circles, signed area of spherical loops, and holonomy. Compare coordinate representations of the same trajectory through stereographic projection, a 2D chart, or split view. |
| Euclidean plane | Cartesian coordinates x and y | Identity metric, straight geodesics, and parallel transport that preserves Cartesian components. |
| Cylinder | Periodic angle θ, height z, radius, and display height | The cylinder unwraps into a plane. Helical geodesics can cross the seam and the intrinsic Gaussian curvature is zero. |
| Saddle | Graph coordinates u and v, shape parameter a > 0 | z = (u²−v²)/(2a). The metric generally has a nonzero cross term and the Gaussian curvature is negative everywhere. |
| Torus | Periodic angles u and v, major radius R and minor radius r, with R > r > 0 | The inner equator has negative curvature and the outer equator has positive curvature. A drawn loop can wind independently in both directions, preserving winding numbers (m, n). |

All five labs provide the metric and inverse metric, Christoffel symbols, Gaussian curvature, geodesics, path length, parallel transport, and closed-loop holonomy. The general mathematics API also evaluates mixed-index and fully covariant Riemann tensors. The holonomy angle compares the starting and ending vectors in the same tangent space. A torus has zero total Gaussian curvature, and individual loops can have nonzero holonomy.

### Controls

1. Select a surface under **Manifold**. Click the surface or use the coordinate form to choose P. The sphere form uses degrees, while cylinder and torus angles use radians. The mathematical explanations are available in English and Chinese.
2. Use **Move P** to move the starting point while preserving the vector’s coordinate components. Use **Edit v** to change the vector. Use **Draw Path** to trace a path, then choose **Finish path** or **Close path** to transport the vector along it. **Clear path** removes the trace.
3. In **Orbit**, drag the background to rotate and use the wheel or a two-finger gesture to zoom. **Reset view** restores the camera and display layers while preserving the experiment. **Reset lab** clears the experiment, returns to the sphere, and stops the camera.
4. Select **Start camera** and grant permission. Open one hand, then pinch your thumb and index finger to move P. In **Orbit**, move an open palm to rotate. When both hands are visible, moving them apart or together controls zoom and takes priority over single-hand gestures. In the sphere’s 2D chart, one open palm pans and two hands zoom.

### Implementation and limits

The five-surface lab uses JavaScript ES modules, Three.js 0.187.0, KaTeX 0.19.1, MediaPipe Tasks Vision 1.2.3, and Vite 8.4.0. A common registry and store manage the surfaces. The sphere retains a spherical-coordinate geodesic solver and a two-chart transport method. The other surfaces share the general scene, geodesic, path, and holonomy implementation.

- Fixed-step RK4 has no adaptive error control. Read the results alongside the accepted duration, completion status, squared speed, and norm drift. Spherical-coordinate geodesics stop about 10⁻⁶ radians from the poles. Spherical transport uses overlapping charts to cross them.
- Numerical curvature estimates use two finite-difference step sizes and tensor symmetries. Near-zero curvature can produce a relative-accuracy warning. The torus becomes ill-conditioned as R approaches r and extreme coordinates can exceed double-precision evaluation limits.
- Integration and dragging preserve unwrapped angles. Very large winding counts are limited by floating-point spacing. If motion crosses more than half a turn between frames, the endpoints alone cannot determine a unique winding history. Torus picking maps a triangle-mesh hit back to the analytic surface, so silhouette accuracy depends on tessellation. Hand-drawn paths record up to 4,096 points.
- 3D requires WebGL 2. Camera tracking requires localhost or HTTPS, camera permission, and a camera. Lighting, occlusion, and on-device inference affect tracking. Software WebGL browser tests do not measure mobile GPU or camera frame rates.
- The geometry lab loads Three.js and KaTeX in separate chunks so the browser can cache them. The Three.js bundle is around 593 kB, which exceeds Vite’s 500 kB warning threshold. The MediaPipe engine and model load when the camera is enabled.

## Wormhole Explorer

Open [Wormhole Explorer](https://popjoy-geek.github.io/manifold/#/spacetime/wormhole) from the geometry or spacetime navigation. The default view displays light received near a traversable wormhole. The cyan star field belongs to Universe A and the amber field to Universe B. Click the view to inspect which side the light comes from and how far it winds around the throat.

Choose the observer crossing experiment, set the optical camera to follow the physical observer, and press Play. **Split view** shows the received starlight and the worldline’s current position on the spatial slice. Choose the non-traversable Einstein–Rosen bridge to compare the two-sided spatial embedding and causal diagram, or launch particles and light inward from either exterior. [Stage 8 mathematical validation, Chrome checks, and screenshots](docs/v2.0-stage8-wormhole-validation.md)

## Cosmology Explorer

Open [Cosmology Explorer](https://popjoy-geek.github.io/manifold/#/spacetime/cosmology) from the geometry or wormhole lab. Scrub the **Spatial survey** timeline to compare the proper distances of two comoving galaxies. In **Observer sky**, inspect the starlight arriving at the same reception time. Choose the light-signal experiment, set the emission scale factor, and launch playback to see the same light ray in cosmic-time and conformal-time diagrams. The model settings and Inspector scroll independently. [Stage 9 validation and screenshots](docs/v2.0-stage9-cosmology-validation.md)

## Gravitational Wave Lab

Open [Gravitational Wave Lab](https://popjoy-geek.github.io/manifold/#/spacetime/gravitational-waves) from the geometry or spacetime navigation. Select the Plus polarization and scrub to the middle of the wave packet. In the particle array, switch between TT coordinates and the local freely falling frame. Compare the same particle’s coordinates, proper distance, and tidal acceleration. Open the interferometer to see both arm readouts. At a peak strain of 10⁻²¹, the differential arm length of an aligned 4 km interferometer can change by 4 × 10⁻¹⁸ m.

Choose the binary signal and the source-and-detector view to compare an orbital segment and its emitted waveform. At the emission time, the distant detector is still waiting for the signal. At the arrival window, the panel shows travel time, received strain, and interference phase. Both views share a timeline and the controls scroll independently. [Stage 10 mathematical validation, Chrome checks, and screenshots](docs/v2.0-stage10-gravitational-waves-validation.md)

## Geometry Sculptor

Open [Geometry Sculptor](https://popjoy-geek.github.io/manifold/#/geometry/sculptor) from the geometry lab. The initial mesh is flat. In sculpting mode, hold a point on the mesh and drag up with a mouse or finger to raise a hill, or drag down to make a depression. Switch to orbit mode to rotate. Zoom with the wheel or a two-finger gesture. Releasing the mouse or lifting your finger completes a stroke that you can undo independently.

Select **Start hands** to use the camera. Hold both open palms toward the camera and pause, then move them apart to zoom in or together to zoom out. Remove one hand and open the remaining palm to return to one-handed sculpting. Point at the mesh and hold a pinch. Move the whole hand toward the camera to raise the surface or away to lower it, then release to keep the result. Each pinch recalibrates the palm width. If hand angle or lighting affects depth estimation, choose the vertical-motion alternative under **Hand depth input**.

Change the display to inspect Gaussian curvature, the tangent plane, geodesics, parallel transport, or the two-line comparison. Select the cylindrical ridge and compare K and H to see how a bent surface can still have zero Gaussian curvature. Saved surfaces retain their mathematical control points and can be restored from JSON for further editing. [Stage 11 mathematical validation, device tests, and screenshots](docs/v2.0-stage11-geometry-sculptor-validation.md)

## Historical v1.4.0 validation

The Stage 6 baseline was `c8a98c8`. It ran 261 tests under both Node.js 22.16.0 and 24.14.0. The release candidate passed 271 tests on each version. The added cases covered piecewise torus transport, partial spherical paths, vector-angle scaling, nonfinite diagnostics, invalid point selection, saddle picking, camera presets, and reset with an active pointer. They also checked metric speeds along paths and energy diagnostics with a zero reference value.

Production Chrome checks included rendering across all five surfaces, input forms for points and parameters, mouse path drawing and closure, reset with an active pointer, touch simulation at 390 px, bilingual help, and repeated switching. One active WebGL context remained after 29 scene creations. Real-device and camera checks for all five surfaces were confirmed before Stage 6. [Development history and acceptance results](docs/development-history.md)

### Build measurements

Vite reports decimal kB. Values are minified size / gzip size. The initial JS total includes only JavaScript requested at startup.

| Output | Stage 5 | Stage 6 |
|---|---:|---:|
| Application entry | 1,084.39 / 299.31 | 234.10 / 75.94 |
| Three.js | Included in entry | 592.57 / 146.95 |
| KaTeX JS | Included in entry | 259.05 / 77.67 |
| Initial JS total | 1,084.39 / 299.31 | 1,085.72 / 300.56 |
| MediaPipe JS, loaded when the camera starts | 153.67 / 45.28 | 153.67 / 45.28 |
| CSS | 50.80 / 13.43 | 50.80 / 13.43 |

The library hashes stayed the same after rebuilding with changes to the application code alone. A browser with a valid cache can reuse 224.62 kB of gzip-compressed library code. A cold load fetches all startup code.
