# Schwarzschild optical preview

Open `#/spacetime/schwarzschild/appearance` in the running application. Drag horizontally to orbit, drag vertically to change inclination, and scroll to change the vertical field of view. Inclination is measured from the disk normal. Changing the camera radius moves the static observer and recalculates its light paths. Changing the field of view changes the lens. Camera reset preserves the disk and imaging settings.

**Optical appearance** shows the disk, lensed sky and received images of active timelike sources. Use **Compare views** above the image to display optical and coordinate views together. Narrow screens stack the two panes. Both use one WebGL context and one camera pose. **Lensed sky & shadow** removes disk emission and absorption so the capture boundary can be measured. **Disk image order** colours equatorial crossings along the backward ray, starting with slate for the first crossing, amber for the next, and mint for later crossings. A crossing inside the empty central disk cavity contributes zero emission. The scientific overlay gives the radii in Schwarzschild areal coordinates and the angular size of the shadow on the observer's sky.

## Image formation

All lengths and times are expressed in units of the mass with G = c = M = 1. For a static camera at R, a ray launched at angle α to the inward radial direction has impact parameter b = R sin(α) / √(1 − 2/R). In the plane of each ray, with u = M/r and plane angle ψ,

    u″ = 3u² − u
    u(0) = 1/R
    u′(0) = √(1/b² − u²(1 − 2u))

A worker integrates this equation with RK4 and records u through both ingoing and outgoing legs. The terminal event is the horizon at u = 1/2 or escape at u = 0. The two sets of impact parameters cluster quadratically on opposite sides of b = 3√3. The fragment shader interpolates within each family, intersects each path with a thin angular slab and samples the procedural celestial sphere in the asymptotic escape direction. Light that reaches the horizon has zero background radiance. The event horizon at 2M and the unstable photon sphere at 3M are distinct from the apparent critical curve. For the default camera radius of 42M its angular radius is 6.9346°.

The default emitting annulus extends from the ISCO at 6M to 19M. Gas follows circular Keplerian rotation with Ω = r^(-3/2). Gravitational and kinematic frequency shifts give g = √(1 − 3/r) / [√(1 − 2/R) (1 − Ω L/E)]. Front-to-back emission uses a g³ specific-intensity weight. The radial emissivity follows r^(-3) [1 − √(r_in/r)]. Differential rotation advects a periodic turbulent texture. Near-critical rays can cross the emitting annulus several times, resolving narrow higher-order arcs along the shadow. The rendering uses selective subpixel sampling, filtered star radiance, separable bloom and filmic tone mapping. For background on real-time rendering with precomputed Schwarzschild light paths, see [Bruneton, 2020](https://arxiv.org/abs/2010.08735).

## Moving sources and light travel time

At each pixel the backward ray defines a sequence of events on the observer’s past light cone. In mass units let p = du/dψ. The radial first integral gives b²p² = 1 − b²u²f, with f = 1 − 2u. The coordinate time per unit angle is 1/(bu²f). Subtracting the absolute tortoise-radius increment leaves the regular derivative b/(1 + b|p|). The worker integrates this term alongside u and p. To recover the flight time Δt, add the absolute change of r* = r + 2 log(r/2 − 1) along each radial leg. A scattered ray has two such legs after its turning point. An exactly radial ingoing camera ray reaches an exterior event at Δt = r*(R) − r*(r).

The CPU packs accepted timelike worldlines and their dense segment midpoints into a floating-point texture. Exterior EF events use t = v − r*. The last exterior interval is refined down to a centre radius of 2.0001M. The GPU intersects each camera ray with finite emitting patches around the moving worldline. The current experiments have constant central colatitude. Three conical sections sample each patch across a half-width of 0.075 radian and fractional radial half-width of 0.075. For b ≤ 0.1M, where the first angular lookup interval is too coarse, a central radial section samples the same source. Two-point Gaussian quadrature in inverse radius integrates both angle and regular flight time in this narrow cone. The b = 0 limit reproduces the radial formula above.

At an intersection the shader evaluates the source at **tₑ = tₒ − Δt**. It checks the accepted emission interval, the spatial footprint, exterior radius and timelike normalization. Following the ray through successive windings yields distinct images of one object. The nearest emitting surface supplies its brightness. Foreground disk layers attenuate that light. A captured backward ray can still encounter an exterior foreground source before it reaches the horizon.

The observed frequency ratio is g = (−k·uₒ)/(−k·uₑ). A stationary emitter produces g = √[f(rₑ)/f(R)]. A moving source uses its interpolated four-velocity and the ray direction at emission. The emitted specific intensity is taken as uniform in frequency over the displayed band and weighted by g³. Colours identify the scientific objects. The inspector reports the frequency ratio, the local clock reading at emission, the coordinate propagation delay, and the two coordinate times.

## Experiments and controls

The page opens with a looping timelike circular orbit at 8M. The dashed locator identifies the selected source at its traced image. Open **Experiments** to read the guide for each setup. **Run alone** replaces the scene, **Overlay run** adds another run, and **Update selected run** recalculates just the chosen experiment. Choosing a setup previews it. Each inspector term expands to show its definition and how to interpret the value. Use the visibility checkbox for the selected object. Removing a run removes its associated objects. Both views use the same accepted trajectories.

| Experiment | Optical observer | 3D coordinate trajectories |
| --- | --- | --- |
| Static clocks | The received clock readings refer to emission at each radius. | Compare proper times at equal coordinate time. |
| Radial light | A test photon has zero emissivity. | Follow ingoing and outgoing radial segments. |
| Free fall | Direct and winding images show radiation from different events. | Inspect radial fall, nonradial motion or the circular preset at 8M. |
| Horizon crossing | Later exterior emissions arrive delayed and redshifted. | The exterior track ends visually at the opaque horizon. The inspector follows the solution in ingoing EF coordinates. |
| EF radial light | Test photons have zero emissivity. | Inspect both future radial directions, including their interior data. |
| Photon sphere | The orbiting test photon has zero emissivity. | Compare a tangential launch at 3M with a perturbed launch. |
| Light bending | The diagnostic ray has zero emissivity. | Compare scattering and capture. |

In **3D coordinate trajectories** the timeline samples equal exterior Schwarzschild t, or T = v − r if the scene contains EF solutions. The inspector also shows the integration parameter and available proper time. Meshes, direction arrows and tracks use depth testing against an opaque sphere at 2M. The wire grid marks the photon sphere at 3M. The Euclidean display map is r(sin θ cos φ, cos θ, sin θ sin φ). Its distances are coordinate display distances. Curved spatial lengths require the metric. Draft equatorial launches can be dragged before recalculation.

In **Optical observer** the time input sets reception coordinate time tₒ/M. A static observer at R measures elapsed proper time √f(R) Δtₒ. Switching views preserves the coordinate event and the calculated trajectory. To inspect a particular emission, select its event on the coordinate timeline, switch to optical, choose the image order and use **Receive light from selected event**. Order 0 follows the direct branch. Order 1 takes the opposite way around the hole. Subsequent orders wind farther. The order selector navigates the inspector and arrival control. The shader renders all resolvable branches together. A click or tap on an image samples the ray through the chosen pixel. Optical playback spans the endpoint arrivals for the selected image order. The reception input also accepts times outside that interval. A blank exposure can mean that no accepted emission reaches the observer at that instant.

In **Compare views** the shared playhead selects a coordinate event. The optical pane uses the selected image branch to find its reception time. A test ray appears only in the coordinate pane. If another visible emitter has an event on the same time slice, its labelled arrival sets the optical exposure. Otherwise only the optical background is shown. Launching a test-ray experiment from the optical view opens the comparison automatically.

## Accuracy and limits

- The transfer texture has 1536 impact columns, 640 angular samples and a termination row. It stores inverse radius, radial slope and the time residual. Shading stops at 5π and considers up to five disk crossings. The angular cutoff, finite emitting surface samples, linear interpolation, floating-point precision and pixel size limit the faintest and narrowest images. Grazing, near-aligned and very late images can be undersampled. A perfectly aligned Einstein ring has no unique image centre for branch selection.
- Centre events at r < 2.0001M are excluded from the source atlas. Emission surfaces and their velocities are also checked at the actual ray intersection. Interior trajectories remain available in the EF inspector. There is no extrapolation of the centre beyond the integrated interval.
- The camera covers the inward-looking field of view from a static observer at 34–80M. Moving it changes the family of static viewpoints. The animated gas and procedural star field retain the cinematic model. The disk uses one animation time per image. Only the scientific sources have retarded dynamics. The model omits spectral radiative transfer, scattering media, rotation of the black hole, and plasma dynamics.
- One WebGL 2 context serves both views. The pixel budget is 1.15 million. Source data is prepared on experiment or visibility changes. Source and branch counts are retained within the documented ray range and GPU texture/addressing limits. Exceeding source capacity raises a visible error. Camera permission and inference are only needed for hand input.

## Verification and hand input

Run `npm test` and `npm run build`. The tests compare time transfer against radial null travel time, independent EF integration across a turning point, and refinement near the critical orbit. Other cases compare weak-field deflection, the flat-space retarded limit, the analytic static frequency shift, and the moving-source ratio dτₑ/dτₒ for radial and circular motion.

With the production preview running, use `scripts/verify-physical-optics.mjs` to compare lit and source-hidden Chrome pixels at predicted direct and winding images, test the opaque horizon and measure active playback cadence. `scripts/verify-appearance-browser.mjs` measures the shadow along 24 directions and checks camera, disk, resize and fallback. `scripts/verify-appearance-motion-browser.mjs` checks experiment controls, picking, camera startup and navigation cleanup. Set `PLAYWRIGHT_MODULE` and `CHROME_PATH` for local Chrome, and optionally `APPEARANCE_SCREENSHOTS` to a directory outside the repository.

On the Apple M5 test machine, Chrome 158 on Metal reported about 60 animation callbacks/s during playback with one moving source. The paused-disk source test compared direct and secondary image pixels against the same exposure with the source hidden. The sky-only shadow measurement had a maximum error of 1.37 pixels over 24 directions. In a separate local Node 24 measurement, building the 15,753,216-byte transfer table at 42M took 15.5 ms. These measurements describe this camera, scene and machine.

**Start camera** acquires the app-wide lease and loads the shared MediaPipe model. An open palm orbits. Two open palms zoom. Point to aim and pinch to select an image or coordinate object. Pinch over the timeline to scrub. In coordinate launch-edit mode the same gesture moves the draft handle. Releasing or losing tracking clears the gesture. Closing the panel, hiding the page or navigating away stops the camera. Mouse, touch and typed initial conditions remain available. The browser fixtures use a synthetic stream. Live hand recognition requires a separate operator test.
