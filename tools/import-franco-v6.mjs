// Validate the entire approved delivery before replacing any runtime images.
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import franco from '../src/data/characters/franco.js';
import {STATE_ANIMS} from '../src/render/anim.js';

sharp.cache({memory:8,items:20,files:8});sharp.concurrency(1);
const option=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const required=['source','review','effects','effects-manifest'];
if(required.some(n=>!option(n)))throw Error('Required: --source=body-folder --review=body-review.json --effects=fx-folder --effects-manifest=approved-fx.json [--portrait=folder] [--audit=file] [--apply]');
const source=path.resolve(option('source')),effectRoot=path.resolve(option('effects'));
const json=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const manifest=await json(path.join(source,'manifest.json')),reviews=await json(option('review'));
const effects=await json(option('effects-manifest'));
// Corrections remain versioned beside the original delivery; never overwrite sources.
const overlay=option('overlay')?path.resolve(option('overlay')):null,overlayIds=new Set();
if(overlay){
 if(!option('overlay-review'))throw Error('--overlay requires --overlay-review');
 const m=await json(path.join(overlay,'manifest.json')),r=await json(option('overlay-review'));
 if(m.cell?.join()!=='768,768'||m.foot?.join()!=='384,700'||m.framesPerAction!==12)throw Error('Invalid correction contract');
 for(const e of m.inventory){const id=e.direction+'/'+e.action,index=manifest.inventory.findIndex(i=>i.direction+'/'+i.action===id);if(index<0||overlayIds.has(id))throw Error('Unknown/duplicate correction: '+id);overlayIds.add(id);manifest.inventory[index]=e;reviews[id]=r[id];}
}
const previous=option('verified')?await json(option('verified')):null;
if(previous&&(previous.version!==6||previous.sequences!==106||previous.inventory?.length!==106))throw Error('Invalid complete validation cache');
const sha=b=>createHash('sha256').update(b).digest('hex');
const visible=b=>{for(let i=0;i<b.length;i+=4)if(!b[i+3])b.fill(0,i,i+3);return b;};
const cell=(raw,index)=>{const b=Buffer.alloc(768*768*4);for(let y=0;y<768;y++)raw.copy(b,y*768*4,(y*9216+index*768)*4,(y*9216+index*768+768)*4);return b;};
const actions=[...Object.keys(STATE_ANIMS),...Object.entries(franco.moves).filter(([,m])=>!m.art).flatMap(([k,m])=>['golpe-'+k,...(m.turbo?['golpe-'+k+'-turbo']:[])])];
const fxNames=['adversario-sugado','flash-aereo','flash-cima','flash-horizontal','flash-impacto','flash-obturador','quadro-abertura','quadro-fechamento','quadro-obra-prima','quadro-succao','tinta-final-turbo','tinta-giro','tinta-impacto','tinta-libera-tudo','tinta-pincelada-curta','tinta-pincelada-larga','tinta-pressao','tinta-sobe-som'];
if(manifest.cell?.join()!=='768,768'||manifest.foot?.join()!=='384,700'||manifest.framesPerAction!==12)throw Error('Invalid body cell/root contract');
const ids=new Map(manifest.inventory.map(e=>[e.direction+'/'+e.action,e]));
if(ids.size!==actions.length*2||manifest.inventory.length!==ids.size)throw Error('Incomplete or duplicated body inventory');
for(const direction of ['right','left'])for(const action of actions){
 const id=direction+'/'+action,e=ids.get(id),r=reviews[id];
 if(!e||e.status!=='candidate-needs-visual-review'||e.frames?.length!==12||r?.status!=='approved'||r.pngSha256!==e.pngSha256)throw Error('Missing/stale visual approval: '+id);
 if(e.frames.some(d=>d.scale!==.86||d.source?.clipped||!d.placement||d.placement[0]<0||d.placement[1]<0||d.placement[0]+d.placement[2]>768||d.placement[1]+d.placement[3]>768))throw Error('Invalid fixed-scale placement: '+id);
}
if(effects.cell?.join()!=='768,768'||effects.framesPerAction!==12||effects.inventory.length!==fxNames.length||new Set(effects.inventory.map(e=>e.name)).size!==fxNames.length)throw Error('Incomplete effects inventory');
for(const name of fxNames){const e=effects.inventory.find(e=>e.name===name);if(!e||e.status!=='approved'||e.drawings?.length!==12||e.nativeDrawings!==true||e.upscaled!==false||e.drawings.some(d=>d.edgePixels!==0||d.nativeCell?.some(n=>n>768)))throw Error('Unapproved/non-native effect: '+name);}

const validated=[];
async function validate(e,root,name,pack,direction){
 const png=await fs.readFile(path.join(root,name+'.png')),webp=await fs.readFile(path.join(root,name+'.webp'));
 if(sha(png)!==e.pngSha256||sha(webp)!==e.webpSha256)throw Error('Changed approved file: '+pack+'/'+name);
 const prior=previous?.inventory.find(i=>i.pack===pack&&i.action===name),proofs=e.drawings||e.frames;
 if(prior?.pngSha256===e.pngSha256&&prior.webpSha256===e.webpSha256&&prior.frameSha256?.length===12&&prior.frameSha256.every((h,i)=>h===proofs[i].sha256)){
  const first=direction?await fs.readFile(path.join(root,'__first-'+name+'.webp')):undefined;
  if(!direction||(sha(first)===e.firstSha256&&prior.firstSha256===e.firstSha256)){
   validated.push({webp,first,record:{...prior,drawings:proofs}});console.log('Revalidated hashes '+validated.length+'/106: '+(direction?direction+'/':'fx/')+name);return;
  }
 }
 for(const bytes of [png,webp]){const m=await sharp(bytes).metadata();if(m.width!==9216||m.height!==768||!m.hasAlpha)throw Error('Invalid dimensions/alpha: '+name);}
 const raw=visible(await sharp(png).ensureAlpha().raw().toBuffer());
 if(!raw.equals(visible(await sharp(webp).ensureAlpha().raw().toBuffer())))throw Error('Lossy runtime pixels: '+name);
 const hashes=[];let first;
 for(let index=0;index<12;index++){
  const pixels=cell(raw,index),hash=sha(pixels);hashes.push(hash);
  if(hash!==proofs[index].sha256)throw Error('Changed drawing: '+name+'/'+index);
  let zero=0,ink=0,top=768,bottom=-1;
  for(let y=0;y<768;y++)for(let x=0;x<768;x++){
   const alpha=pixels[(y*768+x)*4+3];if(!alpha)zero++;
   if(alpha>127){ink++;top=Math.min(top,y);bottom=Math.max(bottom,y);if(x===0||x===767||y===0||y===767)throw Error('Clipped drawing: '+name+'/'+index);}
  }
  if(zero<768*768*.05||ink<3)throw Error('Opaque/empty drawing: '+name+'/'+index);
  if(name==='parado'&&bottom-top+1<500)throw Error('Standing detail below 500 native pixels');
  if(direction&&index===0){first=await fs.readFile(path.join(root,'__first-'+name+'.webp'));const m=await sharp(first).metadata();if(m.width!==768||m.height!==768||!m.hasAlpha||sha(first)!==e.firstSha256||!visible(await sharp(first).ensureAlpha().raw().toBuffer()).equals(pixels))throw Error('Incorrect first-frame poster: '+name);}
 }
 if(new Set(hashes).size!==12)throw Error('Repeated drawings: '+name);
 const r=direction?reviews[direction+'/'+name]:null;
 validated.push({webp,first,record:{kind:direction?'body':'effect',direction:direction||null,action:name,pack,frames:12,cell:[768,768],foot:direction?[384,700]:[384,384],pngSha256:e.pngSha256,webpSha256:e.webpSha256,firstSha256:e.firstSha256||null,frameSha256:hashes,drawings:proofs,bytes:webp.length,status:'approved',visualReview:direction?{reviewer:r.reviewer,reviewedAt:r.reviewedAt,reviewType:r.reviewType}: {source:'Previously approved effects manifest; exact PNG and runtime pixels revalidated'}}});
 console.log('Validated '+validated.length+'/106: '+(direction?direction+'/':'fx/')+name);
}
for(const direction of ['right','left'])for(const action of actions)await validate(ids.get(direction+'/'+action),path.join(overlayIds.has(direction+'/'+action)?overlay:source,direction),action,direction==='right'?'franco':'franco-esquerda',direction);
for(const name of fxNames)await validate(effects.inventory.find(e=>e.name===name),effectRoot,name,'fx-franco');
const portraits=[];
if(option('portrait')){
 const root=path.resolve(option('portrait')),proof=await json(path.join(root,'manifest.json'));
 for(const name of ['portrait.webp','icon.webp']){const bytes=await fs.readFile(path.join(root,name)),e=proof.assets[name],m=await sharp(bytes).metadata();if(sha(bytes)!==e.sha256||m.width!==e.width||m.height!==e.height||!m.hasAlpha)throw Error('Changed portrait/icon: '+name);portraits.push({name,bytes});}
}
const audit={character:'franco',version:6,sequences:106,drawings:1272,bodySequences:88,effectSequences:18,cell:[768,768],foot:[384,700],fixedSourceScale:.86,runtimeScale:.768,independentBodyFacings:true,upscaled:false,compression:'lossless WebP',missingMovements:[],inventory:validated.map(v=>v.record)};
if(option('audit'))await fs.writeFile(option('audit'),JSON.stringify(audit,null,2)+'\n');
if(!process.argv.includes('--apply')){console.log('All 106 sequences validated; runtime unchanged.');process.exit(0);}
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
for(const {webp,first,record:r}of validated){const dir=path.join(repo,'production/sprites/final',r.pack);await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,r.action+'.webp'),webp);if(first)await fs.writeFile(path.join(dir,'__first-'+r.action+'.webp'),first);}
const auditDir=path.join(repo,'production/sprites/manifests');await fs.mkdir(auditDir,{recursive:true});await fs.writeFile(path.join(auditDir,'franco.json'),JSON.stringify(audit,null,2)+'\n');
if(portraits.length){
 const uiRoot=path.join(repo,'production/ui/comic-v1'),uiFile=path.join(uiRoot,'manifest.json'),ui=await json(uiFile);
 for(const {name,bytes}of portraits){const portrait=name==='portrait.webp',asset=ui.assets[portrait?'portrait-franco':'icon-franco'],m=await sharp(bytes).metadata();await fs.writeFile(path.join(uiRoot,portrait?'portraits':'icons','franco.webp'),bytes);Object.assign(asset,{width:m.width,height:m.height,alpha:true,sha256:sha(bytes),bytes:bytes.length});}
 await fs.writeFile(uiFile,JSON.stringify(ui,null,2)+'\n');
}
console.log('Integrated 88 body sequences, 18 effects and '+portraits.length+' identity images. Character activation and game verification still required.');
