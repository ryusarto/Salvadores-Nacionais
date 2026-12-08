import test from 'node:test';
import assert from 'node:assert/strict';
import dney from '../../src/data/characters/dney.js';
import franco from '../../src/data/characters/franco.js';
import { spriteProgress } from '../../src/render/sprite-timing.js';
import { validateAuthoredTwelveTimeline as validate } from '../../src/render/authored-twelve-timing.js';

const animation = { name: 'unused', p: 0 };
const drawing = f => Math.floor(spriteProgress(f, animation) * 12);
const fighter = (key, timeline) => ({ ch: { ...dney, spriteProfile: 'twelve-frame', spriteArtTimelines: { both: { ['golpe-' + key]: timeline } } }, state: 'attack', move: dney.moves[key], moveKey: key, face: 1, sf: 0, holdT: 0 });

test('explicit art timeline shows all twelve drawings in a real fifteen-SF normal without mutating combat', () => {
  const timeline = { sfToDrawing: [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 10, 10, 11] };
  const f = fighter('5L', timeline), before = JSON.stringify(f.move);
  assert.deepEqual(validate(timeline, f.move.total), []);
  const indices = Array.from({ length: f.move.total }, (_, sf) => drawing({ ...f, sf }));
  assert.equal(new Set(indices).size, 12);
  assert.equal(indices[f.move.hits[0].from], 4);
  assert.equal(indices[f.move.hits[0].to], 6);
  assert.equal(JSON.stringify(f.move), before);
});

test('reload cycles only the held drawings and exits into recovery when simulation SF resumes', () => {
  const frames = Array.from({ length: dney.moves['2S'].total }, (_, sf) => sf < 12 ? Math.min(3, Math.floor(sf / 3)) : sf <= 13 ? 4 : Math.min(11, 9 + Math.floor((sf - 14) / 4)));
  const timeline = { sfToDrawing: frames, hold: { drawings: [4, 5, 6, 7, 8, 7, 6, 5], sfPerDrawing: 1 } };
  const f = fighter('2S', timeline);
  assert.deepEqual(validate(timeline, f.move.total), []);
  assert.deepEqual(Array.from({ length: 8 }, (_, holdT) => drawing({ ...f, sf: 13, holdT })), timeline.hold.drawings);
  assert.equal(drawing({ ...f, sf: 14, holdT: 50 }), 9);
  assert.equal(drawing({ ...f, sf: 24, holdT: 60 }), 11);
  const held = { ...f, sf: 13, holdT: 5 }, counters = [held.sf, held.holdT];
  for (let i = 0; i < 20; i++) assert.equal(drawing(held), 7, 'rendering cannot advance a held subcycle');
  assert.deepEqual([held.sf, held.holdT], counters);
});

test('each real SA1 release can select its own contact pose instead of one linear first-to-last span', () => {
  const move = dney.moves.SA1;
  const frames = Array.from({ length: move.total }, (_, sf) => sf < 9 ? Math.min(3, Math.floor(sf / 3)) : sf <= 32 ? 3 : sf < 48 ? 10 : 11);
  move.spawn.forEach((s, i) => frames[s.at] = 4 + i);
  const timeline = { sfToDrawing: frames }, f = fighter('SA1', timeline);
  assert.deepEqual(validate(timeline, move.total), []);
  assert.deepEqual(move.spawn.map(s => drawing({ ...f, sf: s.at })), [4, 5, 6, 7, 8, 9]);
  assert.equal(drawing({ ...f, sf: 10 }), 3, 'a gap may select authored aim/recoil recovery');
});

test('left and turbo maps are independent; existing unconfigured Franco retains its original timeline', () => {
  const f = fighter('5L', { sfToDrawing: Array(15).fill(4) });
  f.ch.spriteArtTimelines = { right: { 'golpe-5L': { sfToDrawing: [4] }, 'golpe-5L-turbo': { sfToDrawing: [8] } }, left: { 'golpe-5L': { sfToDrawing: [6] } } };
  assert.equal(drawing(f), 4); assert.equal(drawing({ ...f, face: -1 }), 6);
  assert.equal(drawing({ ...f, move: { ...f.move, isTurbo: true } }), 8);
  const original = { ch: franco, state: 'attack', move: franco.moves['5L'], moveKey: '5L', sf: 6 };
  assert.equal(spriteProgress(original, animation), spriteProgress({ ...original, ch: { ...franco, spriteArtTimelines: {} } }, animation));
});

test('delivery validation refuses unreachable drawings, wrong durations and invalid hold loops', () => {
  assert.ok(validate({ sfToDrawing: Array(15).fill(4) }, 15).some(e => /unreachable/.test(e)));
  assert.ok(validate({ sfToDrawing: [12] }, 15).length);
  assert.ok(validate({ sfToDrawing: Array.from({ length: 12 }, (_, i) => i), hold: { drawings: [4], sfPerDrawing: 0 } }, 12).length);
});
