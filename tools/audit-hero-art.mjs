import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {HEROES} from '../src/data/characters/index.js';
import {STATE_ANIMS} from '../src/render/anim.js';
import {cellHashes} from './lib/asset-encoding.mjs';
const output=process.argv.find(a=>a.startsWith('--out='))?.slice(6);
if(!output)throw Error('Use --out=art-review-directory');await fs.mkdir(output,{recursive:true});
sharp.concurrency(1);sharp.cache({memory:8,items:8,files:0});
const result={characters:[]};
for(const id of ['majis','chapuh','dney']){
 const ch=HEROES.find(c=>c.id===id),dir='production/sprites/final/'+id,files=(await fs.readdir(dir)).filter(f=>f.endsWith('.webp')&&!f.startsWith('__first-')).sort();
 const expected=[...Object.keys(STATE_ANIMS),...Object.keys(ch.moves).filter(k=>!ch.moves[k].art).map(k=>'golpe-'+k)],inventory=[];
 for(const name of files){
  const {data:raw,info}=await sharp(path.join(dir,name)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const n=info.width/info.height,frames=[];
  for(let k=0;k<n;k++){
   let left=info.height,right=-1,top=info.height,bottom=-1,edgePixels=0,transparent=0;
   for(let y=0;y<info.height;y++)for(let x=0;x<info.height;x++){
    const alpha=raw[(y*info.width+k*info.height+x)*4+3];if(!alpha)transparent++;
    if(alpha>127){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);if(x===0||x===info.height-1||y===0||y===info.height-1)edgePixels++;}
   }
   frames.push({index:k,bbox:[left,top,right-left+1,bottom-top+1],nativeHeight:bottom-top+1,footY:bottom,edgePixels,transparentFraction:transparent/info.height**2});
  }
  inventory.push({action:name.slice(0,-5),cell:info.height,frames:n,distinctFrames:new Set(cellHashes(raw,info.width,info.height)).size,drawings:frames});
 }
 const effects=[];for(const pack of [id+'-fx','fx-'+id])try{for(const file of await fs.readdir('production/sprites/final/'+pack)){if(!file.endsWith('.webp'))continue;const m=await sharp('production/sprites/final/'+pack+'/'+file).metadata();effects.push({pack,name:file.slice(0,-5),cell:m.height,frames:m.width/m.height});}}catch(error){if(error.code!=='ENOENT')throw error;}
 const turbo=Object.entries(ch.moves).filter(([,m])=>m.turbo).map(([k])=>'golpe-'+k+'-turbo');
 const entry={id,bodyActions:files.length,effectActions:effects.length,bodyDrawings:inventory.reduce((s,a)=>s+a.frames,0),effectDrawings:effects.reduce((s,a)=>s+a.frames,0),missingBaseActions:expected.filter(n=>!files.includes(n+'.webp')),independentLeft:!!ch.spriteFacingPacks?.left,currentFrames:[...new Set(inventory.map(a=>a.frames))],nativeCells:[...new Set(inventory.map(a=>a.cell))],targetFrames:12,targetActionsPerDirection:expected.length+turbo.length,targetSeparateTurboActions:turbo,below500IdleFrames:inventory.find(a=>a.action==='parado').drawings.filter(f=>f.nativeHeight<500).length,inventory,effects};
 result.characters.push(entry);
 // All four authored poses remain separate in this contact review; these are previews only.
 for(let start=0,page=1;start<inventory.length;start+=6,page++){
  const actions=inventory.slice(start,start+6),T=192,rowH=216,tiles=[];
  for(let row=0;row<actions.length;row++){
   const a=actions[row],file=path.join(dir,a.action+'.webp');
   for(let k=0;k<a.frames;k++)tiles.push({input:await sharp(file).extract({left:k*a.cell,top:0,width:a.cell,height:a.cell}).resize(T,T).png().toBuffer(),left:k*T,top:row*rowH});
   const label=Buffer.from('<svg width="768" height="24"><text x="5" y="18" font-family="Arial" font-size="15">'+a.action+' — '+a.cell+'px / '+a.frames+' quadros</text></svg>');
   tiles.push({input:label,left:0,top:row*rowH+T});
  }
  await sharp({create:{width:4*T,height:actions.length*rowH,channels:4,background:'#e8e2d4'}}).composite(tiles).jpeg({quality:92}).toFile(path.join(output,id+'-pagina-'+page+'.jpg'));
 }
 console.log(JSON.stringify({id,body:entry.bodyActions,effects:entry.effectActions,frames:entry.currentFrames,cells:entry.nativeCells,missing:entry.missingBaseActions,targetPerDirection:entry.targetActionsPerDirection}));
}
await fs.writeFile(path.join(output,'audit.json'),JSON.stringify(result,null,2)+'\n');
