import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import sharp from 'sharp';
import {ENCODING_VERSION,hash} from '../../tools/lib/asset-encoding.mjs';
import {legacyRedirect} from '../../tools/lib/site-redirect.mjs';
import {writePwa} from '../../tools/lib/pwa.mjs';
const exec=promisify(execFile),checker=path.resolve('tools/check-site.mjs');

test('compact delivery verifies embedded arena posters and still rejects a missing external asset',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'compact-posters-'));
 try{
  await fs.mkdir(path.join(root,'assets'));await fs.mkdir(path.join(root,'dist'));
  const bytes=await sharp({create:{width:16,height:9,channels:4,background:'#78384a'}}).webp({lossless:true}).toBuffer();
  const original=path.join(root,'master.webp'),sha256=hash(bytes),url='assets/'+sha256+'.webp';
  await fs.writeFile(original,bytes);await fs.writeFile(path.join(root,url),bytes);
  await fs.writeFile(path.join(root,'dist/salvadores-nacionais.html'),legacyRedirect);
  const globals={SPRITES:{},SPRITEPOSTERS:{},STAGEPOSTERS:{palco:'data:image/webp;base64,'+bytes.toString('base64')},STAGEPACKS:{palco:{assets:{miniatura:{url}}}},COMIC_UI:null};
  await writePwa(path.join(root,'index.html'));
  await fs.writeFile(path.join(root,'index.html'),'<link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="app-icons/icon-180.png">'+Object.entries(globals).map(([k,v])=>'window.__'+k+'='+JSON.stringify(v)+';').join('')+'\n');
  await fs.writeFile(path.join(root,'asset-manifest.json'),JSON.stringify({version:ENCODING_VERSION,assets:{[original]:{originalSha256:sha256,sha256,bytes:bytes.length,changed:false}}}));
  const {stdout}=await exec(process.execPath,[checker,'--root='+root]);
  assert.equal(JSON.parse(stdout.trim()).passed,true);
  await fs.unlink(path.join(root,url));
  await assert.rejects(exec(process.execPath,[checker,'--root='+root]),/ENOENT/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
