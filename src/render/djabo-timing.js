import { DJ } from '../data/characters/djabo.js';

// Visual event memory never changes combat state or invents transformation hitstun.
const transformations = new WeakMap();
export function beginDjaboTransform(f) {
  if (f?.ch?.id === 'djabo' && f.ch.form === 2) transformations.set(f, DJ.transformFrames);
}

export function djaboTransformAnimation(f) {
  const duration = transformations.get(f);
  if (!duration) return null;
  if (f.state !== 'frozen' || f.stun <= 0 || f.sf >= duration) {
    transformations.delete(f);
    return null;
  }
  const p = Math.max(0, Math.min(.999, f.sf / duration));
  return { name: 'transformacao', p, index: Math.floor(p * 12) };
}
