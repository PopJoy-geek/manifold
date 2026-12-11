![MANIFOLD home page with the Schwarzschild optical observation and the Geometry Laboratory](readme-home.png)

**English** · [简体中文](README.zh-CN.md)

# MANIFOLD User Guide

**[Open the online laboratory](https://popjoy-geek.github.io/manifold/?lang=en#/)**

MANIFOLD is a browser-based laboratory for geometry and general relativity. Select a point on a surface, an event on a worldline, or a cell in a fluid simulation to inspect its coordinates and measurements and see how they were calculated. A mouse or touchscreen is enough to get started. You can enable the camera for hand control in supported labs.

[Find a lab](#start) · [Surfaces and sculpting](#geometry) · [Spacetime labs](#spacetime) · [Black hole comparison views](#blackhole) · [Calculations and precision](#math) · [Fluid dynamics](#fluids) · [Hand controls](#hands) · [Teaching and sharing](#classroom) · [Troubleshooting](#help)

<a id="start"></a>

## 1. Find a laboratory

1. On the home page, click **Explore the laboratories** or scroll down to the lab cards. Click a card to enter.
2. Inside a lab, open **Labs ☰ → Laboratories**. Choose a lab under **Geometry**, **Spacetime**, or **Hydrodynamics**. Select **MANIFOLD home** to return to the landing page.
3. To identify what you are looking at, open **Labs → Guide**. Where available, **What you see** identifies the objects in the diagram, **What to change** explains the controls, and **Advanced · mathematics and limits** gives the equations and their range of validity. Close the dialog with **×**.
4. To change the interface language, open **Labs → Settings → Language**. From Chinese, use **目录 → 设置 → 语言 → English**.

| What you want to do | Where to go |
| --- | --- |
| Place a point, trace a geodesic, or transport a vector | Geometry → [Geometry Explorer](https://popjoy-geek.github.io/manifold/?lang=en#/geometry/sphere) |
| Sculpt a surface and save its shape | Geometry → [Geometry Sculptor](https://popjoy-geek.github.io/manifold/?lang=en#/geometry/sculptor) |
| Run clocks, switch observers, or compare two events | Spacetime → [Minkowski Explorer](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/minkowski) or [Spacetime Navigator](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/navigator) |
| Follow black hole orbits, see a camera image, or cross a horizon | Spacetime → Schwarzschild Black Hole or Kerr Black Hole. Schwarzschild has separate pages for [optical observation](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/schwarzschild/appearance) and [horizon crossing and collapse](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/schwarzschild/science). |
| Read a causal diagram, follow starlight, or operate a detector | Spacetime → White Hole Explorer, Wormhole Explorer, Cosmology Explorer, or Gravitational Waves |
| Inspect jets, shocks, accretion, or published reference figures | Hydrodynamics → [Relativistic Hydrodynamics](https://popjoy-geek.github.io/manifold/?lang=en#/hydrodynamics) |
| Inspect a metric, curvature, or the Einstein tensor at a point | Select the point or event in its lab and open **Precision & workings**. In a fluid simulation, start with the cell inspector. |

<a id="geometry"></a>

## 2. Explore or sculpt a surface

### Geometry Explorer

| Task | Controls |
| --- | --- |
| Choose a surface | Under **Manifold**, select the sphere, Euclidean plane, cylinder, saddle, or torus. Set its shape parameters, then choose a point and vector. Switching surfaces starts a new selection. |
| Move the camera | Select **Orbit**, drag to rotate, and scroll to zoom. **Reset view** restores the camera while preserving the experiment. **Reset lab** clears the experiment. To change the physical size of the sphere, edit **Radius**. |
| Place or move P | Select **Move P** and click the surface. To place P precisely, enter the coordinates in the **Point** panel and apply them. The inspector updates at P. |
| Draw a geodesic | Place P and give the **Tangent Vector** a nonzero initial direction and magnitude. You can also drag it using **Edit v**. Set **Affine duration** to control how far the integration runs, and enable **Geodesic path** under **Display**. Editing P or the vector recalculates the path. |
| Compare sphere coordinates | **Coordinate system** selects the coordinates for inputs and readings. Under **Visualization**, choose **3D Sphere**, **2D Coordinate Chart**, or **Split View**. Both panes mark the same P. The 2D pane always plots stereographic coordinates u and v. Follow the curve there to read the projected positions along the surface path. Use **Fit chart** to bring it back into view. |
| Transport a vector | Under **Parallel Transport → Path**, select the current geodesic or a preset. For a custom path select **Draw Path**, drag on the surface, then choose **Finish path** or **Close path**. For completed closed paths, the inspector reports the angle through which the vector has turned on returning to its starting point. |
| Simplify the diagram | Under **Display**, toggle the coordinate grid, axes, tangent plane, vectors, and paths. Keep the layer you are discussing visible alongside its mathematical reading. |

### Geometry Sculptor

1. Choose a **Starting surface** and click **Sculpt**. Under **Brush**, select **Raise**, **Lower**, or **Smooth**. Adjust **Brush radius** and **Intensity**, then hold and drag vertically on the grid. Release to finish a stroke. **Undo** and **Redo** work one stroke at a time.
2. Use **Orbit** to see another side of the surface. Use **Pick P** to select a grid location, then expand **Geometry at P** or **Connection & curvature tensors**.
3. Under **Geometry experiments → Investigate**, select an experiment. For trajectories, set the initial tangent angle or transport path, then click **Launch**. Use **Play / pause** or the **Trajectory** slider to inspect a sample.
4. Under **My surfaces**, enter a name and click **Save new** to store the shape on this device. Use **Export JSON** to send it to a student or another computer. The recipient opens the Sculptor and chooses **Import JSON**.

<a id="spacetime"></a>

## 3. Use the spacetime labs

An **event** is a time and a place. A **worldline** traces the sequence of events along an object's motion. Select a worldline, then use the timeline or trajectory slider to inspect one event. Read the axis labels first. A spacetime diagram, a spatial slice, and an observer's sky each show a different aspect of the scene.

| Lab | What to operate | Where to read the result |
| --- | --- | --- |
| [Minkowski Explorer](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/minkowski) | Select a **Comparison experiment**. Enter the clock speed and lab duration, then click **Run clock experiment**. Play, pause, or drag **Experiment progress**. Switch between lab frame S and moving frame S′ to change observer. | The square marks the stationary clock and the dot marks the moving one. Read elapsed lab time and the **proper time** accumulated by each clock. Expand the numerical diagnostics for errors. |
| [Spacetime Navigator](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/navigator) | Select an observer, particle, or light ray. Click a trajectory or use the timeline to choose an event. Pin it as A and select a second event B. Switch between **Projection** and a **Fixed-coordinate section**. Select from the candidates when tracks overlap. | The inspector gives all four coordinates, the interval, and the causal relation. When two tracks cross on screen, check their hidden coordinates to see whether they meet at the same event. |
| [Schwarzschild Black Hole](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/schwarzschild) | Choose an experiment, set the initial radius and direction, and run it. Switch between the spatial view and the radius–time diagram. Scrub the timeline to select an event. | Use the spatial slice to inspect geometry and the radius–time plot to follow motion. Read coordinates and clock or ray measurements for the selected event. |
| [Horizon crossing and collapse](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/schwarzschild/science) | In the crossing experiment, drag the proper-time slider or click **Jump to horizon**. Use **Pin / unpin comparison** to keep a sky image for comparison. In collapse mode select **Initial**, **Horizon formation**, or **Surface crossing**. | Read radius and time under **Selected event**. Expand **Numerical diagnostics and convergence** to compare step sizes, or **Show calculation** to choose a chart, quantity, and component. |
| [White Hole Explorer](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/white-hole) | Select black hole capture or white hole escape. Switch between the Kruskal and Penrose diagrams or display both. To launch from a chosen event, select its region and radial direction before launching. | Drag the worldline timeline and inspect the event, region, and stopping condition. The cinematic view shows a visualization of the theoretical model. |
| [Wormhole Explorer](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/wormhole) | Choose the model and experiment, set the throat radius and initial position, and apply the launch conditions. Switch between the embedding, spacetime diagram, optical view, and comparison. | Use the worldline sample slider to inspect an event. Click the surface to probe its local geometry, then return to the worldline to resume inspecting the moving object. |
| [Cosmology Explorer](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/cosmology) | Select a cosmological model, target galaxy, and time. Switch among the galaxy survey, observer sky, and spacetime diagram. Use the time control to follow emission and reception. | The survey shows the spatial distribution. The observer sky shows the light arriving at the observer. Read the emission and reception times, redshift, and distances. Pause to inspect tensors at the current event. |
| [Gravitational Waves](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/gravitational-waves) | Select a waveform and polarization. Rotate the detector arms, switch between the particle array, propagation, and detector views, and increase the display gain to see small deformations. | The array shows relative displacement. The detector shows the arm responses. Read the emission and arrival windows on the waveform and the physical strain in the numerical readout. |

<a id="blackhole"></a>

## 4. Compare black hole trajectories and optical images

**Schwarzschild.** Open the optical observation page and choose **Science experiments**. Selecting a motion previews its description and initial conditions. Choose how to run it, then select **Compare views**. [Open Schwarzschild optical observation](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/schwarzschild/appearance)

| Control | What it does |
| --- | --- |
| **Run alone** | Replaces the objects in the scene with the selected experiment. |
| **Overlay run** | Adds a trajectory using the current inputs and keeps the existing objects visible. |
| **Update selected run** | Applies edited parameters to the existing run you selected. |
| **Compare views** | The coordinate pane tracks the object's position. The optical pane shows the image when its light reaches the camera. Select the same emitter to compare the emission and reception times. |

Radial light rays, horizon and interior rays, the photon sphere, and gravitational deflection use test rays. Follow the **diamond in the coordinate pane** to see a test ray move. To follow a bright moving image in the optical pane, run an emitting particle and check the light-path status at the selected sample.

**Kerr.** Select the coordinate or optical view, or use **Compare views** to put both on screen. Set spin χ and camera inclination, select an orbit or a photon experiment, and click **Show experiment trajectory**. Use **Play trajectory** or **Trajectory sample** to choose an event. Click a ray in the optical pane to trace its path in the coordinate diagram. Use the zero-spin comparison and restore the spin when finished. [Open Kerr Black Hole](https://popjoy-geek.github.io/manifold/?lang=en#/spacetime/kerr)

<a id="math"></a>

## 5. Inspect a calculation and its precision

1. **Identify what you are measuring.** Select P on a surface, an event in a spacetime diagram, or a cell in a fluid grid. Pause playback to compare the image and reading at the same instant.
2. **Open Precision & workings** where available. Select a quantity, check its model, coordinates, inputs, and units, then read the equation and numerical substitution. For the physical interpretation, open **Labs → Guide**.
3. **Inspect a tensor component.** Expand **Geometry derivation · metric to Einstein tensor**. The metric converts coordinate differences into lengths or spacetime intervals. The connection governs how vectors are transported. Curvature describes the local bending of the geometry. Enable **Research view · trace components**, select a matrix entry, and follow its dependencies through Ricci and Riemann curvature, the connection, and metric derivatives. Available quantities depend on the model.
4. **Check the precision.** Compare the computed value with its analytical reference where available. In **Step refinement study**, check which quantity is being tested, then compare the values for different step sizes. For a partial or unresolved result, read the last valid sample and stopping condition before interpreting the output.

<a id="fluids"></a>

## 6. Run a relativistic fluid simulation

Use the theory, geometry, and numerical methods tabs for background. Use **Experiments**, **Benchmarks**, and the interactive evolution tab to operate the plots. [Open Relativistic Hydrodynamics](https://popjoy-geek.github.io/manifold/?lang=en#/hydrodynamics)

1. Select a paper case from the traveling wave, 2D Riemann problems, shock–bubble interactions, jet, Michel accretion, or black hole wind accretion. Read the configuration and initial parameters before choosing a data source.
2. For a live grid, choose **Educational finite volume**, select the grid size and field, then click **Step** or **Play**. Pause to browse computed frames. The analytical mode evaluates a known solution where available. Paper references show published figures and tables. The traveling-wave research DGSEM option lists independent solver runs.
3. Click a colored grid cell. The inspector gives its position, density, pressure, velocity, and background geometry. Expand the explanation beneath the readings for definitions. On a phone, switch between the settings and point inspector below the plot.
4. Open **Scientific plot settings** to change color limits, grid lines, and streamlines. Before comparing plots, match the time, field, and color scale. Use **Compare analytical field** where available, or open **Benchmarks** for the published error tables. [Open Benchmarks](https://popjoy-geek.github.io/manifold/?lang=en#/hydrodynamics/benchmarks)
5. Choose **Export data** to save the current numerical grid. To measure an individual cell after viewing a paper figure, switch back to a source that provides grid data.

<a id="hands"></a>

## 7. Use hand controls

In a supported lab, click the camera or hand-control button and allow camera access. Start with your whole hand in view, palm facing the camera and fingers spread. Hold steady briefly before making a gesture.

| Action | Gesture |
| --- | --- |
| Rotate the view | Select the orbit or observation tool. Move one open palm slowly left, right, up, or down. In a 2D chart, follow the page hint for panning. |
| Pick up and drag | Select the point, vector, or sculpting tool. Aim with your index finger and touch your thumb and index fingertips together. Keep them pinched to drag. Separate them to release. |
| Zoom with two hands | In a view with two-hand zoom, hold both open palms toward the camera. Pause, then spread them apart to zoom in or bring them together to zoom out. |
| Sculpt | Aim at the grid and pinch. Move toward the camera to lift the surface or away to lower it. Under **Hand depth input**, you can also select **Vertical drag fallback**. |

If tracking drops, release the pinch, bring the whole hand back into view, open the palm, and aim again. Click **Stop** or **Stop camera** when finished. Camera frames and hand landmarks are processed in your browser. [Hand controls by laboratory](docs/gesture-guide.en.md)

<a id="classroom"></a>

## 8. Project, copy, and share an experiment

- **Project a view.** Open the lab, select **Labs → Settings → Toggle fullscreen**, then pause and scrub to the event you want to discuss. Scroll inside the text panel to read calculations while keeping the plot visible. Scrolling over a plot generally zooms the camera.
- **Change the classroom display.** Switch language under **Labs → Settings → Language**. On a slower projector computer, set **Optical and 3D render resolution** to **Economy**. This adjusts drawing resolution. Check numerical precision in the calculation panel.
- **Copy readings.** Select the object and expand the measurements you want, then open **Labs → Guide → Copy current readings**. If clipboard access is restricted, select and copy the text from the dialog.
- **Share with students.** Copy the complete address, including the language parameter and the lab path after the hash. To reproduce the same measurement, send the model, chart, parameters, selected time or coordinates along with the link. Send a Sculptor JSON file or exported fluid data when sharing a custom surface or simulation state.

<a id="help"></a>

## 9. Troubleshooting

| What you see | What to do |
| --- | --- |
| The old trajectory remains after editing inputs. | Apply the experiment's inputs. Use **Run clock experiment** for clocks, **Run alone** or **Update selected run** in Schwarzschild optics, or the launch button in the wormhole lab. Check messages next to the inputs before scrubbing the timeline. |
| The surface or 2D sphere plot has moved out of view. | Click **Reset view**, or **Fit chart** for the stereographic plane. |
| The inspector is empty. | Select P, a valid event on the worldline, or a fluid cell. If coordinates are outside the chart domain, select another point or switch charts where available. |
| Only one black hole pane shows the motion. | For a test ray, follow the diamond in the coordinate view. For an emitting object, check whether a light path to the camera has been resolved for the current sample. |
| Pinching does nothing. | Check camera permission and the active tool. Aim at a selectable target, release, and pinch again. You can also use the mouse or numeric inputs. |
