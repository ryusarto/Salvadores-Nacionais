/** Includes alternate forms without changing a fighter's simulation identity. */
export function characterSpriteBases(ch) {
  return [...new Set([ch.id, ...Object.values(ch.spriteFacingPacks || {}), ...(ch.spriteAdditionalPacks || [])])];
}
