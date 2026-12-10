import test from 'node:test';
import assert from 'node:assert/strict';
import majis from '../../src/data/characters/majis.js';
import {animFor} from '../../src/render/anim.js';
import {spriteProgress} from '../../src/render/sprite-timing.js';
import {SYS} from '../../src/data/system.js';
const ch={...majis,spriteProfile:'twelve-frame',spriteStateVariants:{crumple:'tonto-colapso',techrollBack:'recuperacao-rolamento-tras'}};

test('native collapse and backward roll variants preserve simulation state and facing',()=>{
 for(const face of [1,-1])for(const [state,rollDir,name,duration] of [
  ['crumple',1,'tonto-colapso',SYS.CRUMPLE],
  ['techroll',-1,'recuperacao-rolamento-tras',SYS.TECH_ROLL.frames],
  ['techroll',1,'recuperacao-rolamento',SYS.TECH_ROLL.frames],
 ]){
  const indices=new Set();
  for(let sf=0;sf<duration;sf++){
   const f={ch,state,rollDir,face,sf},before=JSON.stringify(f),a=animFor(f,999);
   assert.equal(a.name,name);indices.add(Math.floor(spriteProgress(f,a)*12));
   assert.equal(JSON.stringify(f),before);
  }
  assert.equal(indices.size,12,name);
 }
 assert.equal(animFor({ch:majis,state:'crumple',sf:0},0).name,'tonto','unconfigured current art keeps its existing selection');
 assert.equal(animFor({ch:majis,state:'techroll',rollDir:-1,sf:0},0).name,'recuperacao-rolamento');
});

test('authored dizzy repeats its local cycle while collapse holds its last drawing',()=>{
 const map=Array.from({length:48},(_,i)=>Math.floor(i/4));
 const hero={...ch,spriteArtTimelines:{both:{tonto:{sfToDrawing:map}}}};
 const index=(state,sf)=>{const f={ch:hero,state,sf};return Math.floor(spriteProgress(f,animFor(f,999))*12);};
 assert.equal(index('dizzy',0),0);assert.equal(index('dizzy',47),11);assert.equal(index('dizzy',48),0);
 assert.equal(index('crumple',SYS.CRUMPLE+20),11);
});

test('dizzy repeats even without collapse or with only the backward-roll variant',()=>{
 const sfToDrawing=Array.from({length:48},(_,i)=>Math.floor(i/4));
 for(const spriteStateVariants of [undefined,{techrollBack:'recuperacao-rolamento-tras'}]){
  const hero={...majis,spriteProfile:'twelve-frame',spriteStateVariants,spriteArtTimelines:{both:{tonto:{sfToDrawing}}}};
  const indices=[0,47,48,96].map(sf=>{const f={ch:hero,state:'dizzy',sf};return Math.floor(spriteProgress(f,animFor(f,999))*12);});
  assert.deepEqual(indices,[0,11,0,0]);
 }
});
