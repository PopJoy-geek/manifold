import { createScene as createSphereScene } from './createScene.js';
import { createGenericSurfaceScene } from './genericSurfaceScene.js';

export function createExplorerScene(container, store, getModel) {
  return store.getState().manifoldId === 'sphere'
    ? createSphereScene(container, store, getModel)
    : createGenericSurfaceScene(container, store, getModel);
}

export function bindExplorerScene(store, mount) {
  let manifoldId = store.getState().manifoldId;
  let scene = mount();
  // Store dispatches are serialized. Replace the scene within the same
  // notification so a later reset or teardown cannot race a queued mount.
  const unsubscribe = store.subscribe(state => {
    if (state.manifoldId === manifoldId) return;
    manifoldId = state.manifoldId;
    scene.dispose();
    scene = mount();
  });
  return () => {
    unsubscribe();
    scene?.dispose();
    scene = null;
  };
}
