import test from 'node:test';
import assert from 'node:assert/strict';
import { loadComicUi, comicUiLoaded } from '../../src/render/comic-ui.js';
import { prewarmPixelArt, pixelPortrait, pixelIcon } from '../../src/render/retro-ui.js';
import { PORTRAIT_FRAMING } from '../../src/data/portrait-framing.js';

test('warmed full-body boss faces and portrait icon fallbacks keep authored framing', async t => {
  const keys = ['OffscreenCanvas', 'Image', 'fetch', 'createImageBitmap'];
  const previous = keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  t.after(() => { for (const [key, value] of previous) { if (value) Object.defineProperty(globalThis, key, value); else delete globalThis[key]; } });
  const noop = () => {}, bitmaps = [];
  const context = () => new Proxy({ draws: [] }, {
    get: (o, key) => key === 'drawImage' ? (...args) => o.draws.push(args)
      : key === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : o[key] ?? noop,
    set: (o, key, value) => (o[key] = value, true),
  });
  globalThis.OffscreenCanvas = class {
    constructor(width, height) { this.width = width; this.height = height; this.context = context(); }
    getContext() { return this.context; }
  };
  globalThis.Image = class {
    constructor() { this.width = 768; this.height = 1024; }
    decode() { return Promise.resolve(); }
  };
  globalThis.fetch = async url => ({ ok: true, blob: async () => ({ url }) });
  globalThis.createImageBitmap = async (blob, options) => {
    const bitmap = { width: options.resizeWidth, height: options.resizeHeight, bitmap: true, url: blob.url, close() { this.closed = true; } };
    bitmaps.push(bitmap); return bitmap;
  };
  await loadComicUi({ assets: {
    'portrait-zanata': { url: 'unit-warm-full-body-boss.png' },
    'portrait-franco': { url: 'unit-warm-fallback-portrait.png' },
  } });
  await comicUiLoaded();
  await prewarmPixelArt(['zanata', 'franco']);
  const output = context();
  assert.equal(pixelPortrait(output, 'zanata', 0, 0, 192, 256), true);
  const portrait = output.draws.at(-1)[0], [image, x, y, width, height] = portrait.context.draws[0];
  assert.equal(image.bitmap, true, 'the warmed bitmap, rather than a new synchronous crop, is used');
  assert.equal(portrait.width, 112); assert.equal(portrait.height, 149);
  const face = PORTRAIT_FRAMING['portrait-zanata'], scale = height / image.height;
  assert.ok(Math.abs(width / image.width - scale) < 1e-10, 'framing uses uniform scale');
  assert.ok(Math.abs(x + face.faceX * image.width * scale - 56) < .25, 'boss face stays centered');
  assert.ok(Math.abs(y + face.eye * image.height * scale - portrait.height * .28) < .25, 'eyes retain the portrait target after warming');
  assert.equal(pixelIcon(output, 'franco', 0, 0, 64, 64), true);
  const fallback = output.draws.at(-1)[0];
  assert.equal(fallback.width, 96); assert.equal(fallback.height, 96, 'portrait fallback is warmed as an icon, not a tall portrait');
  assert.equal(fallback.context.draws[0][0].bitmap, true);
  assert.ok(bitmaps.every(bitmap => bitmap.closed), 'temporary decoded sources are released');
});
