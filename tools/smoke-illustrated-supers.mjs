import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='qa/playtest-fx-20261210';await mkdir(out,{recursive:true});
let browser,server;const errors=[],checks=[];
try {
 server=spawn(process.execPath,['tools/dev-server.mjs','--port=8820','--out=dist/fx-qa.html'],{stdio:['ignore','pipe','pipe']});let log='';server.stdout.on('data',d=>log+=d);server.stderr.on('data',d=>log+=d);
 for(let i=0;i<100&&!log.includes('Servidor de desenvolvimento');i++)await new Promise(r=>setTimeout(r,50));assert.ok(log.includes('Servidor de desenvolvimento'),log);
 browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:810}}),p=await context.newPage();p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:8820/?art=native');await p.waitForFunction(()=>window.__app?.frame>5&&!document.getElementById('loading'));
 await p.evaluate(()=>{
  const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;window.__fxDraws=[];
  proto.drawImage=function(...a){if(a.length===9&&this.canvas.id==='game')window.__fxDraws.push({source:a[0].width||a[0].naturalWidth,cell:a[3],width:a[7],height:a[8]});return draw.apply(this,a);};
 });
 for(const [hero,key]of [[0,'SA3'],[3,'SA1']]){
  await p.evaluate(({hero})=>{Object.assign(__app,{mode:'training',hero,foe:__roster.HEROES[1],stageId:'belem'});__app.enterVs();},{hero});
  await p.waitForFunction(()=>__app.vsReady&&__app.arenaWarm);
  await p.evaluate(async key=>{
   cancelAnimationFrame(__app.raf);__app.startFight();__app.st.phase='fight';
   const f=__app.st.f[0],o=__app.st.f[1];f.x=900;o.x=1110;f.face=1;o.face=-1;f.super=3000;__app.cam=300;
   const {startMove}=await import('/src/core/fighter.js');startMove(__app.st,f,key);window.__fxTrace=[];window.__fxDraws=[];
  },key);
  const snapshots=new Set();let hit=false,draws=[];
  for(let tick=0;tick<360;tick++){
   const frame=await p.evaluate(async()=>{
    const{step}=await import('/src/core/match.js');const{EMPTY_INPUT}=await import('/src/core/input.js');const{fxEvents,fxUpdate}=await import('/src/render/fx.js');
    step(__app.st,EMPTY_INPUT,EMPTY_INPUT);fxEvents(__app.fx,__app.st);fxUpdate(__app.fx);__app.render();
    const f=__app.st.f[0],e=__app.st.ents.find(e=>e.kind==='ambulance'&&!e.dead);const events=__app.st.events.map(e=>({...e}));
    if(events.some(e=>['hit','strike','splat','canvas'].includes(e.t)))__fxTrace.push({tick:__app.st.frame,sf:f.sf,events,parts:__app.fx.parts.map(p=>({kind:p.k,id:p.id,name:p.name}))});
    return{sf:f.sf,state:f.state,ambulanceDelay:e?.delay,blastAge:__app.fx.parts.find(p=>p.id==='trunks-fx'&&p.name==='fx-explosao')?.t,strike:events.some(e=>e.t==='strike'),hit:events.some(e=>e.t==='hit'),bad:__app.fx.parts.filter(p=>['paint','spark','line','column'].includes(p.k)).map(p=>p.k)};
   });
   if(frame.hit)hit=true;
   assert.deepEqual(frame.bad,[],key+' must not add legacy particles during the illustrated special');
   const scene=key==='SA3'?(frame.sf===20?'franco-suction':frame.sf===63?'franco-closure':null):frame.ambulanceDelay===5?'trunks-falling':frame.strike?'trunks-impact':frame.blastAge===12?'trunks-blast':null;
   if(scene&&!snapshots.has(scene)){
    snapshots.add(scene);await p.waitForTimeout(500);await p.evaluate(()=>{window.__fxDraws=[];__app.render();});
    const actual=await p.evaluate(()=>window.__fxDraws);draws.push(...actual);
    await p.screenshot({path:`${out}/${scene}.png`});
   }
   if(frame.state==='idle'&&tick>200)break;
   if(tick%12===0)await p.waitForTimeout(20);
  }
  const trace=await p.evaluate(()=>__fxTrace);checks.push({hero,key,hit,snapshots:[...snapshots],trace,draws});
  assert.equal(hit,true,key+' must hit through the real simulation');assert.equal(snapshots.size,key==='SA3'?2:3);
  if(key==='SA3')assert.ok(draws.some(d=>d.source===9216&&d.width===500&&d.height===680),'authored Obra-Prima reaches game canvas');
  else assert.ok(draws.some(d=>d.source===3000&&d.width>600),'authored ambulance explosion reaches game canvas');
  // The RAF was cancelled for deterministic stepping. VS requires rendering to warm the next arena.
  await p.evaluate(()=>__app.run());
 }
 assert.deepEqual(errors,[]);await writeFile(`${out}/browser.json`,JSON.stringify({passed:true,checks,errors,manualInput:false,combat:'real deterministic simulation; snapshots pause between frames'},null,2));
 console.log(JSON.stringify({passed:true,checks:checks.map(c=>({key:c.key,hit:c.hit,snapshots:c.snapshots,nativeDraws:c.draws.length})),errors}));
}finally{await browser?.close();server?.kill();}
