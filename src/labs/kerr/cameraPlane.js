// In a narrow comparison pane, fit the same angular span across its short
// edge so switching layouts does not crop the centre of the experiment.
export const fieldSpan=(width,height,view)=>view==='dual'?Math.min(width,height):height;
