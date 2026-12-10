// Native effect candidates only: preserves fixed units and authored optical pivots.
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, statfsSync, existsSync, renameSync, rmSync } from 'node:fs';
import { resolve, relative, isAbsolute, join } from 'node:path';
import { createHash } from 'node:crypto';
import { splitPosesGrid, extractPose } from './lib/sprite-components.mjs';
import { validateSourceEdges } from './lib/source-edge-review.mjs';
sharp.cache({ memory: 8, items: 12, files: 4 }); sharp.concurrency(1);
const arg = key => process.argv.find(value => value.startsWith('--' + key + '='))?.slice(key.length + 3);
if (!arg('source') || !arg('out')) throw Error('Required: --source=hero-folder --out=fx-candidates [--effect=name]');
const source = resolve(arg('source')), out = resolve(arg('out'));
if (source === out || (!relative(source,out).startsWith('..') && !isAbsolute(relative(source,out)))) throw Error('Candidate output must not overwrite sources.');
const registration = JSON.parse(readFileSync(join(source, 'registration-fx.json')));
if (!['majis','chapuh','dney'].includes(registration.character)) throw Error('Unknown character.');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const clean = bytes => { for (let i = 0; i < bytes.length; i += 4) if (!bytes[i + 3]) bytes.fill(0, i, i + 3); return bytes; };
const manifestFile=join(out,'manifest-fx.json');
const previous=existsSync(manifestFile)?JSON.parse(readFileSync(manifestFile)):null;
if(previous&&previous.character!==registration.character)throw Error('Output belongs to another hero.');
if(arg('effect')&&!registration.effects?.[arg('effect')])throw Error('Unknown requested effect.');
const results = [];
const atomic=(file,bytes)=>{const temp=file+'.incoming-'+process.pid;try{writeFileSync(temp,bytes);renameSync(temp,file)}finally{rmSync(temp,{force:true})}};
const checkpoint=()=>{const merged=(previous?.effects||[]).filter(old=>!results.some(row=>row.name===old.name)).concat(results);mkdirSync(out,{recursive:true});atomic(manifestFile,JSON.stringify({character:registration.character,kind:'native-effect-candidates',runtimeApproved:false,effects:merged},null,2)+'\n')};
for (const [name, record] of Object.entries(registration.effects || {})) {
  if (arg('effect') && arg('effect') !== name) continue;
  if (!/^[a-zA-Z0-9-]+$/.test(name)) throw Error('Unsafe effect name.');
  const scale = record.fixedScale, pivot = record.pivot;
  if (!(scale > 0 && scale <= 1) || !Array.isArray(pivot) || pivot.length !== 2 || !pivot.every(n => Number.isFinite(n) && n >= 0 && n < 768)) throw Error('Invalid fixed scale/pivot.');
  if (name.startsWith('pinscher-') && scale !== registration.pinscherFixedScale) throw Error('All Antonio actions must preserve the same physical unit scale.');
  if (record.groups?.reduce((n,g) => n + g.grid[0]*g.grid[1],0) !== 12) throw Error('Exactly twelve native effect drawings required.');
  const frames = [], inputs = [], drawings = [];
  for (const group of record.groups) {
    const file = resolve(source, group.file), rel = relative(source, file);
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw Error('Source escapes hero folder.');
    const bytes = readFileSync(file), sourceSha256 = sha(bytes);
    if (group.sha256 !== sourceSha256) throw Error('Changed selected source: ' + group.file);
    const {data,info} = await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    if (group.size?.join() !== [info.width,info.height].join()) throw Error('Changed source dimensions.');
    if(data.filter((value,i)=>i%4===3&&value===0).length<info.width*info.height*.05)throw Error('Opaque effect board.');
    validateSourceEdges(data,info.width,info.height,group.edgeReview,sourceSha256);
    const covered=new Uint8Array(info.width*info.height);
    const [columns,rows] = group.grid, count = columns*rows;
    if (![columns,rows].every(n=>Number.isInteger(n)&&n>0) || group.anchors?.length !== count) throw Error('Each native effect needs its observed optical/ground pivot.');
    const split = group.rects ? null : splitPosesGrid(data,info.width,info.height,columns,rows);
    if (group.rects && (group.rects.length !== count || group.rects.some((a,i)=>group.rects.some((b,j)=>i<j&&a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1])))) throw Error('Explicit effect cells must be disjoint.');
    inputs.push({file:group.file,sha256:sourceSha256,grid:group.grid,...(group.edgeReview?{edgeReview:group.edgeReview}:{})});
    for(let k=0;k<count;k++){
      const index=frames.length,anchor=group.anchors[k];
      if(!Array.isArray(anchor)||anchor.length!==2||!anchor.every(Number.isFinite))throw Error('Invalid effect anchor.');
      let box,raw;
      if(group.rects){
        const [left,top,width,height]=group.rects[k];
        if(![left,top,width,height].every(Number.isInteger)||left<0||top<0||width<1||height<1||left+width>info.width||top+height>info.height)throw Error('Invalid complete effect rectangle.');
        box={left,top,width,height};raw=await sharp(bytes).extract(box).ensureAlpha().raw().toBuffer();
        for(let y=0;y<height;y++)for(let x=0;x<width;x++)if((!x||!y||x===width-1||y===height-1)&&raw[(y*width+x)*4+3]>8)throw Error('Explicit rectangle cuts effect ink.');
      }else{
        box=split.boxes[k];if(box.clipped)throw Error('Clipped whole effect.');raw=extractPose(data,info.width,info.height,split,k);
      }
      for(let y=0;y<box.height;y++)for(let x=0;x<box.width;x++)if(raw[(y*box.width+x)*4+3])covered[(box.top+y)*info.width+box.left+x]++;
      const width=Math.round(box.width*scale),height=Math.round(box.height*scale),left=Math.round(pivot[0]+(box.left-anchor[0])*scale),top=Math.round(pivot[1]+(box.top-anchor[1])*scale);
      if(width<1||height<1||left<1||top<1||left+width>=768||top+height>=768)throw Error('Effect does not fit its fixed-scale cell: '+index);
      const cut=await sharp(raw,{raw:{width:box.width,height:box.height,channels:4}}).resize(width,height,{kernel:'lanczos3'}).png().toBuffer();
      const frame=clean(await sharp({create:{width:768,height:768,channels:4,background:'#00000000'}}).composite([{input:cut,left,top}]).raw().toBuffer());
      if(!frame.some((value,i)=>i%4===3&&value>8))throw Error('Empty effect drawing.');
      frames.push(frame);drawings.push({index,sha256:sha(frame),sourceFile:group.file,sourceIndex:k,source:box,anchor,placement:[left,top,width,height],fixedScale:scale});
    }
    let unassignedInk=0,sharedInk=0,unassignedFaintPixels=0;
    for(let p=0;p<covered.length;p++){const alpha=data[p*4+3];if(alpha>8){if(!covered[p])unassignedInk++;if(covered[p]>1)sharedInk++;}else if(alpha&&!covered[p])unassignedFaintPixels++;}
    if(unassignedInk||sharedInk)throw Error('Incomplete or shared effect ownership: '+JSON.stringify({unassignedInk,sharedInk})+'. Review complete glow and particle rectangles.');
    inputs.at(-1).coverage={allInkAbove8AssignedExactlyOnce:true,unassignedFaintPixels,scope:'Unassigned alpha1–8 remains a review note, not anatomical or runtime approval.'};
  }
  if(new Set(drawings.map(d=>d.sha256)).size!==12)throw Error('Repeated visible effect drawing.');
  const strip=Buffer.alloc(9216*768*4);
  for(let i=0;i<12;i++)for(let y=0;y<768;y++)frames[i].copy(strip,(y*9216+i*768)*4,y*768*4,(y+1)*768*4);
  const png=await sharp(strip,{raw:{width:9216,height:768,channels:4}}).png().toBuffer(),webp=await sharp(strip,{raw:{width:9216,height:768,channels:4}}).webp({lossless:true,effort:5}).toBuffer(),poster=await sharp(frames[0],{raw:{width:768,height:768,channels:4}}).webp({lossless:true,effort:5}).toBuffer();
  const disk=statfsSync(source);if(disk.bavail*disk.bsize<1024**3)throw Error('Keep at least1GiB free.');
  mkdirSync(out,{recursive:true});
  for(const[file,bytes]of[[name+'.png',png],[name+'.webp',webp],['__first-'+name+'.webp',poster]])atomic(join(out,file),bytes);
  results.push({name,status:'candidate-needs-visual-review',runtimeApproved:false,cell:[768,768],pivot,fixedScale:scale,sourceInputs:inputs,frames:drawings,pngSha256:sha(png),webpSha256:sha(webp),firstSha256:sha(poster)});
  checkpoint();
}
checkpoint();
console.log(JSON.stringify({effects:results.length,nativeDrawings:results.length*12,runtimeApproved:false}));
