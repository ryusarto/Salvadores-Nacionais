import {decodeNativeCellOffThread,spriteWorkerAvailable} from './sprite-worker.js';
import {recolorPixels} from './sprite-pixels.js';
import {fetchAssetBlob,loadAssetImage} from './asset-loading.js';

const error=(message,code='native-cell')=>Object.assign(Error(message),{code});
const close=image=>{if(!image)return;if(image.close)image.close();else if(typeof image.src==='string')image.src='';else if(image.getContext)image.width=image.height=0;};
let bitmapDisabled=false;
export async function decodeNativeBitmap(blob,{timeoutMs=8000,signal}={}){
 if(signal?.aborted)throw error('Native bitmap cancelled','aborted');
 if(typeof createImageBitmap==='function'&&!bitmapDisabled){
  let timer,onAbort;
  const native=Promise.resolve().then(()=>createImageBitmap(blob));
  const deadline=new Promise((_,reject)=>{
   onAbort=()=>{bitmapDisabled=true;reject(error('Native bitmap cancelled','aborted'));};
   signal?.addEventListener('abort',onAbort,{once:true});
   timer=setTimeout(()=>{bitmapDisabled=true;reject(error('Native bitmap decode timed out','native-decode-timeout'));},timeoutMs);
   if(signal?.aborted)onAbort();
  });
  try{const image=await Promise.race([native,deadline]);if(signal?.aborted){close(image);throw error('Native bitmap cancelled','aborted');}return image;}
  catch(e){native.then(close,()=>{});if(e.code==='aborted')throw e;}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',onAbort);}
 }
 const url=URL.createObjectURL(blob);try{return await loadAssetImage(url,{signal,attempts:1,timeoutMs});}finally{URL.revokeObjectURL(url);}
}

const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
async function decodeImage(blob,job){
 const {palette,owner,index}=job,f=owner.meta.frames[index];
 if(palette&&spriteWorkerAvailable()){
  try{return(await decodeNativeCellOffThread(blob,{url:job.key,signal:job.signal,palette,x:f.x,y:f.y,size:owner.meta.cellSize})).bitmap;}
  catch(e){if(e.code==='aborted')throw e;}
 }
 const image=await decodeNativeBitmap(blob,{signal:job.signal});
 if(!palette)return image;
 const size=owner.meta.cellSize,cell=document.createElement('canvas');cell.width=cell.height=size;
 const c=cell.getContext('2d',{willReadFrequently:true});c.drawImage(image,f.x,f.y);close(image);
 const pixels=c.getImageData(0,0,size,size);recolorPixels(pixels.data,palette);c.putImageData(pixels,0,0);
 const out=document.createElement('canvas');out.width=out.height=size;const o=out.getContext('2d');o.shadowColor='rgba(70, 200, 255, 0.95)';o.shadowBlur=Math.round(size/36);o.drawImage(cell,0,0);o.drawImage(cell,0,0);return out;
}

/** Native cells are independent approved drawings; this cache never borrows another frame. */
export function createNativeCellCache({maxBytes=216*1024*1024,maxCompressedBytes=448*1024*1024,maxConcurrent=2,fetchBlob=fetchAssetBlob,decode=decodeImage}={}){
 const entries=new Map(),queue=[];let active=0,bytes=0,clock=0,decodes=0,peakBytes=0,compressedBytes=0,peakCompressedBytes=0;let pins=new Set();let maxDecodeMs=0,maxDemandQueueMs=0;
 function trim(){
  const older=[...entries.values()].filter(e=>e.image&&!pins.has(e.key)).sort((a,b)=>a.used-b.used);
  while(bytes>maxBytes&&older.length){const e=older.shift();close(e.image);bytes-=e.bytes;e.image=null;entries.delete(e.key);}
 }
 function pump(){while(active<maxConcurrent&&queue.length){
  queue.sort((a,b)=>b.priority-a.priority||b.urgent-a.urgent||a.order-b.order);const job=queue.shift();
  if(job.generation!==job.owner.generation){job.reject(error('Native cell cancelled','aborted'));if(entries.get(job.key)===job)entries.delete(job.key);continue;}
  active++;
  Promise.resolve().then(async()=>{
   const blob=await frameBlob(job.owner,job.index),f=job.owner.meta.frames[job.index];
   const decodeStart=performance.now();
   const image=await decode(blob,job);
   maxDecodeMs=Math.max(maxDecodeMs,performance.now()-decodeStart);if(job.urgent)maxDemandQueueMs=Math.max(maxDemandQueueMs,decodeStart-job.demandAt);
   if(job.generation!==job.owner.generation){close(image);throw error('Late native cell cancelled','aborted');}
   if(image.width!==(job.palette?job.owner.meta.cellSize:f.width)||image.height!==(job.palette?job.owner.meta.cellSize:f.height)){close(image);throw error('Native drawing dimensions differ from manifest');}
   job.image=image;job.cell=job.palette?{x:0,y:0,width:ownerSize(job),height:ownerSize(job)}:f;job.bytes=job.cell.width*job.cell.height*4;job.used=++clock;bytes+=job.bytes;decodes++;peakBytes=Math.max(peakBytes,bytes);trim();
   return job;
  }).then(job.resolve,e=>{if(entries.get(job.key)===job)entries.delete(job.key);if(job.generation===job.owner.generation&&e.code!=='aborted')job.owner.cellFailures.set(job.key,e);job.reject(e);}).finally(()=>{active--;pump();});
 }}
 const fullSize=owner=>owner.meta.frames.at(-1).offset+owner.meta.frames.at(-1).length;
 function adoptFull(owner,blob){
  if(owner.blob)return owner.blob;
  const prior=[...owner.frameBlobs.values()].reduce((n,b)=>n+b.size,0);
  if(compressedBytes-prior+blob.size>maxCompressedBytes)throw error('Native compressed data exceeds its budget','native-memory-budget');
  compressedBytes+=blob.size-prior;owner.frameBlobs.clear();owner.blob=blob;peakCompressedBytes=Math.max(peakCompressedBytes,compressedBytes);return blob;
 }
 async function bundle(owner){
  if(owner.blob)return owner.blob;if(owner.loading)return owner.loading;if(owner.failed)throw owner.failed;
  const generation=owner.generation,signal=owner.controller.signal;
  owner.loading=fetchBlob(owner.meta.url,{signal,priority:'essential',timeoutMs:15000}).then(async blob=>{
   if(blob.size!==fullSize(owner))throw error('Native bundle length differs from manifest');
   if(owner.meta.bundleSha256&&typeof globalThis.crypto?.subtle?.digest==='function'&&await digest(await blob.arrayBuffer())!==owner.meta.bundleSha256)throw error('Native bundle checksum mismatch');
   if(generation!==owner.generation||signal.aborted)throw error('Native bundle cancelled','aborted');
   owner.failed=null;return adoptFull(owner,blob);
  }).catch(e=>{if(generation===owner.generation)owner.failed=e;throw e;}).finally(()=>{if(generation===owner.generation)owner.loading=null;});
  return owner.loading;
 }
 async function frameBlob(owner,index){
  const f=owner.meta.frames[index],slice=blob=>blob.slice(f.offset,f.offset+f.length,'image/webp');
  if(owner.blob)return slice(owner.blob);if(owner.failed)throw owner.failed;
  if(owner.loading){await owner.loading;return frameBlob(owner,index);}
  if(owner.frameBlobs.has(index))return owner.frameBlobs.get(index);
  if(owner.frameLoads.has(index))return owner.frameLoads.get(index);
  // Probe one range first. A server returning200 is retained once as a complete
  // bundle, rather than downloading it again for every concurrent cell.
  if(owner.probe){await owner.probe;return frameBlob(owner,index);}
  const generation=owner.generation,signal=owner.controller.signal;
  const load=async()=>{
   let blob=await fetchBlob(owner.meta.url,{signal,priority:'essential',timeoutMs:15000,range:{start:f.offset,end:f.offset+f.length-1}});
   if(generation!==owner.generation||signal.aborted)throw error('Native cell cancelled','aborted');
   const whole=blob.size===fullSize(owner),expected=whole?owner.meta.bundleSha256:f.sha256;
   if(!whole&&blob.size!==f.length)throw error('Native bundle length differs from manifest');
   if(expected&&typeof globalThis.crypto?.subtle?.digest==='function'&&await digest(await blob.arrayBuffer())!==expected)throw error('Native drawing checksum mismatch');
   if(generation!==owner.generation||signal.aborted)throw error('Native cell cancelled','aborted');
   if(whole)return slice(adoptFull(owner,blob));
   if(owner.blob)return slice(owner.blob);
   if(compressedBytes+blob.size>maxCompressedBytes)throw error('Native compressed data exceeds its budget','native-memory-budget');
   blob=blob.slice(0,blob.size,'image/webp');owner.frameBlobs.set(index,blob);compressedBytes+=blob.size;peakCompressedBytes=Math.max(peakCompressedBytes,compressedBytes);return blob;
  };
  const pending=load().catch(e=>{if(generation===owner.generation)owner.failed=e;throw e;}).finally(()=>{if(generation===owner.generation){if(owner.frameLoads.get(index)===pending)owner.frameLoads.delete(index);if(owner.probe===pending)owner.probe=null;}});
  owner.frameLoads.set(index,pending);if(!owner.probed){owner.probed=true;owner.probe=pending;}return pending;
 }

 function register(meta,id){
  if(meta.kind!=='native-cells-v1'||meta.cellSize!==768||meta.frames?.length!==12)throw error('Invalid native-cell manifest');
  let offset=0;for(const f of meta.frames){if(f.offset!==offset||!Number.isInteger(f.length)||f.length<1||f.width<1||f.height<1||f.x<0||f.y<0||f.x+f.width>768||f.y+f.height>768)throw error('Invalid native-cell geometry');offset+=f.length;}
  return{meta,id,generation:0,controller:new AbortController(),blob:null,loading:null,failed:null,frameBlobs:new Map(),frameLoads:new Map(),probed:false,probe:null,cellFailures:new Map()};
 }
 function restart(owner,retain){
  owner.controller.abort();owner.generation++;owner.controller=new AbortController();
  if(!retain){if(owner.blob)compressedBytes-=owner.blob.size;compressedBytes-=[...owner.frameBlobs.values()].reduce((n,b)=>n+b.size,0);owner.frameBlobs.clear();owner.blob=null;}
  owner.frameLoads.clear();owner.probe=null;owner.probed=!!owner.blob||owner.frameBlobs.size>0;owner.loading=null;owner.failed=null;owner.cellFailures.clear();
  for(const [key,e]of entries)if(e.owner===owner){
   if(retain&&e.image)continue;
   const at=queue.indexOf(e);if(at>=0)queue.splice(at,1);e.reject?.(error('Native cell cancelled','aborted'));if(e.image){close(e.image);bytes-=e.bytes;}entries.delete(key);if(!retain)pins.delete(key);
  }
 }
 const release=owner=>restart(owner,false);

 const ownerSize=job=>job.owner.meta.cellSize;
 const keyFor=(owner,index,alt=false)=>owner.id+':'+index+(alt?':alt':':base');
 function get(owner,index,{urgent=true,lookahead=false,palette=null}={}){
  const key=keyFor(owner,index,!!palette);if(owner.failed)return Promise.reject(owner.failed);if(owner.cellFailures.has(key))return Promise.reject(owner.cellFailures.get(key));const existing=entries.get(key);if(existing){existing.used=++clock;if(urgent){if(!existing.urgent)existing.demandAt=performance.now();existing.urgent=clock;existing.priority=2;}else if(lookahead)existing.priority=Math.max(1,existing.priority);return existing.image?Promise.resolve(existing):existing.promise;}
  const job={enqueuedAt:performance.now(),demandAt:urgent?performance.now():0,priority:urgent?2:lookahead?1:0,key,owner,index,palette,signal:owner.controller.signal,generation:owner.generation,image:null,bytes:0,used:++clock,urgent:urgent?clock:0,order:clock};
  job.promise=new Promise((resolve,reject)=>{job.resolve=resolve;job.reject=reject;});entries.set(key,job);queue.push(job);pump();return job.promise;
 }
 const peek=(owner,index,alt=false)=>{const e=entries.get(keyFor(owner,index,alt));if(e?.image){e.used=++clock;return e;}return null;};
 return{register,release,bundle,get,peek,keyFor,complete:owner=>!!owner.blob,retry(owner){restart(owner,true);},pin(keys){pins=new Set(keys);trim();},status(){return{bytes,maxBytes,peakBytes,compressedBytes,maxCompressedBytes,peakCompressedBytes,totalRetainedBytes:bytes+compressedBytes,maxDecodeMs,maxDemandQueueMs,active,queued:queue.length,decodes,frames:[...entries.values()].filter(e=>e.image).length};}};
}
export const nativeCellCache=createNativeCellCache();
