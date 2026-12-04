import { compareCoordinates } from '../math/coordinateComparison.js';

// Key on the physical model; chart/view/hand-status changes never rerun RK4
// or rebuild thousands of projected samples.
export function createCoordinateSelector(getModel) {
  let previous, comparison;
  return state => {
    const model=getModel(state);
    if(model?.manifoldId && model.manifoldId!=='sphere')return null;
    if(model?.trajectory!==previous?.trajectory||model?.point!==previous?.point){ previous=model; comparison=compareCoordinates(model); }
    return comparison ?? null;
  };
}
