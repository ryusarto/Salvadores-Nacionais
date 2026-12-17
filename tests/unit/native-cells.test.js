import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeCellCache} from '../../src/render/native-cells.js';
const flush=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
const meta=(id='memory')=>({kind:'native-cells-v1',cellSize:768,url:id,frames:Array.from({length:12},(_,i)=>({offset:i,length:1,x:20,y:30,width:64,height:64}))});
const image=()=>({width:64,height:64,closed:false,close(){this.closed=true;this.width=this.height=0;}});
test('native cell cache decodes exact independent cells once and evicts by bytes around current pins',async()=>{
 let fetches=0;const images=[],seen=[];
 const cache=createNativeCellCache({maxBytes:2*64*64*4,fetchBlob:async()=>{fetches++;return new Blob([new Uint8Array(12)]);},decode:async(blob,job)=>{seen.push(job.index);const im=image();images.push(im);return im;}}),owner=cache.register(meta(),'body');
 cache.pin([cache.keyFor(owner,0)]);await cache.get(owner,0);await cache.get(owner,1);await cache.get(owner,2);
 assert.equal(fetches,1);assert.deepEqual(seen,[0,1,2]);assert.ok(cache.peek(owner,0));assert.equal(cache.peek(owner,1),null);assert.ok(images[1].closed);assert.ok(cache.status().bytes<=cache.status().maxBytes);
 await cache.get(owner,0);assert.deepEqual(seen,[0,1,2]);cache.release(owner);assert.equal(cache.status().bytes,0);assert.ok(images.every(i=>i.closed));
});
test('native cell cancellation rejects queued work and closes an active late image without reviving the selection',async()=>{
 let finish;const cache=createNativeCellCache({maxConcurrent:1,fetchBlob:async()=>new Blob([new Uint8Array(12)]),decode:()=>new Promise(r=>finish=r)}),owner=cache.register(meta(),'cancel');
 const a=assert.rejects(cache.get(owner,0),{code:'aborted'}),b=assert.rejects(cache.get(owner,1),{code:'aborted'});await flush();cache.release(owner);await Promise.all([a,b]);
 const late=image();finish(late);await flush();assert.ok(late.closed);assert.equal(cache.status().frames,0);assert.equal(cache.status().active,0);
});
test('failed native bundle integrity or geometry is rejected instead of borrowing another pose',async()=>{
 const cache=createNativeCellCache({fetchBlob:async()=>new Blob([new Uint8Array(11)]),decode:async()=>image()}),owner=cache.register(meta(),'bad');
 await assert.rejects(cache.get(owner,7),/length differs/);assert.equal(cache.peek(owner,7),null);
 assert.throws(()=>cache.register({...meta(),frames:[{...meta().frames[0],x:760},...meta().frames.slice(1)]},'invalid'),/geometry/);
});

test('native compressed data has its own hard budget and is released with the decoded frames',async()=>{
 const cache=createNativeCellCache({maxCompressedBytes:12,fetchBlob:async()=>new Blob([new Uint8Array(12)]),decode:async()=>image()}),a=cache.register(meta('a'),'a'),b=cache.register(meta('b'),'b');
 await cache.get(a,0);assert.equal(cache.status().compressedBytes,12);assert.equal(cache.status().totalRetainedBytes,12+64*64*4);
 await assert.rejects(cache.get(b,0),{code:'native-memory-budget'});assert.equal(cache.status().compressedBytes,12);
 cache.release(a);assert.equal(cache.status().compressedBytes,0);assert.equal(cache.status().bytes,0);cache.retry(b);await cache.get(b,0);assert.equal(cache.status().compressedBytes,12);cache.release(b);
});
test('a permanent prefetch failure is quiet until an explicit retry, rather than retrying every render',async()=>{
 let fetches=0;const cache=createNativeCellCache({fetchBlob:async()=>{fetches++;throw Object.assign(Error('404'),{status:404,code:'http'});},decode:async()=>image()}),owner=cache.register(meta(),'failure');
 for(let n=0;n<3;n++)await assert.rejects(cache.get(owner,4,{urgent:false}),{status:404});assert.equal(fetches,1);
 cache.retry(owner);await assert.rejects(cache.get(owner,4,{urgent:false}),{status:404});assert.equal(fetches,2);cache.release(owner);
});
