const distance = (a, b, aspect) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
const valid = (hand) => hand?.length === 21 && hand.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

// Pure temporal recognition. Camera frames never leave the browser.
// Pinch distances are normalized by palm width, with separate on/off
// thresholds. Every new/reacquired hand must open before it can grab.
export function createGestureRecognizer({ reportPinchIntent = false } = {}) {
  let tracks = [];
  let lastTime = null;
  let nextId = 1;
  function reset() { tracks = []; lastTime = null; }
  function recognize(result, time, aspect = 1) {
    if (lastTime !== null && (time - lastTime > 250 || time <= lastTime)) reset();
    const dt = lastTime === null ? 33 : time - lastTime;
    lastTime = time;
    const hands = (result.landmarks ?? []).filter(valid).slice(0, 2);
    // Crossing/overlapping wrists are ambiguous: release instead of swapping.
    if (hands.length === 2 && distance(hands[0][0], hands[1][0], aspect) < 0.08) {
      tracks = [];
      return [];
    }
    const pairs = [];
    hands.forEach((hand, h) => tracks.forEach((track, t) => pairs.push({ h, t, d: distance(hand[0], track.wrist, aspect) })));
    pairs.sort((a, b) => a.d - b.d);
    const assigned = new Map();
    const used = new Set();
    for (const { h, t, d } of pairs) {
      if (d < 0.22 && !assigned.has(h) && !used.has(t)) { assigned.set(h, tracks[t]); used.add(t); }
    }
    const next = [];
    const pointers = [];
    hands.forEach((hand, index) => {
      const palm = distance(hand[5], hand[17], aspect);
      if (palm < 0.025) return;
      const ratio = distance(hand[4], hand[8], aspect) / palm;
      const track = assigned.get(index) ?? { id: nextId++, armed: false, pinching: false, since: null, cursor: null, palmSince: null, palmCursor: null };
      track.wrist = { ...hand[0] };
      if (ratio > 0.45) { track.armed = true; track.pinching = false; track.since = null; }
      else if (ratio < 0.28 && track.armed && !track.pinching) {
        track.since ??= time;
        if (time - track.since >= 70) track.pinching = true;
      } else if (!track.pinching) track.since = null;
      const target = { x: 1 - hand[8].x, y: hand[8].y };
      if (target.x < 0 || target.x > 1 || target.y < 0 || target.y > 1) return;
      const alpha = 1 - Math.exp(-dt / 60);
      const palmTarget = {
        x: 1 - (hand[0].x + hand[5].x + hand[9].x + hand[13].x + hand[17].x) / 5,
        y: (hand[0].y + hand[5].y + hand[9].y + hand[13].y + hand[17].y) / 5,
      };
      track.palmCursor = track.palmCursor ? {
        x: track.palmCursor.x + alpha * (palmTarget.x - track.palmCursor.x),
        y: track.palmCursor.y + alpha * (palmTarget.y - track.palmCursor.y),
      } : palmTarget;
      // All four fingers extended and thumb separated: a deliberate open palm,
      // distinct from index pointing. Dwell prevents a brief release from orbiting.
      const extended = [8, 12, 16, 20].every((tip) => distance(hand[tip], hand[0], aspect) > 1.12 * distance(hand[tip - 2], hand[0], aspect));
      if (extended && ratio > 0.6 && !track.pinching) track.palmSince ??= time;
      else track.palmSince = null;
      const openPalm = track.palmSince !== null && time - track.palmSince >= 200;
      track.cursor = track.cursor ? {
        x: track.cursor.x + alpha * (target.x - track.cursor.x),
        y: track.cursor.y + alpha * (target.y - track.cursor.y),
      } : target;
      next.push(track);
      const pointing = distance(hand[8], hand[0], aspect) > 1.12 * distance(hand[6], hand[0], aspect);
      const fist=reportPinchIntent && [8,12,16,20].every(tip=>
        distance(hand[tip],hand[0],aspect)<.91*distance(hand[tip-2],hand[0],aspect));
      if(fist){track.armed=false;track.pinching=false;track.since=null;}
      const closing = ratio <= 0.45;
      if (pointing || track.pinching || (reportPinchIntent && (closing || fist))) {
        const pointer = { id: track.id, ...track.cursor, pinching: track.pinching, openPalm, palm: { ...track.palmCursor } };
        if (reportPinchIntent) pointer.phase = fist ? 'fist' : track.pinching ? 'held' : !track.armed ? 'unarmed' : closing ? 'closing' : 'aim';
        pointers.push(pointer);
      }
    });
    tracks = next;
    return pointers;
  }
  return { recognize, reset };
}
