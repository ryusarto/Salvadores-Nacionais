import fs from 'node:fs/promises';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {hash,ENCODING_VERSION} from './asset-encoding.mjs';

/** Independent source/delivery pixel audit; never trusts the encoder report alone. */
export async function auditNativeCells({pack,name,source},bytes){
 let drawings=0;
 assert.match(pack,/^djabo-(politico|demonio)(-esquerda)?$/);
 assert.equal(source.sourcePath,`production/sprites/final/${pack}/${name}.webp`);
 const original=await fs.readFile(source.sourcePath);assert.equal(hash(original),source.sourceSha256);
 const raw=await sharp(original).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(source.encoding,ENCODING_VERSION);assert.equal(source.cellSize,768);assert.equal(source.frames.length,12);assert.equal(raw.info.width,9216);assert.equal(raw.info.height,768);
 const delivered=bytes;assert.equal(hash(delivered),source.bundleSha256);let offset=0;
 for(let i=0;i<12;i++){
  const f=source.frames[i];assert.equal(f.offset,offset);offset+=f.length;
  const encoded=delivered.subarray(f.offset,offset);assert.equal(hash(encoded),f.sha256);
  const decoded=await sharp(encoded).ensureAlpha().raw().toBuffer({resolveWithObject:true});assert.equal(decoded.info.width,f.width);assert.equal(decoded.info.height,f.height);
  for(let y=0;y<768;y++)for(let x=0;x<768;x++){
   const a=(y*raw.info.width+i*768+x)*4,inside=x>=f.x&&y>=f.y&&x<f.x+f.width&&y<f.y+f.height;
   if(!inside){assert.equal(raw.data[a+3],0,'cropping preserves every authored pixel');continue;}
   const b=((y-f.y)*f.width+x-f.x)*4;assert.equal(decoded.data[b+3],raw.data[a+3]);
   if(raw.data[a+3])for(let k=0;k<3;k++)assert.ok(Math.abs(decoded.data[b+k]-raw.data[a+k])<=2,'native RGB respects the delivery bound');
   else decoded.data.fill(0,b,b+3);
  }
  assert.equal(hash(decoded.data),f.rgbaSha256);drawings++;
 }
 assert.equal(offset,delivered.length);
 return drawings;
}
