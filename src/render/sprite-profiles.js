import { characterSpriteBases } from './sprite-pack-ids.js';

/** Character metadata, including FX and independent facing packs, drives registration. */
export function spriteOptions(id, characters, metadata = {}) {
  const ch = characters.find(ch => characterSpriteBases(ch).some(base => [base, `${base}-fx`, `fx-${base}`].includes(id)));
  const effects = id.startsWith('fx-') || id.endsWith('-fx');
  const profile = metadata[id]?.profile || (effects ? ch?.spriteFxProfile || (ch?.spriteProfile !== 'twelve-frame' ? ch?.spriteProfile : undefined) : ch?.spriteProfile);
  const twelve = profile === 'twelve-frame';
  const ten = profile === 'ten-frame', six = profile === 'six-frame';
  return {
    // Pai has five simultaneous persistent FX (zone, shield, fury, two HUD icons).
    lazy: true, maxDecoded: ['pai-fujao-fx','laranjao-fx'].includes(id) ? 10 : twelve ? effects ? ch?.spriteFxMaxDecoded || 1 : ch?.spriteBodyMaxDecoded || 1 : effects ? 4 : ten ? 8 : 6,
    trueAlpha: twelve || ten || six, frames: twelve ? 12 : ten ? 10 : six ? 6 : 4,
    cellSize: twelve || ten ? 768 : six ? 500 : undefined,
    preload: [], prefetch: false, pinIdle: !twelve, material: !twelve, warmAll: twelve && ch?.spriteWarmAll !== false,
  };
}
