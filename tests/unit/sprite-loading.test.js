import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSprites, decodedSpriteNames, hasSpriteStrip, prepareSprites, spritePacksFor } from '../../src/render/sprites.js';

test('large transparent strips load on demand, deduplicate requests and evict safely', async t => {
  const previous = { Image: globalThis.Image, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, previous));
  const requests = [];
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
  globalThis.Image = class {
    naturalWidth = 7680;
    naturalHeight = 768;
    set src(url) {
      requests.push(url);
      queueMicrotask(() => url === 'missing' ? this.onerror() : this.onload());
    }
  };
  const sheets = { parado: 'idle', andar: 'walk', correr: 'run', falha: 'missing' };
  await registerSprites('loading-test', sheets, { lazy: true, trueAlpha: true, maxDecoded: 2, frames: 10 });
  assert.deepEqual(requests, ['idle']);
  assert.deepEqual(decodedSpriteNames('loading-test'), ['parado']);
  assert.equal(hasSpriteStrip('loading-test', 'andar'), false);
  assert.equal(hasSpriteStrip('loading-test', 'andar'), false);
  await Promise.resolve();
  assert.equal(hasSpriteStrip('loading-test', 'andar'), true);
  assert.equal(requests.filter(url => url === 'walk').length, 1);
  hasSpriteStrip('loading-test', 'correr');
  await Promise.resolve();
  assert.deepEqual(decodedSpriteNames('loading-test').sort(), ['correr', 'parado']);
  hasSpriteStrip('loading-test', 'andar');
  await Promise.resolve();
  assert.deepEqual(decodedSpriteNames('loading-test').sort(), ['andar', 'parado']);
  assert.equal(requests.filter(url => url === 'walk').length, 2);
  hasSpriteStrip('loading-test', 'falha');
  await Promise.resolve();
  assert.equal(hasSpriteStrip('loading-test', 'falha'), false);
  assert.equal(requests.filter(url => url === 'missing').length, 1);
  assert.equal(hasSpriteStrip('loading-test', 'unknown'), false);
});

test('characters without lazy loading still await all their strips', async t => {
  const previous = { Image: globalThis.Image, document: globalThis.document };
  t.after(() => Object.assign(globalThis, previous));
  globalThis.Image = class {
    naturalWidth = 2048;
    naturalHeight = 512;
    set src(_) { queueMicrotask(() => this.onload()); }
  };
  globalThis.document = { createElement: () => ({ getContext: () => ({
    drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(2048 * 512 * 4) }),
  }) }) };
  await registerSprites('legacy-loading-test', { parado: 'old-idle', andar: 'old-walk' });
  assert.deepEqual(decodedSpriteNames('legacy-loading-test'), ['parado', 'andar']);
});

test('nothing downloads at startup; only the packs of the two fighters are prepared', async t => {
  const previous = { Image: globalThis.Image, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, previous));
  const decoded = [], fetched = [];
  globalThis.fetch = async url => { fetched.push(url); return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) }; };
  globalThis.Image = class {
    naturalWidth = 3000; naturalHeight = 500;
    set src(url) { decoded.push(url); queueMicrotask(() => this.onload()); }
  };
  const opts = { lazy: true, trueAlpha: true, frames: 6, preload: [], prefetch: false };
  await registerSprites('lutador-a', { parado: 'a-parado', andar: 'a-andar', 'golpe-5L': 'a-5L', correr: 'a-correr' }, opts);
  await registerSprites('lutador-a-fx', { faisca: 'a-faisca' }, opts);
  await registerSprites('lutador-b', { parado: 'b-parado', correr: 'b-correr' }, opts);
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(decoded, []);
  assert.deepEqual(fetched, []);
  assert.deepEqual(spritePacksFor({ id: 'lutador-a' }), ['lutador-a', 'lutador-a-fx', 'fx-lutador-a']);
  await prepareSprites(spritePacksFor({ id: 'lutador-a' }));
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(decoded.sort(), ['a-5L', 'a-andar', 'a-parado']);
  assert.deepEqual(fetched.sort(), ['a-5L', 'a-andar', 'a-correr', 'a-faisca', 'a-parado']);
  assert.ok(!fetched.some(url => url.startsWith('b-')), 'the other fighter is untouched');
  await prepareSprites(spritePacksFor({ id: 'lutador-a' }));
  assert.equal(fetched.length, 5, 'a second preparation does not download again');
});

test('authored action packs do not download their entire future action library at versus', async t => {
  const previous = { Image: globalThis.Image, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, previous));
  const fetched = [];
  globalThis.fetch = async url => { fetched.push(url); return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) }; };
  globalThis.Image = class { naturalWidth = 9216; naturalHeight = 768; set src(_) { queueMicrotask(() => this.onload()); } };
  await registerSprites('bounded-authored-test', { parado: 'new-idle', 'golpe-SA3-turbo': 'large-future-super' }, {
    lazy: true, trueAlpha: true, preload: [], prefetch: false, warmAll: false, warmRest: false,
  });
  await prepareSprites(['bounded-authored-test']);
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(fetched, ['new-idle']);
  assert.equal(hasSpriteStrip('bounded-authored-test', 'golpe-SA3-turbo'), false);
  await Promise.resolve();
  assert.equal(hasSpriteStrip('bounded-authored-test', 'golpe-SA3-turbo'), true);
});

test('native directions share one decoded budget and do not preload every future poster', async t => {
  const previous = { Image: globalThis.Image, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, previous));
  const requests=[];
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)});
  globalThis.Image=class{naturalWidth=9216;naturalHeight=768;set src(url){requests.push(url);queueMicrotask(()=>this.onload());}};
  const options={lazy:true,trueAlpha:true,material:false,preload:[],prefetch:false,warmRest:false,preloadPosters:false,maxDecoded:2,cacheGroup:'native-budget-test',pinIdle:false};
  await registerSprites('native-budget-right',{parado:'r-idle',andar:'r-walk'},{...options,posters:{parado:'r-poster',andar:'r-walk-poster'}});
  await registerSprites('native-budget-left',{parado:'l-idle',andar:'l-walk'},{...options,posters:{parado:'l-poster',andar:'l-walk-poster'}});
  await prepareSprites(['native-budget-right','native-budget-left'],['parado']);
  assert.deepEqual(requests.sort(),['l-idle','r-idle']);
  assert.equal(hasSpriteStrip('native-budget-right','andar'),false);await Promise.resolve();
  assert.equal(decodedSpriteNames('native-budget-right').length+decodedSpriteNames('native-budget-left').length,2);
  assert.ok(!requests.some(url=>url.includes('poster')));
});

test('a stalled supplemental HD request cannot hold the versus screen after the legacy kit is ready', async t => {
  const previous = { Image: globalThis.Image, fetch: globalThis.fetch };
  t.after(() => Object.assign(globalThis, previous));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let finishHD;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
  globalThis.Image = class {
    naturalWidth = 9216; naturalHeight = 768;
    set src(url) { if (url === 'slow-hd') finishHD = () => this.onload(); else queueMicrotask(() => this.onload()); }
  };
  const opts = { lazy: true, trueAlpha: true, material: false, preload: [], prefetch: false, warmRest: false };
  await registerSprites('deadline-legacy', { parado: 'ready-legacy' }, opts);
  await registerSprites('deadline-hd', { parado: 'slow-hd' }, { ...opts, optionalWarmup: true });
  let ready = false;
  const preparing = prepareSprites(['deadline-legacy', 'deadline-hd'], ['parado']).then(() => { ready = true; });
  await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(decodedSpriteNames('deadline-legacy'), ['parado']);
  assert.equal(ready, false);
  t.mock.timers.tick(8000); await preparing;
  assert.equal(ready, true); assert.deepEqual(decodedSpriteNames('deadline-hd'), []);
  finishHD(); await Promise.resolve();
  assert.deepEqual(decodedSpriteNames('deadline-hd'), ['parado'], 'late native art remains usable in the next compatible episode');
});
