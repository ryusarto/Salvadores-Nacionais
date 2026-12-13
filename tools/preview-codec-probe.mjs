// Diagnostic only: original artwork is read; variants exist only in memory.
// Run from repository root. JSON is written to stdout, not to asset paths.
// Optional: --sharp=path/to/sharp/dist/index.cjs
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const option=n=>process.argv.find(v=>v.startsWith('--'+n+'='))?.slice(n.length+3);
const sharp=option('sharp')?(await import(pathToFileURL(path.resolve(option('sharp'))).href)).default:(await import('sharp')).default;
sharp.concurrency(1);sharp.cache(false);
const hash=b=>createHash('sha256').update(b).digest('hex');
const samples=[['belga','agachar'],['belga','parado'],['mdep','parado'],['franco','parado'],['mdep-exclusive-20261212','golpe-4M'],['belga-exclusive-20261212','golpe-5LLL']];
const resizeOptions={kernel:'lanczos3'};
const webpOptions={quality:90,alphaQuality:100,effort:3};
function compare(a,b){
 if(a.length!==b.length)return {sameLength:false,rgbaExact:false};
 let alphaChanges=0,rgbChanges=0,maxRGBError=0,hiddenRGBChanges=0;
 for(let i=0;i<a.length;i+=4){
  if(a[i+3]!==b[i+3])alphaChanges++;
  for(let c=0;c<3;c++)if(a[i+c]!==b[i+c]){
   rgbChanges++;maxRGBError=Math.max(maxRGBError,Math.abs(a[i+c]-b[i+c]));
   if(!a[i+3]&&!b[i+3])hiddenRGBChanges++;
  }
 }
 return {sameLength:true,rgbaExact:a.equals(b),alphaChanges,rgbChanges,hiddenRGBChanges,maxRGBError};
}
const rows=[];
for(const [pack,name]of samples){
 const masterFile=`production/sprites/final/${pack}/${name}.webp`,previewFile=`production/sprites/final/${pack}/__first-${name}.webp`;
 let master,preview;
 try{[master,preview]=await Promise.all([fs.readFile(masterFile),fs.readFile(previewFile)]);}
 catch(e){if(e.code==='ENOENT'){rows.push({pack,name,skipped:'sample absent'});continue;}throw e;}
 sharp.simd(true);
 const source=await sharp(master).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const originalPreview=await sharp(preview).ensureAlpha().raw().toBuffer();
 const frames=source.info.width/source.info.height,width=128*frames,height=128;
 if(!Number.isInteger(frames))throw Error('Non-square source cells');
 const rawInput=()=>sharp(source.data,{raw:{width:source.info.width,height:source.info.height,channels:4}});
 const standard=async(raw,fastShrinkOnLoad)=>{
  const pipeline=(raw?rawInput():sharp(master)).resize(width,height,{...resizeOptions,fastShrinkOnLoad});
  return pipeline.ensureAlpha().raw().toBuffer();
 };
 const perCell=async()=>{
  const output=Buffer.alloc(width*height*4),side=source.info.height;
  for(let n=0;n<frames;n++){
   const cell=await rawInput().extract({left:n*side,top:0,width:side,height:side}).resize(128,128,resizeOptions).ensureAlpha().raw().toBuffer();
   for(let y=0;y<128;y++)cell.copy(output,(y*width+n*128)*4,y*128*4,(y+1)*128*4);
  }
  return output;
 };
 // Diagnostic alternate recipes. Independent straight RGB is not recommended
 // for production (transparent-edge darkening); premult8 avoids float math
 // at the cost of extra quantization and therefore also needs visual review.
 const separate8=async(premultiplied)=>{
  const count=source.info.width*source.info.height,planes=[];
  for(let c=0;c<4;c++){
   const input=Buffer.alloc(count);
   for(let p=0;p<count;p++)input[p]=c<3&&premultiplied?Math.round(source.data[p*4+c]*source.data[p*4+3]/255):source.data[p*4+c];
   const out=await sharp(input,{raw:{width:source.info.width,height:source.info.height,channels:1}}).resize(width,height,resizeOptions).toColourspace('b-w').raw().toBuffer();
   if(out.length!==width*height)throw Error('Unexpected single-channel raster');
   planes.push(out);
  }
  const output=Buffer.alloc(width*height*4);
  for(let p=0;p<width*height;p++){
   const a=planes[3][p];output[p*4+3]=a;
   for(let c=0;c<3;c++)output[p*4+c]=premultiplied?(a?Math.min(255,Math.round(planes[c][p]*255/a)):0):planes[c][p];
  }
  return output;
 };
 const variants=[
  ['baseline',true,()=>standard(false,true),false],
  ['fast-shrink-off',true,()=>standard(false,false),false],
  ['raw-decode-before-resize',true,()=>standard(true,true),false],
  ['raw-fast-shrink-off',true,()=>standard(true,false),false],
  ['simd-off',false,()=>standard(false,true),false],
  ['simd-off-fast-shrink-off',false,()=>standard(false,false),false],
  ['raw-simd-off',false,()=>standard(true,false),false],
  ['raw-per-cell',true,perCell,true],
  ['raw-per-cell-simd-off',false,perCell,true],
  ['separate-straight-8bit',false,()=>separate8(false),true],
  ['separate-premultiplied-8bit',false,()=>separate8(true),true]
 ];
 const item={pack,name,frames,sourceFile:masterFile,previewFile,sourceSha256:hash(master),sourceRgbaSha256:hash(source.data),originalPreviewSha256:hash(preview),originalPreviewRgbaSha256:hash(originalPreview),variants:[]};
 let baseline;
 for(const [id,simd,run,changesRecipe]of variants){
  sharp.simd(simd);
  try{
   const resized=await run();if(id==='baseline')baseline=resized;
   // Encoding is a separate operation on the exact measured resize raster.
   const encoded=await sharp(resized,{raw:{width,height,channels:4}}).webp(webpOptions).toBuffer();
   const decoded=await sharp(encoded).ensureAlpha().raw().toBuffer();
   item.variants.push({id,simd,changesRecipe,resizedRgbaSha256:hash(resized),resizedVsLocalBaseline:compare(baseline,resized),webpSha256:hash(encoded),webpBytes:encoded.length,previewRgbaSha256:hash(decoded),containerMatchesOriginal:encoded.equals(preview),previewVsOriginal:compare(originalPreview,decoded)});
  }catch(e){item.variants.push({id,simd,changesRecipe,error:e.message});}
 }
 rows.push(item);
}
console.log(JSON.stringify({method:'Read-only resize variants; all decoded RGBA comparisons are exact with no tolerance. Separate-channel/per-cell variants are diagnostic alternate recipes, not approved production changes.',platform:process.platform,architecture:process.arch,versions:sharp.versions,concurrency:1,cache:false,resizeOptions,webpOptions,rows},null,2));
