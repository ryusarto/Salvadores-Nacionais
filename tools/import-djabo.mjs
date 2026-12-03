// Import a complete, reviewed Djabo delivery; never publish a partial body pack.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {DJABO_FACING_PACKS} from '../src/data/djabo-art.js';
import politician, {demon} from '../src/data/characters/djabo.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2];
if (!source) throw Error('Usage: node tools/import-djabo.mjs /absolute/path/to/candidatos');
const root = path.resolve(source);
const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest-v2.json')));
const reviews = JSON.parse(await fs.readFile(path.join(root, 'visual-review.json')));
const sha = b => createHash('sha256').update(b).digest('hex');
const key = e => [e.kind,e.form,e.direction,e.action].join('/');
const entries = manifest.inventory;
if (entries.length !== 174 || new Set(entries.map(key)).size !== 174 ||
    entries.filter(e=>e.kind==='body').length !== 154 ||
    entries.filter(e=>e.kind==='effect').length !== 18 ||
    entries.filter(e=>e.kind==='transform').length !== 2) throw Error('Incomplete Djabo inventory');
if (manifest.cell?.join() !== '768,768' || manifest.foot?.join() !== '384,700') throw Error('Wrong cell/root contract');
const states=['parado','andar','andar-tras','correr','agachar','pulo','recuo','escape-agarrao','recuperacao-rolamento','defesa-em-pe','defesa-agachado','defesa-no-ar','dano-alto','dano-baixo','dano-no-ar','caido','levantar','tonto','vitoria'];
const ids=new Set(entries.map(key));
for(const [form,ch]of [['politico',politician],['demonio',demon]])for(const direction of ['right','left']){
  const actions=[...states,...Object.keys(ch.moves).map(k=>'golpe-'+k),...Object.entries(ch.moves).filter(([,m])=>m.turbo).map(([k])=>'golpe-'+k+'-turbo')];
  for(const action of actions)if(!ids.has(['body',form,direction,action].join('/')))throw Error('Missing actual game action: '+form+'/'+direction+'/'+action);
}
const pending = entries.filter(e => !['approved-by-user','candidate-needs-visual-review'].includes(e.status));
if (pending.length) throw Error('Pending/rejected sequences: '+pending.map(key).join(', '));
// Validate every file before touching runtime assets. Visual review is separately hash-bound.
const validated = [];
for (const e of entries) {
  const id=key(e), review=reviews[id];
  if (!review || review.pngSha256!==e.pngSha256 || review.result!=='pass' ||
      !review.anatomy || !review.proportions || !review.motion) throw Error('Missing/stale visual review: '+id);
  if (e.frames!==12 || e.nativeDrawings!==true || e.upscaled!==false ||
      e.drawings?.length!==12 || new Set(e.drawings.map(d=>d.sha256)).size!==12 ||
      e.drawings.some(d=>d.scale!==manifest.fixedScale || d.sourceBox?.clipped)) throw Error('Invalid drawings: '+id);
  const relative = e.kind==='effect' ? path.join('efeitos',e.action) : path.join(e.form,e.direction,e.action);
  const png=await fs.readFile(path.join(root,relative+'.png'));
  const webp=await fs.readFile(path.join(root,relative+'.webp'));
  if (sha(png)!==e.pngSha256 || sha(webp)!==e.webpSha256) throw Error('Changed strip: '+id);
  const meta=await sharp(webp).metadata();
  if(meta.width!==9216 || meta.height!==768 || !meta.hasAlpha) throw Error('Invalid runtime dimensions/alpha: '+id);
  const pack=e.kind==='effect'?'djabo-fx':e.kind==='transform'?DJABO_FACING_PACKS.demonio[e.direction]:DJABO_FACING_PACKS[e.form]?.[e.direction];
  if(!pack) throw Error('Unknown facing/form: '+id);
  let poster;
  if(e.kind!=='effect') {
    poster=await fs.readFile(path.join(root,e.form,e.direction,'__first-'+e.action+'.webp'));
    if(sha(poster)!==e.firstSha256) throw Error('Changed first frame: '+id);
  }
  validated.push({e,id,pack,webp,poster,review});
}
const records=[];
for(const {e,id,pack,webp,poster,review} of validated) {
  const folder=path.join(repo,'production/sprites/final',pack);
  await fs.mkdir(folder,{recursive:true});
  await fs.writeFile(path.join(folder,e.action+'.webp'),webp);
  if(poster) await fs.writeFile(path.join(folder,'__first-'+e.action+'.webp'),poster);
  records.push({id,kind:e.kind,form:e.form,direction:e.direction,action:e.action,
    file:'production/sprites/final/'+pack+'/'+e.action+'.webp',cell:[768,768],frames:12,
    foot:e.foot||[384,700],sha256:e.webpSha256,pngSha256:e.pngSha256,
    bytes:webp.length,visualReview:review.reviewer,drawings:e.drawings});
}
const audit=path.join(repo,'production/sprites/manifests');
await fs.mkdir(audit,{recursive:true});
await fs.writeFile(path.join(audit,'djabo.json'),JSON.stringify({character:'djabo',version:2,
  cell:[768,768],foot:[384,700],sequences:174,drawings:2088,compression:'lossless WebP',
  independentBodyFacings:true,upscaled:false,fixedScale:manifest.fixedScale,inventory:records},null,2)+'\n');
console.log('Imported 174 reviewed sequences / 2088 unique drawings.');
