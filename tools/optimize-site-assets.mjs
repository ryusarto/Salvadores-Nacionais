import {execFileSync} from 'node:child_process';
import {heroAssetDelivery} from './lib/hero-asset-delivery.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import sharp from 'sharp';
import {ENCODING_VERSION,encodeAsset,hash} from './lib/asset-encoding.mjs';
import {cacheBase,readEncodingCache} from './lib/encoding-cache.mjs';

sharp.concurrency(1);sharp.cache({memory:8,items:8,files:0});
const option=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);

async function encode(file,cache,force=false){
 const input=await fs.readFile(file),sha=hash(input),base=cacheBase(cache,sha,force);
 const cached=await readEncodingCache(cache,sha,force);if(cached)return cached;
 const {bytes,record}=await encodeAsset(input,{force});
 if(record.changed)await fs.writeFile(base+'.webp',bytes);
 await fs.writeFile(base+'.json',JSON.stringify(record));
 return {...record,cacheFile:record.changed?base+'.webp':null};
}

if(!isMainThread){
 try{parentPort.postMessage({file:workerData.file,record:await encode(workerData.file,workerData.cache,workerData.force)});}
 catch(error){parentPort.postMessage({error:error.stack});}
}else{
 const list=option('list'),cache=option('cache'),output=option('manifest');
 if(!list||!cache||!output)throw Error('Required: --list=file --cache=directory --manifest=file');
 await fs.mkdir(cache,{recursive:true});
 const files=JSON.parse(await fs.readFile(list,'utf8')),records={},jobs=[];let cacheHits=0;
 const remote=process.argv.includes('--immutable-heroes');
 const commit=remote?execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim():null;
 const tree=remote?Object.fromEntries(execFileSync('git',['ls-tree','-rz','HEAD','--','production/sprites/final'],{encoding:'utf8'}).split('\0').filter(Boolean).map(line=>{const [meta,file]=line.split('\t');return[file,meta.split(' ')[2]]})):{};
 for(const file of files){
  const b=await fs.readFile(file),delivery=remote?heroAssetDelivery(file,b,commit,tree[file]):null;
  if(delivery){records[file]={changed:false,originalSha256:hash(b),sha256:hash(b),originalBytes:b.length,bytes:b.length,reason:'full-resolution-immutable-source',cacheFile:null,delivery};continue;}
  if(file.startsWith('production/sprites/final/')&&file.endsWith('.webp')&&!path.basename(file).startsWith('__first-')&&b.length>=200000){
   const cached=await readEncodingCache(cache,hash(b));
   if(cached){records[file]=cached;cacheHits++;}else jobs.push(file);
  }
  else records[file]={changed:false,originalSha256:hash(b),sha256:hash(b),originalBytes:b.length,bytes:b.length,reason:'already-small-or-other-media',cacheFile:null};
 }
 let done=0;
 async function run(file,force=false){return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:{file,cache,force}});
  let received=false;
  worker.once('message',m=>{received=true;if(m.error)reject(Error(m.error));else resolve(m.record);});
  worker.once('error',reject);worker.once('exit',code=>{if(code!==0||!received)reject(Error('Asset worker exited: '+file+' ('+code+')'));});
 });}
 const count=Math.max(1,Math.min(4,Number(option('jobs')||2)));let next=0;
 await Promise.all(Array.from({length:count},async()=>{while(next<jobs.length){const file=jobs[next++];records[file]=await run(file);done++;if(done%25===0||done===jobs.length)console.log('Encoded '+done+'/'+jobs.length);}}));
 // The 5% floor applies to the strip + matching poster together. A tiny poster
 // must use the same RGB transform to prevent a loading colour change.
 for(const file of files.filter(f=>path.basename(f).startsWith('__first-'))){
  const strip=path.join(path.dirname(file),path.basename(file).replace('__first-','')).split(path.sep).join('/');
  if(records[strip]?.changed){
   const sha=records[file].originalSha256,cached=await readEncodingCache(cache,sha,true);
   records[file]=cached||await run(file,true);if(cached)cacheHits++;
   const pair=[records[strip],records[file]],before=pair.reduce((s,r)=>s+r.originalBytes,0),after=pair.reduce((s,r)=>s+r.bytes,0);
   if(after>=before*.95)for(const r of pair)Object.assign(r,{changed:false,reason:'pair-saving-below-five-percent',bytes:r.originalBytes,sha256:r.originalSha256,cacheFile:null,maxRGBError:0,alphaChanges:0,encodedCells:r.originalCells,psnr:null});
  }
 }
 const originalBytes=Object.values(records).reduce((s,r)=>s+r.originalBytes,0),bytes=Object.values(records).reduce((s,r)=>s+r.bytes,0);
 await fs.writeFile(output,JSON.stringify({version:ENCODING_VERSION,originalBytes,bytes,assets:records},null,2)+'\n');
 console.log(JSON.stringify({files:files.length,encoded:jobs.length,cacheHits,originalBytes,bytes,savedPercent:((1-bytes/originalBytes)*100).toFixed(1)}));
}
