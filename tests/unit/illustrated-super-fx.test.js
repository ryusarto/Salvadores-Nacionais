import test from 'node:test';
import assert from 'node:assert/strict';
import { createFx, fxEvents, drawEntities } from '../../src/render/fx.js';
import { drawTrunksEntity } from '../../src/render/trunks-art.js';
import { drawCharacterFx } from '../../src/render/character-fx.js';
import { registerSprites } from '../../src/render/sprites.js';
import { fight } from './helpers.js';

const oldDebris = p => ['paint', 'spark', 'line', 'dust', 'column'].includes(p.k);
test('confirmed Obra-Prima contacts keep the native paint and suction, without old colored balls', () => {
  const st = fight('franco', 'belga'), f = st.f[0];
  Object.assign(f, { state: 'attack', moveKey: 'SA3', move: f.ch.moves.SA3, sf: 20 });
  st.events = [{ t: 'hit', side: 0, key: 'SA3', x: st.f[1].x, y: 260, power: 'X', super: true }, { t: 'splat', x: st.f[1].x, y: 260 }];
  const fx = createFx(); fxEvents(fx, st);
  assert.equal(fx.parts.filter(p => p.k === 'sprite' && p.id === 'franco' && p.name === 'tinta-impacto').length, 1);
  assert.equal(fx.parts.filter(p => p.k === 'absorb').length, 1);
  assert.ok(!fx.parts.some(oldDebris)); assert.ok(fx.shake > 0);
  const fxReplay = createFx(); st.events = [{ t: 'splat', x: 1400, y: 260 }]; fxEvents(fxReplay, st);
  assert.ok(fxReplay.parts.some(p => p.name === 'tinta-impacto'));
  assert.ok(!fxReplay.parts.some(oldDebris));
});

test('ambulance and delayed mark use the illustrated blast once without legacy circles or columns', () => {
  for (const kind of ['ambulance', 'mark']) {
    const st = fight('trunks', 'belga'), fx = createFx();
    st.events = [{ t: 'strike', kind, side: 0, x: 1400 }, { t: 'hit', side: 0, key: 'SA1', kind, x: 1400, y: 260, power: 'X' }];
    fxEvents(fx, st);
    const blasts = fx.parts.filter(p => p.id === 'trunks-fx' && p.name === 'fx-explosao');
    assert.equal(blasts.length, 1); assert.ok(blasts[0].w > 0 && blasts[0].h > 0);
    assert.ok(!fx.parts.some(oldDebris)); assert.ok(fx.shake > 0);
  }
});

test('Trunks helpers reserve the authored layer during lazy loading instead of drawing a primitive vehicle or dog', () => {
  const calls = [], context = new Proxy({}, { get: (_, key) => (...args) => calls.push([key, ...args]), set: () => true });
  for (const kind of ['ambulance', 'dog', 'mark']) {
    const e = { kind, behavior: kind === 'dog' ? 'fly' : 'strike', owner: 0, delay: 20, delay0: 26, age: 0, x: 1200, y: 0, w: 380, h: 900, dir: 1 };
    assert.equal(drawTrunksEntity(context, e, 'trunks'), true);
    assert.equal(drawTrunksEntity(context, e, 'belga'), false);
    const st = fight('trunks', 'belga'); st.ents = [e]; drawEntities(context, st);
  }
  assert.ok(!calls.some(([key]) => ['arc', 'ellipse', 'roundRect', 'fillRect'].includes(key)));
});

test('other fighters retain their existing impact feedback', () => {
  const st = fight('belga', 'franco'), fx = createFx();
  st.events = [{ t: 'hit', side: 0, key: '5H', x: 1400, y: 260, power: 'H' }];
  fxEvents(fx, st); assert.ok(fx.parts.some(p => p.k === 'spark')); assert.ok(fx.parts.some(p => p.k === 'line'));
});

test('Franco SA3 draws the dedicated opening, suction and closing artwork across its actual lifetime', async t => {
  const image = globalThis.Image; t.after(() => { globalThis.Image = image; });
  globalThis.Image = class {
    naturalWidth = 9216; naturalHeight = 768;
    set src(url) { this.url = url; queueMicrotask(() => this.onload()); }
  };
  const names = ['quadro-obra-prima', 'quadro-abertura', 'quadro-succao', 'quadro-fechamento'];
  await registerSprites('fx-franco', Object.fromEntries(names.map(n => [n, n])), { trueAlpha: true, material: false });
  const drawn = [], c = { save() {}, restore() {}, drawImage(image) { drawn.push(image.url); } };
  const st = fight('franco', 'belga'), f = st.f[0];
  Object.assign(f, { state: 'attack', moveKey: 'SA3', move: f.ch.moves.SA3 });
  for (const sf of [5, 20, 70]) { f.sf = sf; assert.equal(drawCharacterFx(c, f), true); }
  for (const name of names) assert.ok(drawn.includes(name), name);
});
