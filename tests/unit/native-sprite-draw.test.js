import test from 'node:test';
import assert from 'node:assert/strict';
import {registerSprites,prepareSprites,prepareNativeFighters,drawSprite,spritePresentationStatus,spriteSetId} from '../../src/render/sprites.js';
import {animFor} from '../../src/render/anim.js';
import {spriteProgress} from '../../src/render/sprite-timing.js';
import djabo,{demon} from '../../src/data/characters/djabo.js';
import {HEROES} from '../../src/data/characters/index.js';
import {createMatch} from '../../src/core/match.js';
import {beginDjaboTransform} from '../../src/render/djabo-timing.js';

test('strict Djabo draws the requested native cell in both forms/facings and never falls back to a preview or last pose',async t=>{
 const old={document:globalThis.document,fetch:globalThis.fetch,createImageBitmap:globalThis.createImageBitmap};
 globalThis.document={baseURI:'https://example.test/'};globalThis.fetch=async()=>({ok:true,blob:async()=>new Blob([Uint8Array.from({length:12},(_,i)=>i)])});
 globalThis.createImageBitmap=async blob=>({width:31,height:33,index:new Uint8Array(await blob.arrayBuffer())[0],close(){this.width=this.height=0;}});
 t.after(async()=>{await prepareSprites([]);Object.assign(globalThis,old);});
 const names=['parado','andar','andar-tras','correr','pulo','agachar','dano-alto','dano-baixo','dano-no-ar','golpe-5L','golpe-throw','transformacao','vitoria','defesa-em-pe'];
 for(const id of ['djabo-politico','djabo-politico-esquerda','djabo-demonio','djabo-demonio-esquerda']){
  const meta={kind:'native-cells-v1',cellSize:768,url:id,frames:Array.from({length:12},(_,i)=>({offset:i,length:1,x:13,y:17,width:31,height:33}))};
  await registerSprites(id,Object.fromEntries(names.map(n=>[n,meta])),{lazy:true,preload:[],prefetch:false,material:false,trueAlpha:true,frames:12,cellSize:768,cacheWarmup:false});
 }
 const st=createMatch({chars:[HEROES[7],djabo]}),f=st.f[1],calls=[];const c={save(){},restore(){},scale(){},drawImage(...args){calls.push(args);}};
 for(const ch of [djabo,demon])for(const face of [-1,1])for(const state of ['idle','air_hit','hitstun','attack']){
  Object.assign(f,{ch,face,state,sf:9,stun:12,vy:-12,move:ch.moves['5L'],moveKey:'5L'});
  const wait=prepareNativeFighters(st.f,30);if(wait)await wait;
  assert.equal(drawSprite(c,f,47),true);const status=spritePresentationStatus(f);
  assert.equal(status.pack,spriteSetId(f));assert.equal(status.preview,false);assert.equal(status.nativeCell,true);assert.equal(status.cell,768);
  const a=animFor(f,47),index=Math.min(11,Math.floor(spriteProgress(f,a)*12));
  assert.equal(status.index,index);assert.equal(calls.at(-1)[0].index,index);assert.equal(status.action,a.name);
 }
 Object.assign(f,{ch:demon,face:1,state:'frozen',sf:4,stun:90});beginDjaboTransform(f);const wait=prepareNativeFighters(st.f,30);if(wait)await wait;drawSprite(c,f,47);assert.equal(spritePresentationStatus(f).action,'transformacao');
 Object.assign(f,{ch:djabo,state:'win',sf:35});assert.throws(()=>drawSprite(c,f,47),{code:'native-cell-not-ready'},'direct draw cannot replace a missing frame with idle/LAST');
 const pending=prepareNativeFighters(st.f,30);if(pending)await pending;drawSprite(c,f,47);assert.equal(spritePresentationStatus(f).action,'vitoria');assert.equal(calls.at(-1)[0].index,11);
});
