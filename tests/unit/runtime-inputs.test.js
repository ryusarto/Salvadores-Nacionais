import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {assertCompleteRuntime} from '../../tools/lib/runtime-inputs.mjs';

test('publication rejects an entire missing sprite pack instead of silently omitting a fighter',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'runtime-check-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const names=['production/sprites/final/a/idle.webp','production/sprites/final/b/idle.webp','production/stages/arena/manifest.json','production/ui/comic-v1/manifest.json'];
 for(const name of names.filter(n=>!n.includes('/b/'))){await fs.mkdir(path.dirname(path.join(root,name)),{recursive:true});await fs.writeFile(path.join(root,name),'fixture');}
 await assert.rejects(assertCompleteRuntime(root,names),/Incomplete checkout: production\/sprites\/final\/b/);
 await fs.mkdir(path.join(root,'production/sprites/final/b'));await fs.writeFile(path.join(root,names[1]),'fixture');
 assert.equal(await assertCompleteRuntime(root,names),4);
 await fs.unlink(path.join(root,names[3]));await assert.rejects(assertCompleteRuntime(root,names),/comic-v1\/manifest/);
});
