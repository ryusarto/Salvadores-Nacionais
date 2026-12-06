import fs from 'node:fs/promises';
import path from 'node:path';
import {ENCODING_VERSION,hash} from './asset-encoding.mjs';

export function cacheBase(cache,sha,force=false){return path.join(cache,sha+'-'+ENCODING_VERSION+(force?'-poster':''));}

// A cache hit never starts a native image worker. The independent raster audit
// still runs against every delivered image before the site is declared ready.
export async function readEncodingCache(cache,sha,force=false){
 const base=cacheBase(cache,sha,force);
 try{
  const record=JSON.parse(await fs.readFile(base+'.json','utf8'));
  const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
  if(!record||typeof record!=='object'||Array.isArray(record)||record.originalSha256!==sha||!digest(record.sha256)||typeof record.changed!=='boolean'
    ||!Number.isSafeInteger(record.originalBytes)||record.originalBytes<=0||!Number.isSafeInteger(record.bytes)||record.bytes<=0
    ||!Number.isSafeInteger(record.width)||record.width<=0||!Number.isSafeInteger(record.height)||record.height<=0
    ||!Number.isSafeInteger(record.frames)||record.frames<0||record.alphaChanges!==0||!digest(record.alphaSha256)
    ||!Number.isInteger(record.maxRGBError)||record.maxRGBError<0||record.maxRGBError>2
    ||![record.originalCells,record.encodedCells].every(a=>Array.isArray(a)&&a.length===record.frames&&a.every(digest)))return null;
  if(record.changed){
   if(hash(await fs.readFile(base+'.webp'))!==record.sha256)return null;
  }else if(record.sha256!==sha)return null;
  return {...record,cacheFile:record.changed?base+'.webp':null};
 }catch(error){
  if(['ENOENT','EIO','ETIMEDOUT'].includes(error.code)||error instanceof SyntaxError)return null;
  throw error;
 }
}
