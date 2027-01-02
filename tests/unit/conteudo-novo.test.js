import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES, BOSSES, ALL } from '../../src/data/characters/index.js';
import { CHAPTERS, heroReply, chapterLesson, SECRET_RIVAL } from '../../src/data/story.js';
import { createRunAt, currentFight, winFight, openSecretFight, talkLines, continueFight, closingPages, saveCheckpoint, resumeRun } from '../../src/ui/story.js';
import { PAIR_LINES } from '../../src/data/banter.js';
import { banterEvents as banter } from '../../src/ui/banter.js';
import { loadRecords, recordFight, ACHIEVEMENTS, hasPrizeColor } from '../../src/ui/records.js';
import { createSurvival, nextSurvivalFight, survivalDifficulty, surviveFight } from '../../src/ui/survival.js';
import { creditTracks } from '../../src/ui/credits.js';
import { impactStyle, heroStyle } from '../../src/render/impact-fx.js';
import { borrowedArtView, moveArtWindow, animFor } from '../../src/render/anim.js';
import { fight } from './helpers.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

test('todo Salvador tem um golpe único com → + Forte', () => {
  const names = HEROES.map(h => h.moves['6H']?.name);
  assert.ok(names.every(Boolean)); assert.equal(new Set(names).size, HEROES.length);
});

test('cada Salvador responde a cada chefe com uma frase só sua', () => {
  const all = HEROES.flatMap(h => BOSSES.map(b => heroReply(h.id, b.id)));
  assert.ok(all.every(Boolean)); assert.equal(new Set(all).size, all.length);
});

test('cada capítulo apresenta um sistema da luta, com a tecla em uso', () => {
  const lessons = CHAPTERS.map(ch => chapterLesson(ch.boss, { G: 'I', H: 'L', T: 'O', X: 'P' }));
  assert.ok(lessons.every(l => l.startsWith('NOVO NESTE CAPÍTULO') && !l.includes('{')));
  assert.equal(new Set(lessons).size, CHAPTERS.length);
  assert.match(chapterLesson('zanata', {}, true), /DEF/);
});

test('rival secreto aparece só depois dos capítulos 3 e 6, sem Continuar', () => {
  for (const hero of HEROES) for (let ch = 0; ch < CHAPTERS.length; ch++) {
    const run = createRunAt(hero.id, ch, ch);
    assert.equal(winFight(run), 'cleared');
    assert.equal(openSecretFight(run), ch === 2 || ch === 5);
    if (ch !== 2 && ch !== 5) continue;
    const rival = currentFight(run).foe;
    assert.equal(rival, SECRET_RIVAL[hero.id]); assert.notEqual(rival, hero.id);
    const lines = talkLines(run, {});
    assert.ok(lines.length >= 4 && lines.every(l => l.say && !l.say.includes('{')));
    assert.ok(lines.every(l => !l.who || [hero.id, rival].includes(l.who)));
    assert.equal(winFight(run), 'cleared'); assert.equal(openSecretFight(run), false);
    assert.ok(closingPages(run, ALL[hero.id].name).length);
  }
  const run = createRunAt('majis', 2, 2); continueFight(run); winFight(run);
  assert.equal(openSecretFight(run), false);
});

test('fechar o jogo no rival secreto não prende a turnê', () => {
  const storage = memory(), run = createRunAt('majis', 2, 3);
  winFight(run); openSecretFight(run); saveCheckpoint(run, storage);
  const back = resumeRun('majis', { majis: 3 }, 'bosses', storage);
  assert.equal(back.idx, 0); assert.equal(back.chapter, 3);
});

test('duplas com história falam no começo e no fim do round', () => {
  for (const key of Object.keys(PAIR_LINES)) {
    const [a, b] = key.split('|'), st = fight(a, b);
    st.phase = 'intro'; st.round = 1; st.events = [];
    st.pf = 8; assert.equal(banter(st, {}).length, 1, key);
    st.pf = 58; assert.equal(banter(st, {}).length, 1, key);
    st.phase = 'fight'; st.events = [{ t: 'ko', side: 1, x: 0 }];
    assert.equal(banter(st, {})[0].str, PAIR_LINES[key].win[a], key);
  }
});

test('recordes somam lutas, guardam o melhor e abrem conquistas uma vez', () => {
  const storage = memory();
  const first = recordFight({ won: true, maxCombo: 6, maxDamage: 3000, supers: 1, seconds: 28, perfect: true }, {}, storage);
  assert.deepEqual(first.opened.map(a => a.id).sort(), ['combo5', 'estreia', 'perfeito', 'rapido']);
  const second = recordFight({ won: false, maxCombo: 3, seconds: 5 }, {}, storage);
  assert.equal(second.opened.length, 0);
  const r = loadRecords(storage);
  assert.deepEqual([r.fights, r.wins, r.maxCombo, r.fastest], [2, 1, 6, 28]);
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, ACHIEVEMENTS.length);
  assert.ok(!hasPrizeColor({ franco: 6 }, 'franco')); assert.ok(hasPrizeColor({ franco: 7 }, 'franco'));
});

test('recordes estragados contam como zero', () => {
  const storage = memory(); storage.setItem('sn-recordes', '{"wins":"muitas","maxCombo":-3}');
  const r = loadRecords(storage); assert.equal(r.wins, 0); assert.equal(r.maxCombo, 0);
});

test('Sobrevivência: rival novo, CPU mais forte e vida que não volta inteira', () => {
  const run = createSurvival(), stages = [{ id: 'a' }, { id: 'b' }];
  let last = null;
  for (let i = 0; i < 30; i++) { const { foe } = nextSurvivalFight(run, HEROES, stages, 'franco'); assert.notEqual(foe.id, last); assert.notEqual(foe.id, 'franco'); last = foe.id; }
  const levels = [0, 2, 4, 6, 20].map(n => survivalDifficulty(n).level);
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b)); assert.ok(levels[4] > levels[0]);
  surviveFight(run, { hp: 1000, maxHp: 10000, super: 50 });
  assert.equal(run.wins, 1); assert.equal(run.hp, 4000); assert.equal(run.super, 50);
});

test('cada Salvador tem cor própria de impacto', () => {
  assert.equal(new Set(HEROES.map(h => JSON.stringify(heroStyle(h.id)))).size, HEROES.length);
  assert.ok(impactStyle('franco', { power: 'H' }));
  assert.ok(Array.isArray(creditTracks({})));
});

test('golpe com desenho emprestado mostra o contato no instante real do acerto', () => {
  for (const h of HEROES) for (const [key, m] of Object.entries(h.moves)) {
    if (!m.art) continue;
    const base = h.moves[m.art], [first, last] = moveArtWindow(base), at = sf => borrowedArtView({ ch: h, state: 'attack', move: m, moveKey: key, sf });
    assert.equal(at(m.hits[0].from).sf, first, h.id); assert.equal(at(m.hits.at(-1).to).sf, last, h.id);
    assert.ok(at(m.hits[0].from - 1).sf < first); assert.ok(at(m.hits.at(-1).to + 1).sf > last);
    let before = -1; for (let sf = 0; sf < m.total; sf++) { const v = at(sf).sf; assert.ok(v >= before && v < base.total); before = v; }
    assert.equal(animFor({ ch: h, state: 'attack', move: m, moveKey: key, sf: 3, face: 1 }, 0).name, 'golpe-' + m.art);
  }
});
