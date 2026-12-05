import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {assertCompleteRuntime} from './lib/runtime-inputs.mjs';
import {writeLegacyRedirect} from './lib/site-redirect.mjs';
const option=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const output=option('out');if(!output)throw Error('Use --out=/path/to/a/new/site-directory');
const out=path.resolve(output),cache=path.resolve(option('cache')||path.join(path.dirname(out),'encoding-cache'));
await assertCompleteRuntime(process.cwd());
// Never clean a directory belonging to the user. Existing delivery directories need a new name.
await fs.mkdir(out);await fs.mkdir(cache,{recursive:true});
const evidence=path.join(path.dirname(out),path.basename(out)+'-build');await fs.mkdir(evidence,{recursive:true});
function run(args){return new Promise((resolve,reject)=>{const p=spawn(process.execPath,args,{stdio:'inherit'});p.once('error',reject);p.once('exit',code=>code===0?resolve():reject(Error(args[0]+' exited '+code)));});}
const list=path.join(evidence,'required-assets.json'),manifest=path.join(evidence,'encoding.json');
await run(['tools/build.mjs','--external-assets','--min','--out='+path.join(evidence,'baseline.html'),'--asset-list='+list]);
await run(['tools/optimize-site-assets.mjs','--list='+list,'--cache='+cache,'--manifest='+manifest,'--jobs='+(option('jobs')||2)]);
await run(['tools/build.mjs','--external-assets','--min','--out='+path.join(out,'index.html'),'--site-assets='+path.join(out,'assets'),'--asset-map='+manifest]);
const encoding=JSON.parse(await fs.readFile(manifest,'utf8'));for(const record of Object.values(encoding.assets))delete record.cacheFile;
await fs.writeFile(path.join(out,'asset-manifest.json'),JSON.stringify(encoding,null,2)+'\n');
await fs.writeFile(path.join(out,'.nojekyll'),'');
const redirectBytes=await writeLegacyRedirect(out);
const names=await fs.readdir(path.join(out,'assets'));
let bytes=redirectBytes+(await fs.stat(path.join(out,'index.html'))).size+(await fs.stat(path.join(out,'asset-manifest.json'))).size;
for(const n of names)bytes+=(await fs.stat(path.join(out,'assets',n))).size;
const budget=Number(option('budget')||900000000);
if(bytes>budget)throw Error('Published site exceeds budget: '+bytes+' > '+budget);
await run(['tools/check-site.mjs','--root='+out,'--report='+path.join(evidence,'quality.json')]);
await fs.writeFile(path.join(evidence,'summary.json'),JSON.stringify({originalBytes:encoding.originalBytes,encodedBytes:encoding.bytes,publishedBytes:bytes,budget,assets:names.length},null,2)+'\n');
console.log('SITE READY: '+bytes+' bytes, budget '+budget+'; '+names.length+' unique assets.');
