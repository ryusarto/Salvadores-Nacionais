// Candidate-only export. Whole native figures are registered; good cells are
// copied unchanged. No compositing of limbs, no runtime activation or upscale.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {splitPosesGrid,extractPose} from './lib/sprite-components.mjs';
const option=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const source=option('source'),corrections=option('corrections'),out=option('out');
if(!source||!corrections||!out)throw Error('Use --source=candidate-root --corrections=approved-alternatives --out=new-candidates');
const hash=b=>createHash('sha256').update(b).digest('hex');
const clean=b=>{for(let i=0;i<b.length;i+=4)if(!b[i+3])b.fill(0,i,i+3);return b;};
sharp.concurrency(1);sharp.cache({memory:8,files:8,items:8});
const outputs=[];
for(const character of ['majis','chapuh','dney']){
 const originalManifest=JSON.parse(await fs.readFile(path.join(source,character,'manifest.json'))),inventory=[];
 for(const direction of ['right','left']){
  const prior=originalManifest.inventory.find(a=>a.action==='golpe-5L'&&a.direction===direction);
  const dir=path.join(out,character,direction);await fs.mkdir(dir,{recursive:true});
  let png=await fs.readFile(path.join(source,character,direction,'golpe-5L.png'));
  let webp=await fs.readFile(path.join(source,character,direction,'golpe-5L.webp'));
  const poster=await fs.readFile(path.join(source,character,direction,'__first-golpe-5L.webp'));
  if(hash(png)!==prior.pngSha256||hash(webp)!==prior.webpSha256||hash(poster)!==prior.firstSha256)throw Error('Changed source delivery');
  let item=structuredClone(prior),changes=[],preservedFrames=Array.from({length:12},(_,i)=>i);
  if(character==='majis'){
   const originalRaw=clean(await sharp(png).ensureAlpha().raw().toBuffer());
   const frames=[];
   for(let i=0;i<12;i++){const b=Buffer.alloc(768*768*4);for(let y=0;y<768;y++)originalRaw.copy(b,y*768*4,(y*9216+i*768)*4,(y*9216+(i+1)*768)*4);frames.push(b);}
   const specs=direction==='right'?
    [{file:'right-grupo-2-tucked-v2.png',replacements:[[1,4],[2,5]]},{file:'right-grupo-3-tucked-v1.png',replacements:[[0,6]]}]:
    [{file:'left-grupo-2-tucked-v1.png',replacements:[[1,4],[2,5]]}];
   for(const spec of specs){
    const file=path.join(corrections,spec.file),bytes=await fs.readFile(file);
    const decoded=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),{data,info}=decoded;
    if(info.width!==2172||info.height!==724)throw Error('Unexpected native correction dimensions');
    const split=splitPosesGrid(data,info.width,info.height,3,1);
    for(const [cell,index]of spec.replacements){
     const box=split.boxes[cell];if(box.clipped)throw Error('Clipped native correction');
     const full=extractPose(data,info.width,info.height,split,cell);
     let bottom=-1;
     for(let y=0;y<box.height;y++)for(let x=0;x<box.width;x++)if(full[(y*box.width+x)*4+3]>127)bottom=Math.max(bottom,y);
     let leftSole=Infinity,rightSole=-Infinity;
     for(let y=Math.max(0,bottom-12);y<=bottom;y++)for(let x=0;x<box.width;x++)if(full[(y*box.width+x)*4+3]>127){leftSole=Math.min(leftSole,x);rightSole=Math.max(rightSole,x);}
     const anchor=[box.left+(leftSole+rightSole)/2,box.top+bottom];
     const width=Math.round(box.width*.88),height=Math.round(box.height*.88);
     const left=Math.round(384+(box.left-anchor[0])*.88),top=Math.round(700+(box.top-anchor[1])*.88);
     if(left<1||top<1||left+width>=768||top+height>=768)throw Error('Whole pose does not fit fixed unit');
     const cut=await sharp(full,{raw:{width:box.width,height:box.height,channels:4}}).resize(width,height,{kernel:'lanczos3'}).png().toBuffer();
     frames[index]=clean(await sharp({create:{width:768,height:768,channels:4,background:'#00000000'}}).composite([{input:cut,left,top}]).raw().toBuffer());
     let topInk=768,bottomInk=-1;
     for(let y=0;y<768;y++)for(let x=0;x<768;x++)if(frames[index][(y*768+x)*4+3]>127){topInk=Math.min(topInk,y);bottomInk=Math.max(bottomInk,y);}
     item.frames[index]={...item.frames[index],index,sha256:hash(frames[index]),sourceFile:file,sourceIndex:cell,source:box,anchor,scale:.88,placement:[left,top,width,height],inkHeight:bottomInk-topInk+1};
     changes.push({index,sourceFile:file,sourceSha256:hash(bytes),anchor,placement:[left,top,width,height],wholeFigure:true});
    }
    item.sourceInputs.push({file,grid:[3,1],size:[info.width,info.height],sha256:hash(bytes),replacesNativeFrames:spec.replacements.map(a=>a[1])});
   }
   const replaced=new Set(changes.map(c=>c.index));preservedFrames=preservedFrames.filter(i=>!replaced.has(i));
   for(const i of preservedFrames){const before=Buffer.alloc(768*768*4);for(let y=0;y<768;y++)originalRaw.copy(before,y*768*4,(y*9216+i*768)*4,(y*9216+(i+1)*768)*4);if(!frames[i].equals(before))throw Error('Previously good drawing changed');}
   if(new Set(frames.map(hash)).size!==12)throw Error('Duplicate drawings after correction');
   const raw=Buffer.alloc(9216*768*4);for(let i=0;i<12;i++)for(let y=0;y<768;y++)frames[i].copy(raw,(y*9216+i*768)*4,y*768*4,(y+1)*768*4);
   png=await sharp(raw,{raw:{width:9216,height:768,channels:4}}).png().toBuffer();
   webp=await sharp(raw,{raw:{width:9216,height:768,channels:4}}).webp({lossless:true,effort:5}).toBuffer();
   item.pngSha256=hash(png);item.webpSha256=hash(webp);
   item.sourceSha256=hash(Buffer.from(JSON.stringify({prior:prior.sourceSha256,changes,frames:item.frames.map(f=>f.sha256),scale:.88,cell:[768,768],foot:[384,700]})));
   item.sourceReview={status:'static-review-passed; combat-review-pending',runtimeApproved:false};
   item.rootMethod='Whole-pose lowest13 opaque sole rows; fixed unit .88; world-foot verification pending';
  }
  await Promise.all([fs.writeFile(path.join(dir,'golpe-5L.png'),png),fs.writeFile(path.join(dir,'golpe-5L.webp'),webp),fs.writeFile(path.join(dir,'__first-golpe-5L.webp'),poster)]);
  inventory.push(item);outputs.push({character,direction,changes,preservedFrames,pngSha256:hash(png),webpSha256:hash(webp),firstSha256:hash(poster)});
 }
 await fs.writeFile(path.join(out,character,'manifest.json'),JSON.stringify({...originalManifest,inventory,fixedScale:.88,cell:[768,768],foot:[384,700]},null,2)+'\n');
}
await fs.writeFile(path.join(out,'export-proof.json'),JSON.stringify(outputs,null,2)+'\n');
console.log(JSON.stringify(outputs.map(({changes,preservedFrames,...o})=>({...o,replaced:changes.map(c=>c.index),preserved:preservedFrames.length})),null,2));
