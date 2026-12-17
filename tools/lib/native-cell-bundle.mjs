import sharp from 'sharp';
import {quantizeRGB,compareRGBA,ENCODING_VERSION} from './asset-encoding.mjs';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {join} from 'node:path';
const hash=b=>createHash('sha256').update(b).digest('hex');
export const NATIVE_CELL_VERSION=1;
export const nativeCellPack=id=>/^djabo-(politico|demonio)(-esquerda)?$/.test(id);

// Same bounded RGB delivery encoding as the compact site: alpha and geometry stay exact.
export async function createNativeCellBundle(input){
 const {data,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const size=info.height,count=info.width/size;
 if(!Number.isInteger(count)||count!==12||size!==768)throw Error('Native cell source must contain twelve 768px drawings');
 const chunks=[],frames=[];let offset=0;
 for(let i=0;i<count;i++){
  let x0=size,y0=size,x1=-1,y1=-1;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(data[(y*info.width+i*size+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  if(x1<0)throw Error('Empty native drawing '+i);
  const width=x1-x0+1,height=y1-y0+1,pixels=Buffer.alloc(width*height*4);
  for(let y=0;y<height;y++)data.copy(pixels,y*width*4,((y+y0)*info.width+i*size+x0)*4,((y+y0)*info.width+i*size+x0+width)*4);
  // Transparent RGB has no authored visible content and must not affect equality.
  for(let p=0;p<pixels.length;p+=4)if(!pixels[p+3])pixels.fill(0,p,p+3);
  const runtimePixels=quantizeRGB(pixels);
  const bytes=await sharp(runtimePixels,{raw:{width,height,channels:4}}).webp({lossless:true,effort:2}).toBuffer();
  const decoded=await sharp(bytes).ensureAlpha().raw().toBuffer();
  for(let p=0;p<decoded.length;p+=4)if(!decoded[p+3])decoded.fill(0,p,p+3);
  const proof=compareRGBA(pixels,decoded);
  if(proof.alphaChanges||proof.maxRGBError>2||!decoded.equals(runtimePixels))throw Error('Native drawing violated the delivery contract '+i);
  frames.push({offset,length:bytes.length,x:x0,y:y0,width,height,sha256:hash(bytes),rgbaSha256:hash(decoded),maxRGBError:proof.maxRGBError});chunks.push(bytes);offset+=bytes.length;
 }
 return{bytes:Buffer.concat(chunks),meta:{kind:'native-cells-v1',version:NATIVE_CELL_VERSION,encoding:ENCODING_VERSION,cellSize:size,sourceSha256:hash(input),frames}};
}
export async function cachedNativeCellBundle(file,cache='.cache/native-cells-v1-rgb4'){
 const input=await readFile(file),key=hash(input),base=join(cache,key);await mkdir(cache,{recursive:true});
 try{
  const meta=JSON.parse(await readFile(base+'.json','utf8')),bytes=await readFile(base+'.snframes');
  if(meta.kind==='native-cells-v1'&&meta.encoding===ENCODING_VERSION&&meta.sourceSha256===key&&meta.bundleSha256===hash(bytes))return{file:base+'.snframes',meta:{...meta,sourcePath:file}};
 }catch{/* rebuild absent or corrupted derivatives from the approved source */}
 const {bytes,meta}=await createNativeCellBundle(input);meta.sourcePath=file;meta.bundleSha256=hash(bytes);
 await writeFile(base+'.snframes',bytes);await writeFile(base+'.json',JSON.stringify(meta));return{file:base+'.snframes',meta:{...meta,sourcePath:file}};
}


/** Versioned delivery files keep a clean checkout's dist references usable. */
export async function deliveryNativeCellBundle(file,directory='production/sprites/native-cells-v1'){
 const input=await readFile(file),sourceSha=hash(input),base=join(directory,sourceSha);
 try{const meta=JSON.parse(await readFile(base+'.json','utf8')),bytes=await readFile(base+'.snframes');
  if(meta.version===NATIVE_CELL_VERSION&&meta.encoding===ENCODING_VERSION&&meta.sourceSha256===sourceSha&&meta.bundleSha256===hash(bytes))return{file:base+'.snframes',meta:{...meta,sourcePath:file}};
 }catch{/* generate only a missing/stale technical derivative */}
 const derived=await cachedNativeCellBundle(file);await mkdir(directory,{recursive:true});
 await copyFile(derived.file,base+'.snframes');await writeFile(base+'.json',JSON.stringify(derived.meta));
 return{file:base+'.snframes',meta:{...derived.meta,sourcePath:file}};
}
