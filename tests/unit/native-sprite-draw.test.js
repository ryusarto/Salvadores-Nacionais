import test from 'node:test';
import assert from 'node:assert/strict';
import {registerSprites,prepareSprites,prepareNativeFighters,drawSprite,spritePresentationStatus,spriteSetId,prepareNativeAssets,nativeSpriteReadiness,nativeCellStatus} from '../../src/render/sprites.js';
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
test('idle availability cannot admit combat until every compressed drawing is prepared',async t=>{
 const old={document:globalThis.document,fetch:globalThis.fetch,createImageBitmap:globalThis.createImageBitmap,Image:globalThis.Image};let finish;
 globalThis.document={baseURI:'https://example.test/'};globalThis.createImageBitmap=async()=>({width:31,height:33,close(){}});globalThis.Image=class{width=31;height=33;src='';decode(){return Promise.resolve();}};
 globalThis.fetch=async(_url,options)=>({ok:true,blob:()=>options.headers?.Range?Promise.resolve(new Blob([new Uint8Array(1)])):new Promise(r=>finish=r)});
 t.after(async()=>{await prepareSprites([]);Object.assign(globalThis,old);});
 const meta={kind:'native-cells-v1',cellSize:768,url:'whole-preparation',frames:Array.from({length:12},(_,i)=>({offset:i,length:1,x:13,y:17,width:31,height:33}))};
 await registerSprites('native-preload-proof',{parado:meta},{lazy:true,preload:[],material:false,trueAlpha:true,frames:12,cellSize:768,cacheWarmup:false});await prepareSprites(['native-preload-proof']);
 assert.equal(nativeSpriteReadiness(['native-preload-proof']).ready,false);const pending=prepareNativeAssets(['native-preload-proof']);for(let i=0;i<30;i++)await Promise.resolve();
 assert.equal(nativeSpriteReadiness(['native-preload-proof']).loadedBytes,0);finish(new Blob([new Uint8Array(12)]));await pending;
 assert.deepEqual(nativeSpriteReadiness(['native-preload-proof']),{ready:true,loaded:1,total:1,loadedBytes:12,totalBytes:12});assert.equal(nativeCellStatus().compressedBytes,12,'full preparation replaces the sparse entry instead of double-counting it');
});
test('cancelling full preparation aborts its pool and late responses cannot retain the cancelled pack',async t=>{
 const old={document:globalThis.document,fetch:globalThis.fetch,createImageBitmap:globalThis.createImageBitmap,Image:globalThis.Image};let finish;
 globalThis.document={baseURI:'https://example.test/'};globalThis.createImageBitmap=async()=>({width:31,height:33,close(){}});globalThis.Image=class{width=31;height=33;src='';decode(){return Promise.resolve();}};
 globalThis.fetch=async(_url,options)=>({ok:true,blob:()=>options.headers?.Range?Promise.resolve(new Blob([new Uint8Array(1)])):new Promise(r=>finish=r)});
 t.after(async()=>{await prepareSprites([]);Object.assign(globalThis,old);});
 const meta={kind:'native-cells-v1',cellSize:768,url:'cancel-preparation',frames:Array.from({length:12},(_,i)=>({offset:i,length:1,x:13,y:17,width:31,height:33}))};
 await registerSprites('native-cancel-proof',{parado:meta},{lazy:true,preload:[],material:false,trueAlpha:true,frames:12,cellSize:768,cacheWarmup:false});await prepareSprites(['native-cancel-proof']);
 const pending=assert.rejects(prepareNativeAssets(['native-cancel-proof']),{code:'aborted'});for(let i=0;i<30;i++)await Promise.resolve();await prepareSprites([]);await pending;finish(new Blob([new Uint8Array(12)]));for(let i=0;i<30;i++)await Promise.resolve();assert.equal(nativeCellStatus().compressedBytes,0);
});
test('retry preserves the healthy compressed pack and decoded entry after another action fails',async t=>{
 const old={document:globalThis.document,fetch:globalThis.fetch,createImageBitmap:globalThis.createImageBitmap,Image:globalThis.Image};let healthy=false,fullFetches=0;
 globalThis.document={baseURI:'https://example.test/'};globalThis.createImageBitmap=async()=>({width:31,height:33,close(){}});globalThis.Image=class{width=31;height=33;src='';decode(){return Promise.resolve();}};
 globalThis.fetch=async(url,options)=>{const range=options.headers?.Range;if(!range&&url==='healthy-pack')fullFetches++;return{ok:!!range||url==='healthy-pack'||healthy,status:404,blob:async()=>new Blob([new Uint8Array(range?1:12)])};};
 t.after(async()=>{await prepareSprites([]);Object.assign(globalThis,old);});
 const meta=url=>({kind:'native-cells-v1',cellSize:768,url,frames:Array.from({length:12},(_,i)=>({offset:i,length:1,x:13,y:17,width:31,height:33}))});
 const id='native-retry-proof';await registerSprites(id,{parado:meta('healthy-pack'),attack:meta('failed-pack')},{lazy:true,preload:[],prefetch:false,material:false,trueAlpha:true,frames:12,cellSize:768,cacheWarmup:false});await prepareSprites([id]);
 await assert.rejects(prepareNativeAssets([id]),{status:404});assert.equal(nativeSpriteReadiness([id]).loaded,1);assert.equal(fullFetches,1);
 await prepareSprites([id],undefined,{retry:true});assert.equal(nativeSpriteReadiness([id]).loaded,1,'retry must not erase completed progress');
 healthy=true;await prepareNativeAssets([id]);assert.equal(nativeSpriteReadiness([id]).loaded,2);assert.equal(fullFetches,1,'a validated healthy pack is not fetched twice');assert.equal(nativeCellStatus().compressedBytes,24);
});
