import test from 'node:test';
import assert from 'node:assert/strict';
import dney from '../../src/data/characters/dney.js';
import { HERO_ART_ACTIONS } from '../../src/data/hero-art-actions.js';
import { spriteAttachmentPoint } from '../../src/render/sprite-attachments.js';
import { registerSprites, drawSprite, getSpriteAttachment } from '../../src/render/sprites.js';

const pointClose = (actual, expected) => { assert.ok(actual); for (const key of ['x', 'y']) assert.ok(Math.abs(actual[key] - expected[key]) < 1e-9, key); };

test('native left optical landmarks cancel the caller mirror without mirroring the body twice', () => {
  const attachments = [{ eyes: [404, 100] }];
  pointClose(spriteAttachmentPoint({ attachments, index: 0, size: 768 * .768 }, 'eyes'), { x: 20 * .768, y: -600 * .768 });
  pointClose(spriteAttachmentPoint({ attachments, index: 0, size: 768 * .768, nativeLeft: true }, 'eyes'), { x: -20 * .768, y: -600 * .768 });
  assert.equal(spriteAttachmentPoint({ attachments, index: 1, size: 768 }, 'eyes'), null);
  assert.equal(spriteAttachmentPoint({ attachments: [{ eyes: [-1, 100] }], index: 0, size: 768 }, 'eyes'), null);
});

test('effects read the actual drawn sample; delayed atlases cannot attach a laser to legacy art', async t => {
  const previous = { Image: globalThis.Image, fetch: globalThis.fetch };
  const oldIdle = HERO_ART_ACTIONS.dney.parado.right, oldSuper = HERO_ART_ACTIONS.dney['golpe-SA3'];
  t.after(() => { Object.assign(globalThis, previous); HERO_ART_ACTIONS.dney.parado.right = oldIdle; if (oldSuper) HERO_ART_ACTIONS.dney['golpe-SA3'] = oldSuper; else delete HERO_ART_ACTIONS.dney['golpe-SA3']; });
  let complete;
  globalThis.Image = class {
    naturalWidth = 9216; naturalHeight = 768; width = 9216; height = 768;
    set src(url) { if (url === 'delayed-super') complete = () => this.onload(); else queueMicrotask(() => this.onload()); }
  };
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
  const attachments = Array.from({ length: 12 }, (_, i) => ({ eyes: [400 + i, 100 + i] }));
  HERO_ART_ACTIONS.dney.parado.right = { ...oldIdle, attachments };
  HERO_ART_ACTIONS.dney['golpe-SA3'] = { right: { pack: 'attachment-super-test', runtimeScale: .768, attachments } };
  const opts = { trueAlpha: true, material: false, frames: 12, prefetch: false };
  await registerSprites('dney-hd12', { parado: 'native-idle' }, opts);
  await registerSprites('dney', { 'golpe-SA3': 'legacy-super' }, opts);
  await registerSprites('attachment-super-test', { 'golpe-SA3': 'delayed-super' }, { ...opts, lazy: true, preload: [] });
  const c = { save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, drawImage() {} };
  const f = { ch: dney, state: 'idle', sf: 40, face: 1, y: 0, vx: 0, vy: 0 };
  assert.equal(drawSprite(c, f, 0), true);
  pointClose(getSpriteAttachment(f, 'eyes', 'parado'), { x: 22 * .768, y: -594 * .768 });
  f.sf++; assert.equal(getSpriteAttachment(f, 'eyes', 'parado'), null); f.sf--;
  f.face = -1; assert.equal(getSpriteAttachment(f, 'eyes', 'parado'), null); f.face = 1;
  Object.assign(f, { state: 'attack', sf: 0, moveKey: 'SA3', move: dney.moves.SA3 });
  assert.equal(getSpriteAttachment(f, 'eyes', 'parado'), null, 'an old-state optical point is stale before the next draw');
  assert.equal(drawSprite(c, f, 0), true);
  assert.equal(getSpriteAttachment(f, 'eyes', 'golpe-SA3'), null);
  complete(); await Promise.resolve(); f.sf = 1;
  drawSprite(c, f, 1);
  assert.equal(getSpriteAttachment(f, 'eyes', 'golpe-SA3'), null, 'late decode preserves this legacy episode');
  f.sf = 0; drawSprite(c, f, 2);
  assert.ok(getSpriteAttachment(f, 'eyes', 'golpe-SA3'), 'the next execution uses its own native optical metadata');
});
