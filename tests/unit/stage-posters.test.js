import test from 'node:test';
import assert from 'node:assert/strict';
import { loadStagePosters, stagePosterStatus, drawStagePoster, drawStageBackdrop } from '../../src/render/stage-posters.js';
import { drawStageThumb } from '../../src/ui/story-screens.js';

const context = () => ({ images: [], fills: [], drawImage(...args) { this.images.push(args); }, fillRect(...args) { this.fills.push(args); } });
test('current artwork is ready independently of full arena packs; failed preview never draws a prototype', async () => {
  const Original = globalThis.Image;
  let release;
  globalThis.Image = class {
    width = 640; height = 360;
    decode() { return this.src === 'delayed' ? new Promise(resolve => { release = resolve; }) : this.src === 'broken' ? Promise.reject(Error('offline')) : Promise.resolve(); }
  };
  try {
    const loading = loadStagePosters({ belem: 'delayed', aeroporto: 'current-airport', inferno: 'broken' });
    const pending = context();
    assert.equal(drawStageBackdrop(pending, 'belem'), false);
    assert.equal(pending.images.length, 0);
    assert.equal(pending.fills.length, 1);
    release(); await loading;
    assert.equal(stagePosterStatus('belem').ready, true);
    assert.equal(stagePosterStatus('inferno').failed, true);
    const menu = context();
    assert.equal(drawStageThumb(menu, { stage: 'aeroporto' }, 10, 20, 640, 360), true);
    assert.equal(menu.images[0][0].src, 'current-airport');
    assert.deepEqual(menu.images[0].slice(1), [10, 20, 640, 360]);
    const missing = context();
    assert.equal(drawStageBackdrop(missing, 'inferno'), false);
    assert.equal(missing.images.length, 0);
    assert.equal(missing.fills.length, 1);
    assert.equal(drawStagePoster(context(), 'unregistered', 0, 0, 1, 1), false);
    await loadStagePosters({ aeroporto: 'replacement' });
    assert.equal(stagePosterStatus('belem').ready, false);
    const replaced = context(); drawStageThumb(replaced, { stage: 'aeroporto' }, 0, 0, 10, 10);
    assert.equal(replaced.images[0][0].src, 'replacement');
  } finally { globalThis.Image = Original; }
});
