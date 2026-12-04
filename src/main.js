import 'katex/dist/katex.min.css';
import './styles/main.css';
import { createStore } from './app/store.js';
import { createModelSelector } from './app/model.js';
import { createExplorerScene } from './scene/createExplorerScene.js';
import { mountLayout } from './ui/layout.js';
import { bindToolbar } from './ui/toolbar.js';
import { bindInspector } from './ui/inspector.js';
import { bindCameraPanel } from './ui/cameraPanel.js';
import { createCoordinateSelector } from './app/coordinateModel.js';
import { bindTransformationPanel } from './ui/transformationPanel.js';
import { bindChartView } from './ui/chartView.js';
import { bindMathHelp } from './ui/mathHelp.js';

const root = document.querySelector('#app');
const store = createStore();
const getModel = createModelSelector();
const getCoordinates = createCoordinateSelector(getModel);
const unmount = mountLayout(root);
const unbindMathHelp = bindMathHelp(root, store);
const unbind = bindToolbar(root, store, getModel, getCoordinates);
const unbindInspector = bindInspector(root, store, getModel, getCoordinates);
const unbindTransformation = bindTransformationPanel(root, store, getModel, getCoordinates);
const unbindChart = bindChartView(root, store, getCoordinates, getModel);
let scene;
let unbindCamera;
let sceneSwitchQueued = false;

try {
  scene = createExplorerScene(root.querySelector('#viewport'), store, getModel);
  unbindCamera = bindCameraPanel(root, store);
} catch (error) {
  console.error('MANIFOLD could not initialize its 3D scene:', error);
  root.querySelector('[data-render-error]').hidden = false;
  store.dispatch({ type: 'camera/status', status: 'Unavailable' });
  root.querySelector('[data-hand-start]').disabled = true;
}

const unbindSceneSwitch = store.subscribe((_state, command) => {
  if (command.type !== 'manifold/select' || sceneSwitchQueued) return;
  sceneSwitchQueued = true;
  queueMicrotask(() => {
    sceneSwitchQueued = false;
    if (!scene) return;
    scene.dispose();
    scene = createExplorerScene(root.querySelector('#viewport'), store, getModel);
  });
});

function dispose() {
  unbindSceneSwitch();
  unbindCamera?.();
  scene?.dispose();
  unbind();
  unbindInspector();
  unbindTransformation();
  unbindChart();
  unbindMathHelp();
  unmount();
}

// Vite may replace this module without unloading the page. Dispose listeners,
// GPU resources, observers, and animation frames before mounting a new scene.
if (import.meta.hot) import.meta.hot.dispose(dispose);
