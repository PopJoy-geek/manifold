// Some mobile keyboards shrink only the visual viewport. Keep both the plot
// and the scrollable controls within the part of the screen above the keyboard.
export function fitVisibleViewport(root) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  const resize = () => {
    if (viewport.scale === 1) root.style.setProperty('--lab-height', viewport.height + 'px');
  };
  resize();
  viewport.addEventListener('resize', resize);
  return () => {
    viewport.removeEventListener('resize', resize);
    root.style.removeProperty('--lab-height');
  };
}
