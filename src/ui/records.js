import { browserStorage, readStoredRecord, editStoredRecord } from './storage.js';
import { CHAPTERS } from '../data/story.js';
import { HEROES } from '../data/characters/index.js';
import { RETRO as R, ptext, pixelBox, navyBackground } from '../render/retro-ui.js';

const KEY = 'sn-recordes';
const COUNTERS = ['fights', 'wins', 'maxCombo', 'maxDamage', 'survival', 'perfects', 'fastest', 'supers'];
const number = n => (Number.isFinite(n) && n >= 0 ? n : 0);

/** Números guardados neste navegador. Valores estragados contam como zero. */
export function loadRecords(storage = browserStorage()) {
  const raw = readStoredRecord(KEY, storage), records = {};
  for (const key of COUNTERS) records[key] = number(raw[key]);
  return records;
}

const cleared = (progress, id) => (progress[id] || 0) >= CHAPTERS.length;
/** Conquistas: nome, o que fazer e a conta que libera. */
export const ACHIEVEMENTS = [
  { id: 'estreia', name: 'Primeiro show', how: 'Vença uma luta', done: r => r.wins >= 1 },
  { id: 'rodagem', name: 'Na estrada', how: 'Vença 25 lutas', done: r => r.wins >= 25 },
  { id: 'combo5', name: 'Pegou o ritmo', how: 'Combo de 5 acertos', done: r => r.maxCombo >= 5 },
  { id: 'combo10', name: 'Freestyle', how: 'Combo de 10 acertos', done: r => r.maxCombo >= 10 },
  { id: 'perfeito', name: 'Nem encostou', how: 'Vença uma luta sem levar dano', done: r => r.perfects >= 1 },
  { id: 'rapido', name: 'Passagem de som', how: 'Vença uma luta em até 30 segundos', done: r => r.fastest > 0 && r.fastest <= 30 },
  { id: 'super', name: 'Refrão', how: 'Solte 10 Supers de 3 barras', done: r => r.supers >= 10 },
  { id: 'resiste3', name: 'Bis', how: 'Vença 3 seguidas na Sobrevivência', done: r => r.survival >= 3 },
  { id: 'resiste8', name: 'Show que não acaba', how: 'Vença 8 seguidas na Sobrevivência', done: r => r.survival >= 8 },
  { id: 'belem', name: 'Belém está salva', how: 'Passe do capítulo 3 da História', done: (r, p) => Object.values(p).some(n => n >= 3) },
  { id: 'turne', name: 'Turnê completa', how: 'Termine a História', done: (r, p) => HEROES.some(h => cleared(p, h.id)) },
  { id: 'elenco', name: 'Salvadores Nacionais', how: 'Termine a História com os nove', done: (r, p) => HEROES.every(h => cleared(p, h.id)) },
];
export const unlocked = (records, progress) => ACHIEVEMENTS.filter(a => a.done(records, progress));
/** A cor alternativa é o prêmio de quem termina a História com aquele Salvador. */
export const hasPrizeColor = (progress, id) => cleared(progress, id);

/** Soma a luta aos recordes e devolve as conquistas que ela abriu. */
export function recordFight(fight, progress, storage = browserStorage()) {
  const before = loadRecords(storage), had = new Set(unlocked(before, progress).map(a => a.id));
  const next = { ...before, fights: before.fights + 1, wins: before.wins + (fight.won ? 1 : 0),
    maxCombo: Math.max(before.maxCombo, number(fight.maxCombo)), maxDamage: Math.max(before.maxDamage, number(fight.maxDamage)),
    supers: before.supers + number(fight.supers), survival: Math.max(before.survival, number(fight.survival)),
    perfects: before.perfects + (fight.won && fight.perfect ? 1 : 0),
    fastest: fight.won && fight.seconds > 0 ? Math.min(before.fastest || Infinity, fight.seconds) : before.fastest };
  for (const key of COUNTERS) if (next[key] !== before[key]) editStoredRecord(KEY, key, next[key], storage);
  return { records: next, opened: unlocked(next, progress).filter(a => !had.has(a.id)) };
}

export const recordRows = r => [
  ['LUTAS', String(r.fights)], ['VITÓRIAS', String(r.wins)],
  ['MAIOR COMBO', r.maxCombo ? `${r.maxCombo} ACERTOS` : '—'], ['MAIOR DANO EM COMBO', r.maxDamage ? String(r.maxDamage) : '—'],
  ['VITÓRIA MAIS RÁPIDA', r.fastest ? `${r.fastest} s` : '—'], ['SOBREVIVÊNCIA', `${r.survival} SEGUIDAS`],
];

export function drawRecords(c, a, keys) {
  const records = loadRecords(), done = new Set(unlocked(records, a.progress).map(x => x.id));
  navyBackground(c);
  ptext(c, 'RECORDES', 960, 70, 8, 'gold');
  recordRows(records).forEach(([label, value], i) => {
    const x = 60 + (i % 3) * 608, y = 135 + Math.floor(i / 3) * 100;
    pixelBox(c, x, y, 584, 86, '#000', R.yellow, 4);
    ptext(c, label, x + 22, y + 26, 3, 'cyan', 'left', 540); ptext(c, value, x + 22, y + 60, 4, 'creamOut', 'left', 540);
  });
  ptext(c, `CONQUISTAS  ${done.size} / ${ACHIEVEMENTS.length}`, 960, 372, 5, 'cyan');
  ACHIEVEMENTS.forEach((x, i) => {
    const won = done.has(x.id), bx = 60 + (i % 2) * 910, by = 410 + Math.floor(i / 2) * 96;
    pixelBox(c, bx, by, 890, 84, won ? '#2a1a04' : '#000428', won ? R.yellow : '#5878ff', 4);
    ptext(c, won ? '✓' : '•', bx + 42, by + 42, 5, won ? 'gold' : 'silver');
    ptext(c, x.name.toUpperCase(), bx + 84, by + 27, 4, won ? 'gold' : 'creamOut', 'left', 780);
    ptext(c, x.how.toUpperCase(), bx + 84, by + 60, 3, won ? 'cream' : 'silver', 'left', 780);
  });
  ptext(c, `${keys.pad ? '○' : 'ESC'} VOLTAR`, 960, 1030, 4, 'blue');
}
