import { createScene as createSphereScene } from './createScene.js';
import { createGenericSurfaceScene } from './genericSurfaceScene.js';

export function createExplorerScene(container, store, getModel) {
  return store.getState().manifoldId === 'sphere'
    ? createSphereScene(container, store, getModel)
    : createGenericSurfaceScene(container, store, getModel);
}
