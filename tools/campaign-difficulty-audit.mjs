import fs from 'node:fs';
import {HEROES,BOSSES} from '../src/data/characters/index.js';
import {SYS} from '../src/data/system.js';
import {createMatch,step} from '../src/core/match.js';
import {createBrain,aiInput} from '../src/core/ai.js';
import {createRunAt,currentFight} from '../src/ui/story.js';
const results=[];
for(const hero of HEROES)for(let chapter=0;chapter<BOSSES.length;chapter++)for(const [index,diff] of SYS.DIFFICULTY.entries()){
 const boss=BOSSES[chapter],run=createRunAt(hero.id,chapter,chapter);
 if(run.fights.length!==1||currentFight(run).foe!==boss.id)throw Error(`Invalid boss route ${hero.id}/${chapter}`);
 const st=createMatch({chars:[hero,boss],seed:7919+chapter,dmgMul:diff.bossDmg}),brains=[createBrain(1),createBrain(diff.level)];
 for(let i=0;i<30000&&st.phase!=='over';i++){
  step(st,aiInput(st,0,brains[0]),aiInput(st,1,brains[1]));
  if(st.f.some(f=>![f.hp,f.x,f.y].every(Number.isFinite)))throw Error(`Invalid state ${hero.id}/${boss.id}`);
 }
 if(st.phase!=='over')throw Error(`Match did not end ${hero.id}/${boss.id}/${index}`);
 results.push({hero:hero.id,boss:boss.id,difficulty:diff.name,winner:st.winner,frames:st.frame,rounds:st.f.map(f=>f.rounds)});
}
const summary=SYS.DIFFICULTY.map(diff=>({difficulty:diff.name,matches:results.filter(r=>r.difficulty===diff.name).length,heroWins:results.filter(r=>r.difficulty===diff.name&&r.winner===0).length,aiLevel:diff.level,damage:diff.bossDmg}));
fs.writeFileSync('qa/balance-20261210/campaign-difficulties.json',JSON.stringify({method:'One fixed seed per encounter; player-side CPU level1, opponent uses actual difficulty level and campaign damage. Measures regressions, not human difficulty.',matches:results.length,incomplete:0,summary,results},null,2));console.log(JSON.stringify(summary,null,2));
