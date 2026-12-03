import test from 'node:test';
import assert from 'node:assert/strict';
import djabo, { DJ, demon } from '../../src/data/characters/djabo.js';
import { animFor } from '../../src/render/anim.js';
import { spriteProgress } from '../../src/render/sprite-timing.js';
import { spriteOptions } from '../../src/render/sprite-profiles.js';
import { spritePacksFor, spriteSetId } from '../../src/render/sprites.js';
import { beginDjaboTransform, djaboTransformAnimation } from '../../src/render/djabo-timing.js';
import { djaboEntityArt, djaboEventArt, drawDjaboAttack } from '../../src/render/djabo-art.js';
import { SYS } from '../../src/data/system.js';

test('Djabo registers both independently drawn forms and twelve-frame alpha FX', () => {
  const packs = spritePacksFor(djabo);
  for (const ch of [djabo, demon]) for (const face of [-1, 1]) {
    const id = spriteSetId({ ch, face });
    assert.ok(packs.includes(id));
    const options = spriteOptions(id, [djabo]);
    assert.equal(options.frames, 12);
    assert.equal(options.cellSize, 768);
    assert.equal(options.trueAlpha, true);
    assert.equal(options.warmAll, false);
  }
  assert.notEqual(spriteSetId({ ch: djabo, face: 1 }), spriteSetId({ ch: demon, face: 1 }));
  assert.notEqual(spriteSetId({ ch: demon, face: 1 }), spriteSetId({ ch: demon, face: -1 }));
  const fx = spriteOptions('djabo-fx', [djabo]);
  assert.equal(fx.frames, 12);
  assert.equal(fx.trueAlpha, true);
  assert.equal(fx.maxDecoded, 6);
  assert.equal(spriteOptions('legacy-fx', [{ id: 'legacy', spriteProfile: 'six-frame' }]).frames, 6);
  assert.equal(spriteOptions('legacy-fx', [{ id: 'legacy', spriteProfile: 'ten-frame' }]).frames, 10);
  assert.equal(spriteOptions('legacy-fx', [{ id: 'legacy', spriteProfile: 'twelve-frame' }]).frames, 4);
});

test('demon turbo fire uses its own strip while regular fire keeps its normal strip', () => {
  const base = demon.moves['5S'];
  const f = { ch: demon, state: 'attack', moveKey: '5S', sf: 10, move: base };
  assert.equal(animFor(f, 10).name, 'golpe-5S');
  f.move = { ...base, ...base.turbo, isTurbo: true };
  assert.equal(animFor(f, 10).name, 'golpe-5S-turbo');
  assert.equal(base.isTurbo, false, 'art must not modify the base move');
});

test('only the transformation event plays all twelve physical stages during its real freeze', () => {
  const f = { ch: demon, state: 'frozen', sf: 0, stun: DJ.transformFrames, comboHits: 0 };
  assert.equal(djaboTransformAnimation(f), null, 'ordinary hitstun is not a transformation');
  beginDjaboTransform(f);
  const stages = new Set();
  for (let sf = 0; sf < DJ.transformFrames; sf++) {
    f.sf = sf; f.stun = DJ.transformFrames - sf;
    const before = JSON.stringify(f);
    const animation = animFor(f, sf);
    assert.equal(animation.name, 'transformacao');
    stages.add(Math.floor(spriteProgress(f, animation) * 12));
    assert.equal(JSON.stringify(f), before, 'art cannot change simulation counters');
  }
  assert.deepEqual([...stages], Array.from({ length: 12 }, (_, n) => n));
  f.state = 'idle';
  assert.equal(djaboTransformAnimation(f), null);
  f.state = 'frozen'; f.sf = 0; f.stun = DJ.transformFrames;
  assert.equal(djaboTransformAnimation(f), null, 'a later freeze cannot replay the transformation');
});

test('one-tick projectile releases show every drawing without moving their actual release', () => {
  for (const ch of [djabo, demon]) for (const key of ['5S', '6S', '2S', 'SA1', 'SA3']) {
    const m = ch.moves[key]; if (m.hits.length || !m.spawn.length) continue;
    const f = { ch, state: 'attack', move: m, moveKey: key, sf: 0 };
    const first = Math.min(...m.spawn.map(s => s.at)), before = JSON.stringify(m);
    const indices = new Set();
    for (let sf = 1; sf < m.total; sf++) {
      f.sf = sf;
      const index = Math.floor(spriteProgress(f, { name: 'golpe-' + key }) * 12);
      indices.add(index);
      if (sf < first) assert.ok(index < 4);
      if (sf === first) assert.equal(index, 4);
    }
    assert.deepEqual([...indices], Array.from({ length: 12 }, (_, n) => n), ch.form + ':' + key);
    assert.equal(JSON.stringify(m), before);
  }
});

test('Djabo completes one alternating gait cycle without changing movement or other fighters', () => {
  for(const ch of [djabo,demon])for(const [name,duration]of [['andar',36],['andar-tras',36],['correr',24]]){
    const f={ch,state:name==='correr'?'run':'walk',sf:0,vx:name==='correr'?SYS.DASH.runSpeed:ch.walkF};
    const poses=new Set();
    for(let sf=0;sf<duration;sf++){
      f.sf=sf;const before=JSON.stringify(f);
      poses.add(Math.floor(spriteProgress(f,{name,loop:true})*12));
      assert.equal(JSON.stringify(f),before);
    }
    assert.equal(poses.size,12);
    f.sf=duration;assert.equal(spriteProgress(f,{name,loop:true}),0);
  }
  assert.equal(spriteProgress({ch:{id:'franco',spriteProfile:'twelve-frame'},state:'walk',sf:28},{name:'andar',loop:true}),0);
});

test('every Djabo attack shows twelve drawings and aligns its authored contact with the real hit or release', () => {
  for (const ch of [djabo, demon]) for (const face of [1, -1]) for (const [key, base] of Object.entries(ch.moves)) {
    for (const m of [base, ...(base.turbo ? [base.turbo] : [])]) {
      const f = { ch, face, state: 'attack', move: m, moveKey: key, sf: 0 };
      const before = JSON.stringify(m), indices = new Set();
      const first = m.hits[0]?.from ?? m.spawn[0]?.at ?? m.startup + 1;
      const contact = key === '2H' ? 5 : key === '6M' ? 6 : key === 'jL' && face < 0 ? 5 : 4;
      for (let sf = 0; sf < m.total; sf++) {
        f.sf = sf;
        const index = Math.floor(spriteProgress(f, { name: 'golpe-' + key }) * 12);
        indices.add(index);
        if (sf < first) assert.ok(index < contact);
        if (sf === first) assert.equal(index, contact);
      }
      assert.deepEqual([...indices], Array.from({ length: 12 }, (_, n) => n), ch.form + ':' + face + ':' + key);
      assert.equal(JSON.stringify(m), before);
    }
  }
});

test('Inferno Nacional art is clipped to the actual fire segments, including the warning', () => {
  for (const delay of [20, 0]) for (const [l, r] of [[60, 220], [580, 720]]) {
    const e = { kind: 'chao-fogo', x: (l + r) / 2, y: 0, w: r - l, h: 90, delay, delay0: 20, age: 21, dir: -1 };
    const before = JSON.stringify(e), art = djaboEntityArt(e, 'djabo');
    assert.equal(art.clip.x, l); assert.equal(art.clip.x + art.clip.w, r);
    assert.equal(art.box.y, SYS.GROUND_Y);
    assert.equal(JSON.stringify(e), before);
  }
  assert.equal(djaboEntityArt({ kind: 'fogo' }, 'trunks'), null);
});

test('projectile impacts keep their own identity after Djabo changes forms', () => {
  const st = { f: [{ ch: demon, face: -1, x: 400, y: 0 }], ents: [], freeze: 0 };
  const before = JSON.stringify(st);
  assert.equal(djaboEventArt({ t: 'hit', side: 0, key: '5S', kind: 'carimbo', x: 200, y: 300 }, st)[0].name, 'carimbo-impacto');
  assert.equal(djaboEventArt({ t: 'hit', side: 0, key: '5S', kind: 'fogo', x: 200, y: 300 }, st)[0].name, 'fogo-impacto');
  assert.equal(djaboEventArt({ t: 'hit', side: 0, key: '6S', kind: 'tridente', x: 200, y: 300 }, st)[0].name, 'tridente-impacto');
  assert.equal(JSON.stringify(st), before);
});

test('an undecoded attack effect preserves the existing procedural fallback', () => {
  const c = { save() {}, restore() {}, translate() {}, scale() {} };
  for (const [ch, key] of [[djabo, '6S'], [djabo, '4S'], [demon, '4S']]) {
    const move = ch.moves[key];
    const f = { ch, state: 'attack', moveKey: key, move, sf: move.hits[0]?.from ?? move.startup, y: 200, vy: -10 };
    assert.equal(drawDjaboAttack(c, f), false, ch.form + ':' + key);
  }
});
