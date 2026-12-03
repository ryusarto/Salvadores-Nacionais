/** Presentation metadata only: both forms retain the simulation id `djabo`. */
export const DJABO_FACING_PACKS = {
  politico: { right: 'djabo-politico', left: 'djabo-politico-esquerda' },
  demonio: { right: 'djabo-demonio', left: 'djabo-demonio-esquerda' },
};

// Zero-based contact cues in the authored strips; anticipation counts vary.
export const DJABO_CONTACT_DRAWINGS = {
  '2H': { right: 5, left: 5 },
  '6M': { right: 6, left: 6 },
  jL: { right: 4, left: 5 },
};

export const DJABO_SPRITE_PROFILE = {
  spriteProfile: 'twelve-frame',
  spriteFxProfile: 'twelve-frame',
  spriteFxMaxDecoded: 6,
  spriteRecovery: true,
  // The match can start after its essential poses; remaining strips warm in background.
  spriteWarmAll: false,
  spriteAdditionalPacks: Object.values(DJABO_FACING_PACKS).flatMap(Object.values),
};
