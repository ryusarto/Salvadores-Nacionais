import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const sha=b=>createHash('sha256').update(b).digest('hex');
const visible=b=>{for(let p=0;p<b.length;p+=4)if(!b[p+3])b.fill(0,p,p+3);return b;};

test('exporting translucent drawings preserves every cell and the exact loading poster',async t=>{
 const root=await mkdtemp(join(tmpdir(),'franco-export-test-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const dir=join(root,'matrizes/right/golpe-c1'),out=join(root,'output');await mkdir(dir,{recursive:true});
 // Synthetic connected shapes exercise edge alpha; these are test data, not art assets.
 for(let group=0;group<3;group++){
  const raw=Buffer.alloc(2172*724*4);
  for(let frame=0;frame<4;frame++)for(let y=100;y<700;y++)for(let x=150;x<390;x++){
   const p=(y*2172+frame*543+x)*4;raw[p]=197+group;raw[p+1]=61+frame*7;raw[p+2]=143;raw[p+3]=x<155||x>385?127+y%97:240;
  }
  await sharp(raw,{raw:{width:2172,height:724,channels:4}}).png().toFile(join(dir,'grupo-'+(group+1)+'.png'));
 }
 await writeFile(join(root,'inventory.json'),JSON.stringify({character:'franco',cell:[768,768],foot:[384,700],framesPerAction:12,inventory:[{action:'golpe-c1',direction:'right',frames:12,groups:3}]}));
 const run=spawnSync(process.execPath,['tools/export-franco-v6.mjs','--source='+root,'--out='+out],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:60000});
 assert.equal(run.status,0,run.stderr||run.stdout);
 const m=JSON.parse(await readFile(join(out,'manifest.json'))),e=m.inventory[0];assert.equal(e.status,'candidate-needs-visual-review',e.reason);
 const pixels=visible(await sharp(join(out,'right/golpe-c1.png')).ensureAlpha().raw().toBuffer());
 const encoded=visible(await sharp(join(out,'right/golpe-c1.webp')).ensureAlpha().raw().toBuffer());assert.ok(pixels.equals(encoded));
 const hashes=[];
 for(let index=0;index<12;index++){
  const frame=Buffer.alloc(768*768*4);for(let y=0;y<768;y++)pixels.copy(frame,y*768*4,(y*9216+index*768)*4,(y*9216+(index+1)*768)*4);
  hashes.push(sha(frame));assert.equal(hashes.at(-1),e.frames[index].sha256,'packed cell '+index);
  if(!index)assert.ok(visible(await sharp(join(out,'right/__first-golpe-c1.webp')).ensureAlpha().raw().toBuffer()).equals(frame),'poster is exactly cell zero');
 }
 assert.equal(new Set(hashes).size,12);
});
