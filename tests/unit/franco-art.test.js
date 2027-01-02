import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import franco from '../../src/data/characters/franco.js';
import { animFor, STATE_ANIMS } from '../../src/render/anim.js';
import { spriteProgress } from '../../src/render/sprite-timing.js';
import { createFx, fxEvents } from '../../src/render/fx.js';
import majis from '../../src/data/characters/majis.js';
import chapuh from '../../src/data/characters/chapuh.js';
import mdep from '../../src/data/characters/mdep.js';

test('Franco turbo variants do not rename the other integrated characters\' strips', () => {
  for (const ch of [majis, chapuh, mdep]) for (const [key, base] of Object.entries(ch.moves)) {
    if (!base.turbo) continue;
    assert.equal(animFor({ ch, state:'attack', move:base.turbo, moveKey:key, sf:1 },0).name,'golpe-'+key);
  }
});

test('Franco has dedicated art for every move, state and turbo', () => {
  for (const name of [...Object.keys(STATE_ANIMS), ...Object.keys(franco.moves).filter(k => !franco.moves[k].art).map(k => 'golpe-' + k), ...Object.keys(franco.moves).filter(k => franco.moves[k].turbo).map(k => 'golpe-' + k + '-turbo')]) {
    assert.ok(existsSync(new URL('../../production/sprites/final/franco/' + name + '.webp', import.meta.url)), name);
    assert.ok(!franco.spriteAlias[name]);
  }
  for (const [key, m] of Object.entries(franco.moves)) {
    for (const sf of [m.hits[0]?.from ?? m.startup + 1, m.hits.at(-1)?.to ?? m.startup + m.active]) {
      const f={ch:franco,state:'attack',move:m,moveKey:key,sf};
      const index=Math.floor(spriteProgress(f,animFor(f,0))*12);
      assert.ok(index>=4&&index<9,key+': contact drawing '+index);
    }
    if (m.turbo) assert.equal(animFor({ ch:franco,state:'attack',move:m.turbo,moveKey:key,sf:1 },0).name,'golpe-'+key+'-turbo');
  }
});

test('suction is triggered by a confirmed Obra-Prima hit, never a miss or block', () => {
  const actor={ch:franco,x:1000,y:0,side:0,face:1,sf:20};
  const st={f:[actor,{x:1300,y:0}],events:[{t:'block',side:0,key:'SA3',x:1300,y:300}]};
  const fx=createFx(); fxEvents(fx,st);
  assert.ok(!fx.parts.some(p=>p.k==='absorb'));
  st.events=[{t:'hit',side:0,key:'SA3',x:1300,y:300}];fxEvents(fx,st);
  assert.equal(fx.parts.filter(p=>p.k==='absorb').length,1);
  fxEvents(fx,st);assert.equal(fx.parts.filter(p=>p.k==='absorb').length,1);
  assert.equal(fx.parts.find(p=>p.k==='absorb').side,1);
});
