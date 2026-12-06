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
  if(record.originalSha256!==sha)return null;
  if(record.changed){
   if(hash(await fs.readFile(base+'.webp'))!==record.sha256)return null;
  }else if(record.sha256!==sha)return null;
  return {...record,cacheFile:record.changed?base+'.webp':null};
 }catch(error){
  if(['ENOENT','EIO','ETIMEDOUT'].includes(error.code)||error instanceof SyntaxError)return null;
  throw error;
 }
}
