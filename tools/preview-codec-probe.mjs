// Read-only diagnostic. Writes only the explicit report path, never source art.
// Usage: node probe.mjs --report=report.json [--sharp=path/to/sharp/lib/index.js]
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const option=n=>process.argv.find(v=>v.startsWith('--'+n+'='))?.slice(n.length+3);
const sharp=option('sharp')?(await import(pathToFileURL(path.resolve(option('sharp'))).href)).default:(await import('sharp')).default;
sharp.concurrency(1);sharp.cache({memory:8,items:8,files:0});
const hash=b=>createHash('sha256').update(b).digest('hex');
const root=process.cwd();
const chunks=b=>{
 const result=[];
 for(let i=12;i+8<=b.length;){
  const type=b.toString('ascii',i,i+4),bytes=b.readUInt32LE(i+4),end=i+8+bytes;
  if(end>b.length)throw Error('Truncated RIFF');
  result.push({type,bytes,sha256:hash(b.subarray(i+8,end))});i=end+(bytes%2);
 }
 return result;
};
const samples=[['belga','agachar'],['belga','parado'],['mdep','parado'],['franco','parado'],['mdep-exclusive-20261212','golpe-4M'],['belga-exclusive-20261212','golpe-5LLL']];
const rows=[];
for(const [pack,name]of samples){
 const masterFile=`production/sprites/final/${pack}/${name}.webp`,previewFile=`production/sprites/final/${pack}/__first-${name}.webp`;
 let master,original;
 try{[master,original]=await Promise.all([fs.readFile(path.join(root,masterFile)),fs.readFile(path.join(root,previewFile))]);}
 catch(e){if(e.code==='ENOENT'){rows.push({pack,name,skipped:'sample path absent'});continue;}throw e;}
 const meta=await sharp(master).metadata(),frames=meta.width/meta.height;
 const sourceRgba=await sharp(master).ensureAlpha().raw().toBuffer();
 const resizedRgba=await sharp(master).resize(128*frames,128,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer();
 const expected=await sharp(master).resize(128*frames,128,{kernel:'lanczos3'}).webp({quality:90,alphaQuality:100,effort:3}).toBuffer();
 const [a,b]=await Promise.all([sharp(original).ensureAlpha().raw().toBuffer({resolveWithObject:true}),sharp(expected).ensureAlpha().raw().toBuffer({resolveWithObject:true})]);
 let alphaChanges=0,rgbChanges=0,maxRGBError=0,hiddenRGBChanges=0;
 if(a.data.length!==b.data.length)throw Error('Different raster sizes');
 for(let i=0;i<a.data.length;i+=4){
  if(a.data[i+3]!==b.data[i+3])alphaChanges++;
  for(let c=0;c<3;c++)if(a.data[i+c]!==b.data[i+c]){
   rgbChanges++;maxRGBError=Math.max(maxRGBError,Math.abs(a.data[i+c]-b.data[i+c]));
   if(!a.data[i+3]&&!b.data[i+3])hiddenRGBChanges++;
  }
 }
 rows.push({pack,name,masterFile,previewFile,frames,sourceSha256:hash(master),sourceRgbaSha256:hash(sourceRgba),resizedRgbaSha256:hash(resizedRgba),originalPreviewSha256:hash(original),regeneratedSha256:hash(expected),containerEqual:original.equals(expected),originalChunks:chunks(original),regeneratedChunks:chunks(expected),originalRgbaSha256:hash(a.data),regeneratedRgbaSha256:hash(b.data),rgbaExact:a.data.equals(b.data),dimensionsEqual:a.info.width===b.info.width&&a.info.height===b.info.height,alphaChanges,rgbChanges,hiddenRGBChanges,maxRGBError});
}
const result={method:'Independently regenerate exact production recipe from original master; compare container chunks and full decoded RGBA without tolerances',versions:sharp.versions,platform:process.platform,architecture:process.arch,recipe:{cell:128,kernel:'lanczos3',quality:90,alphaQuality:100,effort:3},rows};
if(option('report'))await fs.writeFile(option('report'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
