import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {encodeAsset} from '../../tools/lib/asset-encoding.mjs';
import {cacheBase,readEncodingCache} from '../../tools/lib/encoding-cache.mjs';

test('warm encoding cache is bound to the original bytes and validates the delivered file',async t=>{
 const cache=await fs.mkdtemp(path.join(os.tmpdir(),'encoding-cache-'));t.after(()=>fs.rm(cache,{recursive:true,force:true}));
 const source=await sharp({create:{width:32,height:32,channels:4,background:{r:101,g:122,b:143,alpha:.7}}}).png().toBuffer();
 const {bytes,record}=await encodeAsset(source,{force:true,effort:0});assert.equal(record.changed,true);
 const base=cacheBase(cache,record.originalSha256,true);
 await fs.writeFile(base+'.json',JSON.stringify(record));await fs.writeFile(base+'.webp',bytes);
 const hit=await readEncodingCache(cache,record.originalSha256,true);
 assert.equal(hit.sha256,record.sha256);assert.equal(hit.cacheFile,base+'.webp');
 assert.equal(await readEncodingCache(cache,record.originalSha256,false),null,'normal and poster decisions stay separate');
 await fs.writeFile(base+'.webp',Buffer.from('broken image'));assert.equal(await readEncodingCache(cache,record.originalSha256,true),null);
 await fs.writeFile(base+'.webp',bytes);await fs.writeFile(base+'.json',JSON.stringify({...record,originalSha256:'wrong'}));
 assert.equal(await readEncodingCache(cache,record.originalSha256,true),null);
 await fs.writeFile(base+'.json','{');assert.equal(await readEncodingCache(cache,record.originalSha256,true),null);
 for(const invalid of [null,[],{}, {...record,changed:'true'}, {...record,bytes:-1}]){
  await fs.writeFile(base+'.json',JSON.stringify(invalid));
  assert.equal(await readEncodingCache(cache,record.originalSha256,true),null,'invalid cache structure must be a miss');
 }
});
