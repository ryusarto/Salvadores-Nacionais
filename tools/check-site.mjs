// Independent verification against the committed masters, not just the encoder's report.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {hash,compareRGBA,cellHashes,ENCODING_VERSION} from './lib/asset-encoding.mjs';
import {legacyRedirect} from './lib/site-redirect.mjs';
const option=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const root=path.resolve(option('root')||'_site'),report=option('report');
sharp.concurrency(1);sharp.cache({memory:8,items:8,files:0});
const manifest=JSON.parse(await fs.readFile(path.join(root,'asset-manifest.json'),'utf8'));
assert.equal(manifest.version,ENCODING_VERSION);
assert.equal(await fs.readFile(path.join(root,'dist/salvadores-nacionais.html'),'utf8'),legacyRedirect,'previously shared game URL remains available');
const html=await fs.readFile(path.join(root,'index.html'),'utf8'),names=['SPRITES','SPRITEPOSTERS','STAGEPOSTERS','STAGEPACKS','COMIC_UI'],globals={};
for(let i=0;i<names.length;i++){
 const marker='window.__'+names[i]+'=',start=html.indexOf(marker)+marker.length;
 assert.ok(start>=marker.length);
 const end=i<names.length-1?html.indexOf(';window.__'+names[i+1]+'=',start):html.indexOf(';\n',start);
 assert.ok(end>start);globals[names[i]]=JSON.parse(html.slice(start,end));
}
const urls=new Set();
for(const packs of [globals.SPRITES,globals.SPRITEPOSTERS])for(const pack of Object.values(packs))for(const url of Object.values(pack))urls.add(url);
assert.deepEqual(Object.keys(globals.STAGEPOSTERS).sort(),Object.keys(globals.STAGEPACKS).sort(),'every current arena has an embedded preview');
for(const [id,url] of Object.entries(globals.STAGEPOSTERS)){
 assert.match(url,/^data:image\/webp;base64,/,'arena preview is available before external packs');
 const image=await sharp(Buffer.from(url.slice(url.indexOf(',')+1),'base64')).metadata();
 assert.ok(image.width>0&&image.width<=640&&image.height>0&&image.height<=360,id+' valid compact preview');
}
for(const pack of [...Object.values(globals.STAGEPACKS),globals.COMIC_UI].filter(Boolean))for(const asset of Object.values(pack.assets))urls.add(asset.url);
for(const url of urls){assert.match(url,/^assets\/[a-f0-9]{64}\.[a-z0-9]+$/);assert.ok((await fs.stat(path.join(root,url))).isFile(),url);}
const actualFiles=(await fs.readdir(path.join(root,'assets'))).sort();
assert.deepEqual(actualFiles,[...urls].map(u=>u.slice(7)).sort(),'only assets used by the game are published');
let checked=0,optimized=0,originalBytes=0,deliveredBytes=0,maxRGBError=0,minPsnr=Infinity;
for(const [file,record] of Object.entries(manifest.assets)){
 const original=await fs.readFile(file);assert.equal(hash(original),record.originalSha256,file+' original');
 const url='assets/'+record.sha256+path.extname(file);assert.ok(urls.has(url),file+' is reachable');
 const bytes=await fs.readFile(path.join(root,url));assert.equal(hash(bytes),record.sha256,file+' delivery');
 assert.equal(bytes.length,record.bytes);originalBytes+=original.length;deliveredBytes+=bytes.length;
 if(record.changed){
  const a=await sharp(original).ensureAlpha().raw().toBuffer({resolveWithObject:true}),b=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(a.info.width,b.info.width);assert.equal(a.info.height,b.info.height);
  const proof=compareRGBA(a.data,b.data);assert.equal(proof.alphaChanges,0,file+' alpha');assert.ok(proof.maxRGBError<=2,file+' colour');
  assert.equal(proof.alphaSha256,record.alphaSha256);assert.equal(proof.maxRGBError,record.maxRGBError);
  const sourceCells=cellHashes(a.data,a.info.width,a.info.height),runtimeCells=cellHashes(b.data,b.info.width,b.info.height);
  assert.deepEqual(sourceCells,record.originalCells);assert.deepEqual(runtimeCells,record.encodedCells);
  assert.equal(new Set(sourceCells).size,new Set(runtimeCells).size,file+' independent drawings');
  maxRGBError=Math.max(maxRGBError,proof.maxRGBError);if(proof.psnr!==null)minPsnr=Math.min(minPsnr,proof.psnr);optimized++;
 }
 checked++;if(checked%100===0)console.log('Verified '+checked+' assets');
}
// Posters must be exact copies of the decoded first cell after distribution encoding.
for(const [pack,posters]of Object.entries(globals.SPRITEPOSTERS))for(const [name,url]of Object.entries(posters)){
 const stripURL=globals.SPRITES[pack]?.[name];assert.ok(stripURL,pack+'/'+name);
 const full=await sharp(await fs.readFile(path.join(root,stripURL))).metadata();
 const normalize=data=>{for(let i=0;i<data.length;i+=4)if(!data[i+3])data.fill(0,i,i+3);return data;};
 const first=await sharp(await fs.readFile(path.join(root,stripURL))).extract({left:0,top:0,width:full.height,height:full.height}).ensureAlpha().raw().toBuffer();
 const poster=await sharp(await fs.readFile(path.join(root,url))).ensureAlpha().raw().toBuffer();
 assert.ok(normalize(first).equals(normalize(poster)),pack+'/'+name+' exact poster');
}
const result={passed:true,checked,optimized,originalBytes,deliveredBytes,maxRGBError,minPsnr:Number.isFinite(minPsnr)?minPsnr:null,alphaChanges:0,allDrawingsPreserved:true,allLinksLocalAndPresent:true};
if(report)await fs.writeFile(report,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
