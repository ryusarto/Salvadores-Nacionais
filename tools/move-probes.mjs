// Synthetic move laboratory: direct move start isolates rules from AI/input skill.
import fs from 'node:fs';
import { HEROES, BOSSES, ALL } from '../src/data/characters/index.js';
import { demon } from '../src/data/characters/djabo.js';
import { createMatch, step } from '../src/core/match.js';
import { startMove } from '../src/core/fighter.js';
import { EMPTY_INPUT } from '../src/core/input.js';
const label=process.argv[2]||'move-probes';
export function probeMove(ch,key,{gap=180,guard=null,escape=false,turbo=false}={}){
 const st=createMatch({chars:[ch,ALL.franco],seed:1});st.phase='fight';
 const f=st.f[0],o=st.f[1]; f.x=400;o.x=f.x+gap;f.super=3000;f.ginga=6000;
 if(ch.moves[key].air){f.y=120;f.vy=0;f.state='air';}
 if(escape)o.status.invuln=1200;
 const started=startMove(st,f,key,{turbo}),initialCost={super:3000-f.super,ginga:6000-f.ginga};
 const m=f.move,events=[];let peakHpLost=0;
 const duration=Math.min(1000,m.total+st.freeze+Math.max(0,...m.spawn.map(p=>(p.life||0)+(p.delay||0)))+220);
 for(let t=0;t<duration&&st.phase==='fight';t++){
  step(st,EMPTY_INPUT,{...EMPTY_INPUT,x:guard?1:0,y:guard==='low'?-1:0});
  peakHpLost=Math.max(peakHpLost,o.maxHp-o.hp);
  for(const e of st.events)if(['hit','block','perfect','grab','spawn','move'].includes(e.t))events.push({t:e.t,frame:st.frame,key:e.key,side:e.side});
  if(![f.hp,f.x,f.y,o.hp,o.x,o.y,f.super,f.ginga].every(Number.isFinite))throw Error(`Invalid state ${ch.id}/${key}`);
 }
 return{started,initialCost,damage:peakHpLost,hits:events.filter(e=>e.t==='hit').length,blocks:events.filter(e=>e.t==='block').length,firstHit:events.find(e=>e.t==='hit')?.frame??null,ended:f.state!=='attack',state:f.state,events};
}
if(process.argv[1]?.endsWith('move-probes.mjs')){
 const report={label,method:'Direct start with full meters; stationary neutral / standing back / crouching back / invulnerable escape; physical distance includes defender hurtbox. Damage uses actual scaling, push, guts and juggle. Setups/counters need followup and need not hit directly.',characters:[]};
 for(const ch of [...HEROES,...BOSSES,demon]){
  const moves=[];
  for(const[key,m]of Object.entries(ch.moves))for(const turbo of [false,...(m.turbo?[true]:[])]){
   const results={};
   for(const gap of [180,450,900,1400])results['neutral'+gap]=probeMove(ch,key,{gap,turbo});
   results.standGuard=probeMove(ch,key,{guard:'stand',turbo});
   results.crouchGuard=probeMove(ch,key,{guard:'low',turbo});
   results.escape=probeMove(ch,key,{escape:true,turbo});
   moves.push({key,turbo,results});
  }
  report.characters.push({id:ch.id,form:ch.form||null,moves});
 }
 fs.mkdirSync('qa/balance-20261210',{recursive:true});fs.writeFileSync(`qa/balance-20261210/${label}.json`,JSON.stringify(report,null,2));
 console.log(JSON.stringify({characters:report.characters.length,variants:report.characters.reduce((s,c)=>s+c.moves.length,0),probes:report.characters.reduce((s,c)=>s+c.moves.length*7,0)}));
}
