// Reproducible audit: paired seeds, both player sides, full two-round matches.
import fs from 'node:fs';
import { HEROES, BOSSES } from '../src/data/characters/index.js';
import { createMatch, step } from '../src/core/match.js';
import { createBrain, aiInput } from '../src/core/ai.js';
const args=Object.fromEntries(process.argv.slice(2).map(x=>x.replace(/^--/,'').split('=')));
const count=Number(args.seeds||4), level=Number(args.level||1), roster=args.heroes==='true'?[...HEROES]:[...HEROES,...BOSSES];
const report={ label:args.label||'audit', seeds:count, level, policy:'Equal damage multipliers; same seed and reversed sides; full best-of-three; CPU benchmark is not human balance.', characters:roster.map(ch=>({id:ch.id,boss:!!ch.boss,hpScale:ch.hpScale||1,moves:Object.entries(ch.moves).map(([key,m])=>({key,name:m.name,startup:m.startup,active:m.active,recovery:m.recovery,total:m.total,range:m.range,cost:m.cost,damage:m.hits.reduce((s,h)=>s+h.dmg,0),projectileDamage:m.spawn.reduce((s,p)=>s+(p.hit?.dmg||0)*(p.hitsLeft||1),0),hits:m.hits.map(h=>({from:h.from,to:h.to,damage:h.dmg,guard:h.guard,box:h.box,blockAdvantage:h.blockstun-(m.total-h.from),lateBlockAdvantage:h.blockstun-(m.total-h.to)})),inv:m.inv,flags:m.flags}))})),matches:[]};
for(let a=0;a<roster.length;a++)for(let b=a+1;b<roster.length;b++)for(let s=0;s<count;s++)for(const reverse of [false,true]){
 const chars=reverse?[roster[b],roster[a]]:[roster[a],roster[b]], seed=27001+s*101+a*31+b*701;
 const st=createMatch({chars,seed}),brains=[createBrain(level),createBrain(level)];
 const uses=[{},{}];let frames=0;
 while(frames<30000&&st.phase!=='over'){
  const before=st.f.map(f=>[f.moveKey,f.sf]);
  step(st,aiInput(st,0,brains[0]),aiInput(st,1,brains[1]));frames++;
  st.f.forEach((f,i)=>{if(f.state==='attack'&&f.sf===1&&(before[i][0]!==f.moveKey||before[i][1]!==1))uses[i][f.moveKey]=(uses[i][f.moveKey]||0)+1;});
 }
 report.matches.push({a:chars[0].id,b:chars[1].id,seed,winner:st.winner==null?null:chars[st.winner].id,completed:st.phase==='over',frames,rounds:st.f.map(f=>f.rounds),uses});
}
report.summary=roster.map(ch=>{const matches=report.matches.filter(m=>m.a===ch.id||m.b===ch.id),heroMatches=matches.filter(m=>HEROES.some(h=>h.id===(m.a===ch.id?m.b:m.a)));return{id:ch.id,matches:matches.length,wins:matches.filter(m=>m.winner===ch.id).length,vsHeroes:{matches:heroMatches.length,wins:heroMatches.filter(m=>m.winner===ch.id).length}};});
fs.mkdirSync('qa/balance-20261210',{recursive:true});fs.writeFileSync(`qa/balance-20261210/${report.label}.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify({label:report.label,matches:report.matches.length,incomplete:report.matches.filter(m=>!m.completed).length,summary:report.summary},null,2));
