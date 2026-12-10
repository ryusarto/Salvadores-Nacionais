import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run=promisify(execFile),exporter=new URL('../../tools/export-hero-fx-hd12.mjs',import.meta.url).pathname;
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'hero-fx-test-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const source=path.join(root,'source'),out=path.join(root,'out');await fs.mkdir(source);const groups=[];
 // Synthetic isolated shapes are test fixtures, never deliverable game art.
 for(let g=0;g<3;g++){
  const pieces=[];for(let k=0;k<4;k++)pieces.push({input:await sharp({create:{width:80,height:120,channels:4,background:{r:50+g*50+k*10,g:70,b:180,alpha:1}}}).png().toBuffer(),left:k*300+110,top:100});
  const bytes=await sharp({create:{width:1200,height:400,channels:4,background:'#00000000'}}).composite(pieces).png().toBuffer();const file='g'+g+'.png';await fs.writeFile(path.join(source,file),bytes);
  groups.push({file,size:[1200,400],grid:[4,1],sha256:createHash('sha256').update(bytes).digest('hex'),anchors:Array.from({length:4},(_,k)=>[k*300+150,200]),rects:Array.from({length:4},(_,k)=>[k*300,0,300,400])});
 }
 const record={fixedScale:.88,pivot:[384,384],groups},registration={character:'chapuh',pinscherFixedScale:.88,effects:{'fx-one':record}};
 const save=()=>fs.writeFile(path.join(source,'registration-fx.json'),JSON.stringify(registration));await save();
 return{source,out,registration,record,save,args:[exporter,'--source='+source,'--out='+out]};
}
test('FX exports twelve exact transparent native cells at a fixed optical pivot without runtime activation',async t=>{
 const f=await fixture(t);await run(process.execPath,f.args);const m=JSON.parse(await fs.readFile(path.join(f.out,'manifest-fx.json'))),a=m.effects[0];
 assert.equal(a.frames.length,12);assert.equal(a.runtimeApproved,false);assert.equal(new Set(a.frames.map(x=>x.sha256)).size,12);assert.deepEqual(a.pivot,[384,384]);
 const png=await sharp(path.join(f.out,'fx-one.png')).raw().toBuffer(),webp=await sharp(path.join(f.out,'fx-one.webp')).raw().toBuffer();assert.deepEqual(png,webp);
 const meta=await sharp(path.join(f.out,'fx-one.png')).metadata();assert.equal(meta.width,9216);assert.equal(meta.height,768);assert.equal(meta.hasAlpha,true);
});
test('incremental FX export preserves other candidates and refuses stale source hashes or physical dog rescaling',async t=>{
 const f=await fixture(t);await run(process.execPath,f.args);
 f.registration.effects['fx-two']=f.record;await f.save();await run(process.execPath,[...f.args,'--effect=fx-two']);
 assert.equal(JSON.parse(await fs.readFile(path.join(f.out,'manifest-fx.json'))).effects.length,2);
 f.registration.effects={'pinscher-correr':{...f.record,fixedScale:.9}};await f.save();await assert.rejects(run(process.execPath,f.args),/same physical unit/);
 f.registration.effects={'fx-one':structuredClone(f.record)};f.registration.effects['fx-one'].groups[0].sha256='0'.repeat(64);await f.save();await assert.rejects(run(process.execPath,f.args),/Changed selected source/);
});
test('FX rejects rectangles that cut ink and refuses enlargement',async t=>{
 const f=await fixture(t);f.record.groups[0].rects[0]=[120,100,20,20];await f.save();await assert.rejects(run(process.execPath,f.args),/cuts effect ink/);
 f.record.fixedScale=1.2;await f.save();await assert.rejects(run(process.execPath,f.args),/fixed scale/);
});

test('effect export cannot overwrite a source in any descendant output folder',async t=>{
 const f=await fixture(t);await assert.rejects(run(process.execPath,[exporter,'--source='+f.source,'--out='+path.join(f.source,'propostas')]),/overwrite sources/);
});
test('complete ownership proof refuses omitted detached particles and low-alpha glow outside opaque component boxes',async t=>{
 for(const components of [false,true]){
  const f=await fixture(t),group=f.record.groups[0],file=path.join(f.source,group.file);
  const bytes=await sharp(await fs.readFile(file)).composite([{input:await sharp({create:{width:2,height:2,channels:4,background:{r:31,g:77,b:219,alpha:.4}}}).png().toBuffer(),left:290,top:60}]).png().toBuffer();
  await fs.writeFile(file,bytes);group.sha256=createHash('sha256').update(bytes).digest('hex');
  if(components)for(const g of f.record.groups)delete g.rects;else group.rects[0]=[0,0,280,400];
  await f.save();await assert.rejects(run(process.execPath,f.args),/Incomplete or shared effect ownership/);
  await assert.rejects(fs.access(path.join(f.out,'fx-one.webp')));
 }
});
