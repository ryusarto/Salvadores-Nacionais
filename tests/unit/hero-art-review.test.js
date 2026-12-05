import test from 'node:test';
import assert from 'node:assert/strict';
import majis from '../../src/data/characters/majis.js';
import chapuh from '../../src/data/characters/chapuh.js';
import dney from '../../src/data/characters/dney.js';
import {animFor,moveArtWindow} from '../../src/render/anim.js';

test('reviewed heroes never crouch just because another standing hit was counted',()=>{
 for(const ch of [majis,chapuh,dney])for(const comboHits of [0,1,2,3,10]){
  assert.equal(animFor({ch,state:'hitstun',sf:4,y:0,crouchBlock:false,comboHits},0).name,'dano-alto',ch.id);
  assert.equal(animFor({ch,state:'hitstun',sf:4,y:0,crouchBlock:true,comboHits},0).name,'dano-baixo',ch.id);
 }
});
test('walk, run and idle cycles start from local animation time, independent of the menu clock',()=>{
 for(const ch of [majis,chapuh,dney])for(const state of ['idle','walk','run'])for(const sf of [0,4,17,28]){
  const f={ch,state,sf,vx:5,face:1};
  assert.deepEqual(animFor(f,0),animFor(f,937),ch.id+'/'+state);
 }
});
test('Dney body contact matches every base/turbo shot release without changing simulation data',()=>{
 for(const [moveKey,base]of Object.entries(dney.moves))for(const move of [base,...(base.turbo?[base.turbo]:[])]){
  const before=JSON.stringify(move),[first,last]=moveArtWindow(move),f={ch:dney,state:'attack',moveKey,move,sf:0};
  f.sf=first-1;assert.ok(animFor(f,0).index<2,moveKey+' anticipation');
  for(const sf of [first,last]){f.sf=sf;assert.equal(animFor(f,0).index,2,moveKey+' contact');}
  f.sf=move.total-1;assert.equal(animFor(f,0).index,3,moveKey+' recovery');
  assert.equal(JSON.stringify(move),before);
 }
 assert.equal(dney.look.hair,'afro');assert.equal(dney.look.glasses,false);
});
test('Dney holds the authored crouching drawing while the button remains pressed',()=>{
 for(const sf of [4,8,60,600]){
  const a=animFor({ch:dney,state:'crouch',sf},0);
  assert.equal(a.name,'agachar');assert.equal(a.index,2);
 }
 assert.equal(animFor({ch:majis,state:'crouch',sf:600},0).index,3);
 assert.equal(animFor({ch:chapuh,state:'crouch',sf:600},0).index,3);
});
