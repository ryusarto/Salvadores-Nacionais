import { SYS } from '../../src/data/system.js';
import { validateAuthoredTwelveTimeline } from '../../src/render/authored-twelve-timing.js';
const cycles = { parado: 80, andar: 28, 'andar-tras': 28, correr: 16, tonto: 48 };
const durations = {
  agachar: 12, 'defesa-em-pe': 12, 'defesa-agachado': 12, 'defesa-no-ar': 12,
  recuo: SYS.BACKDASH.frames, 'escape-agarrao': 20,
  'recuperacao-rolamento': SYS.TECH_ROLL.frames, 'recuperacao-rolamento-tras': SYS.TECH_ROLL.frames,
  'tonto-colapso': SYS.CRUMPLE, caido: 18, levantar: SYS.KNOCKDOWN.wakeup, vitoria: 36,
};
const physics = new Set(['pulo', 'dano-alto', 'dano-baixo', 'dano-no-ar']);

/** A new move cannot silently change the physical unit of an existing hero. */
export function validateHeroArtUnits(actions) {
  const errors = [], units = new Map();
  for (const action of actions) {
    const id = action.character;
    if (action.exportScale !== .88 || action.cell?.join() !== '768,768' || action.foot?.join() !== '384,700') {
      errors.push('Incompatible cell/root/export unit: ' + id);
    }
    if (!(Number.isFinite(action.runtimeScale) && action.runtimeScale > 0 && action.runtimeScale <= 1)) {
      errors.push('Invalid physical runtime unit: ' + id);
    } else if (units.has(id) && units.get(id) !== action.runtimeScale) {
      errors.push('Mixed physical runtime units for hero: ' + id);
    } else units.set(id, action.runtimeScale);
  }
  return errors;
}

/** State clocks come from the renderer/core contract, never a delivery's claim. */
export function validateHeroActionTiming(accepted, move) {
  if (accepted.action.startsWith('golpe-')) return move ? validateAuthoredTwelveTimeline(accepted.timeline, move) : ['Unknown real move.'];
  if (physics.has(accepted.action)) {
    return accepted.timingMode === 'physics' && !accepted.timeline && !accepted.cycleFrames && !accepted.duration
      ? [] : ['This state follows physics/stun phases; a linear SF timeline is not compatible.'];
  }
  const cycle = cycles[accepted.action], duration = durations[accepted.action];
  if (!cycle && !duration) return ['Unknown state timing contract.'];
  if (cycle ? accepted.cycleFrames !== cycle || accepted.duration != null : accepted.duration !== duration || accepted.cycleFrames != null) return ['State timing differs from its existing renderer/core contract.'];
  return validateAuthoredTwelveTimeline(accepted.timeline, cycle || duration);
}
