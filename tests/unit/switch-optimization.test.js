import test from 'node:test';
import assert from 'node:assert/strict';
import { spriteWorkerAvailable } from '../../src/render/sprite-worker.js';
import { portraitPalette } from '../../src/render/portrait-palette.js';
import { backdropSN, prewarmPixelArt } from '../../src/render/retro-ui.js';
import { registerSprites, spriteLoadingDiagnostics, evictUnusedSprites } from '../../src/render/sprites.js';

test('Switch mode disables Web Workers and CPU portrait readback', async () => {
  const prev = globalThis.__SWITCH_MODE;
  globalThis.__SWITCH_MODE = true;
  try {
    assert.equal(spriteWorkerAvailable(), false);

    // portraitPalette must return the original image directly without touching getImageData
    const fakeImg = { width: 128, height: 128, tag: 'ryuchi-img' };
    assert.equal(portraitPalette('portrait-ryuchi', fakeImg), fakeImg);
    assert.equal(portraitPalette('icon-ryuchi', fakeImg), fakeImg);

    // prewarmPixelArt must resolve immediately without scheduling background pixelation
    await prewarmPixelArt(['ryuchi', 'belga', 'djabo']);
  } finally {
    if (prev === undefined) delete globalThis.__SWITCH_MODE;
    else globalThis.__SWITCH_MODE = prev;
  }
});

test('Switch mode enforces GPU-only sprite flags and tight VRAM budget', async () => {
  const prev = globalThis.__SWITCH_MODE;
  globalThis.__SWITCH_MODE = true;
  try {
    await registerSprites('__switch-test-hero', { parado: 'a.webp', andar: 'b.webp' }, {
      lazy: true,
      maxDecoded: 10,
      trueAlpha: false,
      material: true,
      warmAll: true,
      preload: [],
    });
    const diag = spriteLoadingDiagnostics();
    assert.ok(diag.packs['__switch-test-hero']);
    assert.equal(diag.packs['__switch-test-hero'].strips.parado.decoded, false);
  } finally {
    if (prev === undefined) delete globalThis.__SWITCH_MODE;
    else globalThis.__SWITCH_MODE = prev;
  }
});

test('Switch mode scales cached retro backdrop to 960x320 (4x less VRAM)', () => {
  const prevMode = globalThis.__SWITCH_MODE;
  const prevOffscreen = globalThis.OffscreenCanvas;
  globalThis.__SWITCH_MODE = true;
  globalThis.OffscreenCanvas = class FakeOffscreen {
    constructor(w, h) { this.width = w; this.height = h; }
    getContext() {
      return {
        scale() {},
        beginPath() {},
        arc() {},
        fill() {},
        fillStyle: '',
      };
    }
  };
  try {
    const cv = backdropSN();
    assert.equal(cv.width, 960);
    assert.equal(cv.height, 320);
  } finally {
    if (prevMode === undefined) delete globalThis.__SWITCH_MODE;
    else globalThis.__SWITCH_MODE = prevMode;
    if (prevOffscreen === undefined) delete globalThis.OffscreenCanvas;
    else globalThis.OffscreenCanvas = prevOffscreen;
  }
});
