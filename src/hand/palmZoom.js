// Keep the camera baseline tied to the same two stable, open palms.
export function createPalmZoom(zoom) {
  let pair = null;
  function reset() {
    if (pair) zoom.reset();
    pair = null;
  }
  function update(pointers, aspect) {
    const palms = pointers.filter(p => p.openPalm).sort((a, b) => a.id - b.id);
    if (palms.length !== 2) { reset(); return; }
    const [a, b] = palms;
    const span = Math.hypot((a.palm.x - b.palm.x) * aspect, a.palm.y - b.palm.y);
    if (span < .04) { reset(); return; }
    if (!pair || pair.first !== a.id || pair.second !== b.id) {
      pair = {first: a.id, second: b.id, span};
      zoom.handle({kind: 'zoom', phase: 'begin'});
    } else {
      zoom.handle({kind: 'zoom', phase: 'move', ratio: span / pair.span});
    }
  }
  return {update, reset};
}
