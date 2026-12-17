import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

export async function assertCompleteRuntime(root,trackedPaths){
 const files=trackedPaths||execFileSync('git',['ls-tree','-r','--name-only','HEAD','--','production/sprites/final','production/sprites/native-cells-v1','production/stages','production/ui/comic-v1'],{cwd:root,encoding:'utf8'}).trim().split('\n');
 const required=files.filter(f=>/^production\/sprites\/final\/.+\.(webp|png)$/.test(f)||/^production\/sprites\/native-cells-v1\/.+\.(json|snframes)$/.test(f)||/^production\/stages\/[^/]+\/manifest\.json$/.test(f)||f==='production/ui/comic-v1/manifest.json');
 if(!required.some(f=>f.startsWith('production/sprites/final/')))throw Error('No tracked runtime sprites');
 for(const file of required)try{await fs.access(path.join(root,file));}catch{throw Error('Incomplete checkout: '+file);}
 return required.length;
}
