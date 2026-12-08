import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {quantizeRGB,compareRGBA,encodeAsset,cellHashes} from '../../tools/lib/asset-encoding.mjs';

test('distribution quantization preserves all alpha levels and bounds visible RGB error to two',()=>{
 const raw=Buffer.alloc(256*4*4);
 for(let a=0;a<4;a++)for(let n=0;n<256;n++)raw.set([n,255-n,(n*7)%256,[0,1,128,255][a]],(a*256+n)*4);
 const before=Buffer.from(raw),out=quantizeRGB(raw),proof=compareRGBA(raw,out);
 assert.deepEqual(raw,before);assert.equal(proof.alphaChanges,0);assert.equal(proof.maxRGBError,2);
 assert.ok(proof.psnr>40);for(let i=0;i<256*4;i+=4)assert.deepEqual([...out.subarray(i,i+4)],[0,0,0,0]);
});

test('real WebP delivery round-trip keeps dimensions, alpha, and independent drawings',async()=>{
 const width=96,height=32,raw=Buffer.alloc(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const frame=Math.floor(x/height),i=(y*width+x)*4;
  raw.set([(x*7+y)%256,(y*9+frame*50)%256,153,(x+y)%256],i);
 }
 const original=await sharp(raw,{raw:{width,height,channels:4}}).png().toBuffer(),copy=Buffer.from(original);
 const {bytes,record}=await encodeAsset(original,{force:true,effort:0});
 const {data:decoded,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.deepEqual(original,copy);assert.equal(info.width,width);assert.equal(info.height,height);
 const proof=compareRGBA(raw,decoded);assert.equal(proof.alphaChanges,0);assert.ok(proof.maxRGBError<=2);
 assert.equal(record.changed,true);assert.equal(record.frames,3);assert.equal(new Set(cellHashes(decoded,width,height)).size,3);
});

test('compression cannot collapse two subtly different authored drawings',async()=>{
 const width=16,height=8,raw=Buffer.alloc(width*height*4);
 for(let i=0;i<raw.length;i+=4)raw.set([100,100,100,255],i);
 raw[8*4]=101;
 const input=await sharp(raw,{raw:{width,height,channels:4}}).png().toBuffer();
 const {bytes,record}=await encodeAsset(input,{force:true,effort:0});
 assert.equal(record.changed,false);assert.equal(record.reason,'drawing-collision');assert.deepEqual(bytes,input);
});
