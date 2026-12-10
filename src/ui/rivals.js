import { HEROES, BOSSES } from '../data/characters/index.js';
import { CHAPTERS } from '../data/story.js';
import { loadProgress } from './story.js';

/** Stable display slots: locked bosses retain a place without exposing their portraits. */
export const rivalRoster = () => [...HEROES, ...BOSSES, null];
export const rivalUnlockChapter = ch => ch?.boss ? CHAPTERS.findIndex(chapter => chapter.boss === ch.id) + 1 : 0;
export function isRivalLocked(ch, progress = loadProgress()) {
  const chapter = rivalUnlockChapter(ch);
  const cleared = Math.max(0, ...HEROES.map(hero => {
    const value = progress?.[hero.id];
    return Number.isInteger(value) && value >= 0 ? Math.min(value, CHAPTERS.length) : 0;
  }));
  return chapter > cleared;
}
/** Only victories with a known Salvador unlock bosses, including in old saves. */
export function availableRivals(progress = loadProgress()) {
  return rivalRoster().filter(ch => !isRivalLocked(ch, progress));
}
