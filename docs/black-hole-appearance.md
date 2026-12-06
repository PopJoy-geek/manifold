# Schwarzschild optical preview

Open `#/spacetime/schwarzschild/appearance` in the running application. Drag horizontally to orbit, drag vertically to change inclination, and scroll to change the vertical field of view. Inclination is measured from the disk normal. Changing the camera radius moves the static observer and recalculates its light paths. Changing the field of view changes the lens. Camera reset preserves the disk and imaging settings.

**Optical appearance** shows the disk and lensed sky. **Lensed sky & shadow** removes disk emission and absorption so the capture boundary can be measured. **Disk image order** colours equatorial crossings along the backward ray, starting with slate for the first crossing, amber for the next, and mint for later crossings. A crossing inside the empty central disk cavity contributes zero emission. The scientific overlay gives the radii in Schwarzschild areal coordinates and the angular size of the shadow on the observer's sky.

## Image formation

All lengths and times are expressed in units of the mass with G = c = M = 1. For a static camera at R, a ray launched at angle α to the inward radial direction has impact parameter b = R sin(α) / √(1 − 2/R). In the plane of each ray, with u = M/r and plane angle ψ,

    u″ = 3u² − u
    u(0) = 1/R
    u′(0) = √(1/b² − u²(1 − 2u))

A worker integrates this equation with RK4 and records u through both ingoing and outgoing legs. The terminal event is the horizon at u = 1/2 or escape at u = 0. The two sets of impact parameters cluster quadratically on opposite sides of b = 3√3. The fragment shader interpolates within each family, intersects each path with a thin angular slab and samples the procedural celestial sphere in the asymptotic escape direction. Light that reaches the horizon has zero background radiance. The event horizon at 2M and the unstable photon sphere at 3M are distinct from the apparent critical curve. For the default camera radius of 42M its angular radius is 6.9346°.

The default emitting annulus extends from the ISCO at 6M to 19M. Gas follows circular Keplerian rotation with Ω = r^(-3/2). Gravitational and kinematic frequency shifts give g = √(1 − 3/r) / [√(1 − 2/R) (1 − Ω L/E)]. Front-to-back emission uses a g³ specific-intensity weight. The radial emissivity follows r^(-3) [1 − √(r_in/r)]. Differential rotation advects a periodic turbulent texture. Near-critical rays can cross the emitting annulus several times, resolving narrow higher-order arcs along the shadow. The rendering uses selective subpixel sampling, filtered star radiance, separable bloom and filmic tone mapping. For background on real-time rendering with precomputed Schwarzschild light paths, see [Bruneton, 2020](https://arxiv.org/abs/2010.08735).

## Accuracy and limits

- The transfer texture has 1536 impact columns, 640 angle samples and one termination row. Integration stops at 5π and shading considers up to five disk crossings. A path still orbiting at the angular cutoff has no unresolved sky contribution. Successively narrower subrings fall below the lookup table or screen resolution.
- The radial profile, three thickness samples per crossing, optical depths, temperature palette and star sizes are rendering models. This preview has stationary emission statistics and uses one animation time per image. It omits light-travel-time offsets, spectral radiative transfer, plasma dynamics and scattering. It is suitable for exploring ray geometry and relative appearance.
- The camera is static outside the hole at 34–80M. Dragging or automatic orbiting changes the family of static viewpoints. This scene does not simulate the retina of a freely falling observer. On a narrow display the field of view control and camera radius can be used to fit the disk.
- WebGL 2 is required. On initialization failure or context loss the preview shows a bilingual error and retains navigation. The renderer caps its pixel budget at 1.15 million. Disk and star textures and capture tables are generated locally. No image assets, camera permission or inference runtime are needed.

## Verification

Run `npm test` and `npm run build`. With the production preview running, use `scripts/verify-appearance-browser.mjs` with the same external Playwright module and Chrome executable as the existing browser tests. Set `APPEARANCE_SCREENSHOTS` to a directory outside the repository to save review images. The script selects Metal by default on this project's Mac workstation. Set `GL_BACKEND` for another ANGLE backend.

The tests compare the reduced null equation with independent Stage 5 ingoing EF geodesic samples through pericentre, check a disk intersection, RK4 refinement, the capture threshold and the transfer texture. The browser test measures the sky-only shadow on 24 radial directions and checks the camera, disk controls, diagnostics, resize, cleanup, fallback and animation cadence. The branch keeps this demo separate from the existing mathematical views pending visual review.

## Scientific motion and hand controls

Open **Experiments** in the top right. The first visit displays two static clocks. Choose another experiment and select **Run experiment** to start a new scene or **Add to scene** to preserve existing objects. Selecting an object loads its initial conditions and exposes **Recalculate**. Dragging the dashed handle in launch edit mode changes an equatorial draft. The previous solution remains available while the draft is edited. Removing a selected experiment removes all of that run's objects, including both clocks from a clock comparison.

| Experiment | What to inspect |
| --- | --- |
| Static clocks | Scrub at an exterior Schwarzschild time t. The clocks share t and have different elapsed τ. A static worldline projects to one spatial point. |
| Radial light | Choose ingoing or outgoing. Add both as separate runs to compare propagation and the signed slope dr/dt. The exterior solver stops at its existing safety boundary. |
| Free fall | Compare Uᵠ = 0 to a nonzero azimuthal velocity. The 8M circular preset uses the analytic circular launch conditions and the same Stage 4 integrator for a complete orbit. |
| Horizon crossing | Inspect the EF coordinates, proper time and the dashed interior track after r = 2m. The menu can emit both EF radial directions from the selected event. |
| EF radial light | Compare both directions below the horizon. Neither local future radial direction increases r there. |
| Photon sphere | The exact tangential launch winds at 3m. Set a nonzero Δr/m to examine the response to a radial perturbation. |
| Light bending | An inward launch with b/m = 6 turns and heads outward, while b/m = 4 crosses the horizon. The scene displays the accepted portion of the path. |

Each scene has one geometric mass m. The experiment inputs use the original internal length and time units. The overlay normalizes coordinate radii by m so they align with the optical render's M units. View controls affect the optical and coordinate camera. They leave the experiment's mass and accepted trajectory data intact.

With only static-chart solutions the playhead is Schwarzschild t. Adding any EF solution switches all tracks to T = v − r using the existing history mapping. Each marker is visible only during its accepted time interval. Two runs with disjoint coordinate intervals appear at different times. The slider continuously samples accepted segments using the existing dense interpolants and causal checks. If an interpolant fails the causal check, the previous accepted sample is shown and identified in the Inspector. At 1×, the playhead traverses the current combined interval in about eight wall-clock seconds. The animation of disk texture is controlled independently. A clock-hand revolution represents one internal unit of elapsed proper time.

Glyphs and tracks use the 3D coordinate mapping r(sin θ cos φ, cos θ, sin θ sin φ) and the same camera orientation, radius and field of view as the optical render. The lines connect coordinate-space samples, with arrows for increasing integration parameter. They are drawn over the optical image so that interior events can be inspected. Neither the glyphs nor the time cursor represent an optical arrival time. At or inside the horizon the Inspector shows EF data and omits the local static-observer speed and Schwarzschild t. Integration retains the engine's original chart boundaries and EF numerical cutoff.

The page starts without a camera or hand model. **Start camera** acquires the app-wide device lease and loads the existing local MediaPipe model. An open palm orbits after the existing recognition dwell. Two open palms have priority and establish a fresh zoom baseline. Point with the index finger to highlight an object. Pinch once to select, or pinch over the timeline and drag horizontally. In launch edit mode the same gesture moves the dashed equatorial handle. Releasing or losing tracking clears the active gesture. The camera also stops when the panel closes, the page is hidden or the route changes. Clicking or tapping glyphs, dragging the viewport, using the range slider, and typing initial conditions provide alternatives.

Use `scripts/verify-appearance-motion-browser.mjs` for Chrome acceptance and screenshots. Its video source is synthetic. It checks that the real model loads lazily once, the camera track stops at navigation and the WebGL context is released. The automated tests exercise gesture dispatch. Verify actual hand inference with a real webcam and an operator by testing palm orbit, two-palm zoom, pinch-select, timeline drag and hand loss in Chrome.
