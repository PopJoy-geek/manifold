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
