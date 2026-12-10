import test from 'node:test';
import assert from 'node:assert/strict';
import majis from '../../src/data/characters/majis.js';
import { registerSprites, prepareSprites, drawSprite, recolorAlt, spritePacksFor } from '../../src/render/sprites.js';
import { spriteOptions } from '../../src/render/sprite-profiles.js';

test('approved native idles and legacy attacks render with their own scale and facing', async t => {
  const previous = { Image: globalThis.Image, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, previous));
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
  globalThis.Image = class {
    set src(url) { this.url = url; this.naturalHeight = url.startsWith('new') ? 768 : 512; this.naturalWidth = this.naturalHeight * (url.startsWith('new') ? 12 : 4); queueMicrotask(() => this.onload()); }
  };
  await registerSprites('majis', { parado: 'old-idle', 'golpe-5L': 'old-attack' }, { lazy: true, trueAlpha: true, material: false, preload: [], prefetch: false });
  for (const [id, url] of [['majis-hd12','new-right'],['majis-hd12-esquerda','new-left']]) {
    const options = spriteOptions(id, [majis]);
    assert.equal(options.warmAll, false); assert.equal(options.warmRest, false); assert.equal(options.maxDecoded, 3);
    await registerSprites(id, { parado: url }, options);
  }
  await prepareSprites(spritePacksFor(majis));
  const images = [], scales = [];
  const c = { save() {}, restore() {}, translate() {}, rotate() {}, scale(...args) { scales.push(args); }, drawImage(...args) { images.push(args); } };
  const base = { ch: majis, state: 'idle', sf: 40, y: 0, vx: 0, vy: 0 };
  const before = JSON.stringify(majis);
  for (const face of [1,-1]) {
    images.length = scales.length = 0;
    assert.equal(drawSprite(c, { ...base, face }, 4000), true);
    assert.equal(images[0][0].url, face > 0 ? 'new-right' : 'new-left');
    assert.equal(images[0][1], 6 * 768);
    assert.equal(images[0][7], 768 * .768);
    assert.deepEqual(scales, face < 0 ? [[-1,1]] : []);
    images.length = scales.length = 0;
    assert.equal(drawSprite(c, { ...base, face, state: 'attack', sf: 1, moveKey: '5L', move: majis.moves['5L'] }, 0), true);
    assert.equal(images[0][0].url, 'old-attack');
    assert.equal(images[0][7], 768 * (majis.spriteScale || 1));
    assert.deepEqual(scales, [], 'legacy left art still uses the caller mirror');
  }
  assert.equal(JSON.stringify(majis), before);
});

test('new native facing packs retain the hero alternate palette', () => {
  const pixels = new Uint8ClampedArray([210, 28, 80, 255, 95, 75, 40, 255]);
  for (const id of ['majis','chapuh','dney']) {
    const expected = recolorAlt(pixels.slice(), id);
    assert.deepEqual(recolorAlt(pixels.slice(), id + '-hd12'), expected);
    assert.deepEqual(recolorAlt(pixels.slice(), id + '-hd12-esquerda'), expected);
  }
});
