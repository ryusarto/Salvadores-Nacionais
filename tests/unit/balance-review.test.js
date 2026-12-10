import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL } from '../../src/data/characters/index.js';
import { SYS } from '../../src/data/system.js';
import { startMove, invulnTo } from '../../src/core/fighter.js';
import { probeMove } from '../../tools/move-probes.mjs';
import { ryuchiSonicFronts, drawRyuchiAttack } from '../../src/render/ryuchi-art.js';
import { fight } from './helpers.js';

test('Agudo Supremo reaches far opponents progressively, spends three bars, and remains blockable',()=>{
 const ch=ALL.ryuchi;
 const close=probeMove(ch,'SA3',{gap:180}),far=probeMove(ch,'SA3',{gap:1400}),guard=probeMove(ch,'SA3',{gap:1400,guard:'stand'}),escape=probeMove(ch,'SA3',{gap:1400,escape:true});
 assert.ok(close.damage>0);assert.ok(far.damage>0,'final sonic front must reach across playable separation');
 assert.ok(far.firstHit>close.firstHit,'full reach must arrive after the inner pulse');
 assert.equal(far.initialCost.super,3000);assert.ok(guard.blocks>0);assert.ok(guard.damage<far.damage);assert.equal(escape.damage,0);
 assert.equal(ch.moves.SA3.range,SYS.MAX_DIST);
 const st=fight('ryuchi','franco');const f=st.f[0];f.super=2999;assert.equal(startMove(st,f,'SA3'),false);assert.equal(f.super,2999);
 f.super=3000;assert.equal(startMove(st,f,'SA3'),true);f.sf=20;assert.equal(invulnTo(f,'strike',false,'mid'),true);f.sf=21;assert.equal(invulnTo(f,'strike',false,'mid'),false,'remaining pulses may be interrupted');
});

test('sonic ink fronts follow combat contacts and are independent of facing',()=>{
 const ch=ALL.ryuchi,m=ch.moves.SA3;
 for(const face of [-1,1])for(const h of m.hits){
  const f={ch,state:'attack',moveKey:'SA3',move:m,sf:h.from,face};
  const front=ryuchiSonicFronts(f).at(-1);assert.equal(front.radius,h.box.w/2);assert.equal(front.height,h.box.h);
  const calls=[];const c={save(){},restore(){},beginPath(){},stroke(){},ellipse(...a){calls.push(a);}};
  assert.equal(drawRyuchiAttack(c,f),true);assert.ok(calls.some(a=>a[2]===front.radius));
 }
 assert.deepEqual(ryuchiSonicFronts({ch,state:'attack',moveKey:'SA3',move:m,sf:m.total-1}),[]);
});

test('long sword string keeps reach but gives punish windows when committed on guard',()=>{
 const moves=ALL.ryuchi.moves;
 assert.ok(moves['5L'].range>ALL.belga.moves['5L'].range);
 for(const[key,min]of [['5L',4],['5LL',7],['5LLL',12]]){
  const m=moves[key],h=m.hits[0],disadvantage=m.total-h.from-h.blockstun;
  assert.ok(disadvantage>=min,key);
  assert.ok(probeMove(ALL.ryuchi,key,{guard:'stand'}).blocks>0,key);
 }
 assert.equal(moves['5L'].hits[0].dmg+moves['5LL'].hits[0].dmg+moves['5LLL'].hits[0].dmg,1400);
});

test('Trunks call resolves sooner and dog anticipation matches the actual first spawn without changing total',()=>{
 const st=fight('trunks','franco',500),f=st.f[0];
 assert.equal(startMove(st,f,'2S'),true);
 const m=f.move,spawn=m.spawn[0].make(st,f);assert.equal(spawn.delay,120);
 const dogs=ALL.trunks.moves.SA3;assert.equal(dogs.startup+1,dogs.spawn[0].at);assert.equal(dogs.total,90);
 assert.ok(dogs.spawn.at(-1).at<=dogs.startup+dogs.active);
});
