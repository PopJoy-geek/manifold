import { bindGeometryLanguage } from '../../ui/geometryLanguage.js';
import 'katex/dist/katex.min.css';
import { createStore } from '../../app/store.js';
import { createModelSelector } from '../../app/model.js';
import { bindExplorerScene, createExplorerScene } from '../../scene/createExplorerScene.js';
import { mountLayout } from '../../ui/layout.js';
import { bindToolbar } from '../../ui/toolbar.js';
import { bindInspector } from '../../ui/inspector.js';
import { bindCameraPanel } from '../../ui/cameraPanel.js';
import { createCoordinateSelector } from '../../app/coordinateModel.js';
import { bindTransformationPanel } from '../../ui/transformationPanel.js';
import { bindChartView } from '../../ui/chartView.js';
import { bindMathHelp } from '../../ui/mathHelp.js';

export const createSession = createStore;

export function mount(root, { session: store, route, devices, navigate, current, language }) {
  const cleanups = [];
  let disposed = false;
  const updateRoute = ({ model }) => {
    if (model && model !== store.getState().manifoldId) store.dispatch({ type: 'manifold/select', id: model });
  };
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const cleanup of cleanups.reverse()) cleanup();
    store.dispatch({ type: 'path/end' });
  }
  try {
    updateRoute(route);
    const getModel = createModelSelector();
    const getCoordinates = createCoordinateSelector(getModel);
    cleanups.push(mountLayout(root));
    cleanups.push(bindMathHelp(root, store, language));
    cleanups.push(bindToolbar(root, store, getModel, getCoordinates,language));
    cleanups.push(bindInspector(root, store, getModel, getCoordinates,language));
    cleanups.push(bindTransformationPanel(root, store, getModel, getCoordinates));
    cleanups.push(bindChartView(root, store, getCoordinates, getModel));
    try {
      cleanups.push(bindExplorerScene(store, () => createExplorerScene(root.querySelector('#viewport'), store, getModel)));
      cleanups.push(bindCameraPanel(root, store, devices));
    } catch (error) {
      console.error('MANIFOLD could not initialize its 3D scene:', error);
      root.querySelector('[data-render-error]').hidden = false;
      store.dispatch({ type: 'camera/status', status: 'Unavailable' });
      root.querySelector('[data-hand-start]').disabled = true;
    }
    cleanups.push(store.subscribe((state, command) => {
      if (current() && ['manifold/select', 'lab/reset'].includes(command.type)) navigate('#/geometry/' + state.manifoldId);
    }));
    cleanups.push(bindGeometryLanguage(root,language));
    document.title = 'MANIFOLD — Geometry Laboratory';
    return { updateRoute, dispose, scienceState: () => ({model:getModel(store.getState()), comparison:getCoordinates(store.getState())}) };
  } catch (error) {
    dispose();
    throw error;
  }
}
