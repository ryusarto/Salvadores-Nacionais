import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeNativeBitmap} from '../../src/render/native-cells.js';
test('abort rejects before/during bitmap work and closes late pixels without accumulating new bitmap jobs',async t=>{
 const {decodeNativeBitmap:decode}=await import('../../src/render/native-cells.js?abort-control');
 const saved={Image:globalThis.Image,createImageBitmap:globalThis.createImageBitmap};t.after(()=>Object.assign(globalThis,saved));
 let resolve,calls=0;globalThis.createImageBitmap=()=>{calls++;return new Promise(r=>resolve=r);};globalThis.Image=class{width=64;decode(){return Promise.resolve();}};
 const before=new AbortController();before.abort();await assert.rejects(decode(new Blob(),{signal:before.signal}),{code:'aborted'});assert.equal(calls,0);
 const pending=new AbortController(),work=decode(new Blob(),{signal:pending.signal,timeoutMs:100});await Promise.resolve();pending.abort();await assert.rejects(work,{code:'aborted'});
 const late={closed:false,close(){this.closed=true;}};resolve(late);await Promise.resolve();await Promise.resolve();assert.ok(late.closed);
 await decode(new Blob());assert.equal(calls,1,'cancelled native work disables further unabortable bitmap allocation');
});
test('stalled bitmap decoding switches to bounded Image.decode and closes a late bitmap',async t=>{
 const saved={Image:globalThis.Image,createImageBitmap:globalThis.createImageBitmap};t.after(()=>Object.assign(globalThis,saved));
 let resolve,calls=0;globalThis.createImageBitmap=()=>{calls++;return new Promise(r=>resolve=r);};
 globalThis.Image=class{width=64;height=64;decode(){return Promise.resolve();}};
 const recovered=await decodeNativeBitmap(new Blob(['webp']),{timeoutMs:5});assert.equal(recovered.width,64);
 const late={closed:false,close(){this.closed=true;}};resolve(late);await Promise.resolve();await Promise.resolve();assert.ok(late.closed);
 await decodeNativeBitmap(new Blob(['webp']),{timeoutMs:5});assert.equal(calls,1,'a broken bitmap path cannot accumulate more abandoned decodes');
});
