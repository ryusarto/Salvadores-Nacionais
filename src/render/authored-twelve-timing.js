const validDrawing = value => Number.isInteger(value) && value >= 0 && value < 12;

/** Offline delivery validation; coverage includes the optional held subcycle. */
export function validateAuthoredTwelveTimeline(timeline, duration) {
  const errors = [];
  if (!Array.isArray(timeline?.sfToDrawing) || timeline.sfToDrawing.length !== duration || !Array.from(timeline.sfToDrawing).every(validDrawing)) errors.push('Expected one valid drawing index for each simulation frame.');
  const hold = timeline?.hold;
  if (hold && (!Array.isArray(hold.drawings) || !hold.drawings.length || !Array.from(hold.drawings).every(validDrawing) || !Number.isInteger(hold.sfPerDrawing) || hold.sfPerDrawing < 1)) errors.push('Invalid held drawing subcycle.');
  if (!errors.length && new Set([...timeline.sfToDrawing, ...(hold?.drawings || [])]).size !== 12) errors.push('Some of the twelve drawings are unreachable.');
  return errors;
}

/** Explicit art-only indices. Never advances a simulation or projectile clock. */
export function authoredTwelveProgress(f, animation) {
  const libraries = f.ch?.spriteArtTimelines;
  if (!libraries) return null;
  const attack = f.state === 'attack' && f.move;
  const action = attack ? 'golpe-' + f.moveKey + (f.move.isTurbo ? '-turbo' : '') : animation.name;
  const timeline = (libraries[f.face < 0 ? 'left' : 'right'] ?? libraries.both)?.[action];
  if (!timeline?.sfToDrawing?.length) return null;
  const sf = Number.isFinite(f.sf) ? Math.max(0, Math.floor(f.sf)) : 0;
  let index;
  if (attack && f.move.hold && sf === f.move.hold.at && timeline.hold) {
    const h = timeline.hold;
    if (!h.drawings?.length || !Number.isInteger(h.sfPerDrawing) || h.sfPerDrawing < 1) return null;
    index = h.drawings[Math.floor(Math.max(0, f.holdT || 0) / h.sfPerDrawing) % h.drawings.length];
  } else {
    const at = animation.loop && !attack ? sf % timeline.sfToDrawing.length : Math.min(sf, timeline.sfToDrawing.length - 1);
    index = timeline.sfToDrawing[at];
  }
  // Interior point avoids floating-point rounding down at a cell boundary.
  return validDrawing(index) ? (index + .001) / 12 : null;
}
