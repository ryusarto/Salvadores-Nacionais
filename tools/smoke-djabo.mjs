import {completedStoryFixture,confirmMap} from './menu-smoke-helpers.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';

const base=process.env.DJABO_BASE_URL||'http://127.0.0.1:8784';
const out=process.env.DJABO_ARTIFACT_DIR;
if(!out)throw Error('Set DJABO_ARTIFACT_DIR to the approved temporary art folder.');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
let server;const errors=[],scenes=[];
try{
 if(!process.env.DJABO_BASE_URL){
  let log='';server=spawn(process.execPath,['tools/dev-server.mjs','--port=8784'],{stdio:['ignore','pipe','pipe']});
  server.stdout.on('data',b=>log+=b);server.stderr.on('data',b=>log+=b);
  for(let n=0;n<200&&!log.includes('Servidor de desenvolvimento');n++){
   if(server.exitCode!==null)throw Error(log);await new Promise(r=>setTimeout(r,50));
  }
  assert.ok(log.includes('Servidor de desenvolvimento'),log);
 }
 const page=await browser.newPage({viewport:{width:1280,height:720}});page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
 await completedStoryFixture(page);await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__app?.frame>10&&!document.getElementById('loading'));
 const inventory=await page.evaluate(()=>Object.fromEntries(['djabo-politico','djabo-politico-esquerda','djabo-demonio','djabo-demonio-esquerda','djabo-fx'].map(id=>[id,Object.keys(window.__SPRITES[id]||{}).length])));
 assert.deepEqual(inventory,{'djabo-politico':38,'djabo-politico-esquerda':38,'djabo-demonio':40,'djabo-demonio-esquerda':40,'djabo-fx':18});
 const tap=id=>page.locator(`[data-action="${id}"]`).click();
 await tap('versus');await page.waitForFunction(()=>window.__app.screen==='select');
 await tap('pick-0');await tap('confirm-selection');await page.waitForFunction(()=>window.__app.screen==='selectFoe');
 await page.locator('[data-action^="pick-"]').filter({hasText:'DJABO'}).click();await tap('confirm-selection');
 await confirmMap(page,'inferno');await page.waitForFunction(()=>window.__app.screen==='fight'&&window.__app.st.phase==='fight');
 await page.evaluate(()=>{const a=window.__app;a.mode='training';a.dummy=0;a.st.training=true;a.stop?.();cancelAnimationFrame(a.raf);});
 for(const form of [1,2]){
  if(form===2){
   // Defeat the first form through the actual combat path and observe the event-driven art.
   await page.evaluate(async()=>{
    const a=window.__app,st=a.st,p=st.f[0],f=st.f[1],m=p.ch.moves['5L'];
    st.freeze=0;st.hitstop=0;st.ents=[];
    Object.assign(f,{hp:1,x:1100,y:0,vy:0,face:-1,state:'idle',sf:0,stun:0,move:null,moveKey:null});
    Object.assign(p,{x:1000,y:0,vy:0,face:1,state:'attack',sf:0,stun:0,move:m,moveKey:'5L',hitDone:[],connected:null});
    for(let n=0;n<120&&f.ch.form===1;n++)a.tick();
    if(f.ch.form!==2||!a.fx.parts.some(p=>p.name==='transformacao-aura'))throw Error('First-form KO did not produce transformation art.');
    await a.render();
   });
   await page.waitForFunction(()=>window.__spriteLoadStatus('djabo-demonio-esquerda').transformacao==='decoded');
   await page.screenshot({path:out+'/transformacao.png'});
  }
  const keys=await page.evaluate(()=>['idle',...Object.keys(window.__app.st.f[1].ch.moves),...(window.__app.st.f[1].ch.form===2?['5S-turbo']:[])]);
  for(const face of [1,-1])for(const key of keys){
   const pack='djabo-'+(form===1?'politico':'demonio')+(face<0?'-esquerda':''),action=key==='idle'?'parado':'golpe-'+key;
   await page.evaluate(async({face,key})=>{
    const a=window.__app,st=a.st,f=st.f[1],o=st.f[0],k=key.replace('-turbo',''),base=f.ch.moves[k];
    const m=key.endsWith('-turbo')?{...base,...base.turbo,isTurbo:true}:base;
    st.phase='fight';st.freeze=0;st.hitstop=0;st.ents=[];a.fx.parts=[];a.fx.pops=[];a.fx.shake=0;a.fx.banner=null;a.fx.dark=0;a.fx.big=null;
    Object.assign(o,{hp:10000,x:face>0?1850:550,y:0,vy:0,state:'idle',sf:0,move:null,moveKey:null,stun:0});
    Object.assign(f,{hp:10000,x:1200,y:k.startsWith('j')?260:0,vy:0,face,super:3000,ginga:10000,state:key==='idle'?'idle':'attack',sf:0,move:m||null,moveKey:key==='idle'?null:k,stun:0,hitDone:[],connected:null,armorLeft:m?.armor?.hits||0,holdT:0,mashN:0,mashLoops:0});
    if(m){const target=m.hits[0]?.from??m.spawn[0]?.at??m.startup;let n=0;while(f.state==='attack'&&f.sf<target&&n++<500)a.tick();if(n>=500)throw Error('Move did not advance: '+key);}
    await a.render();
   },{face,key});
   await page.waitForFunction(async({pack,action})=>{await window.__app.render();return window.__spriteLoadStatus(pack)[action]==='decoded';},{pack,action});
   const result=await page.evaluate(async()=>{await window.__app.render();const f=window.__app.st.f[1];return{form:f.ch.form,face:f.face,state:f.state,sf:f.sf,entities:window.__app.st.ents.map(e=>({kind:e.kind,x:e.x,w:e.w,delay:e.delay}))};});
   assert.equal(result.form,form);assert.equal(result.face,face);scenes.push({key,pack,action,...result});
   if(['idle','5H','5S','5S-turbo','6S','4S','2S','SA1','SA3'].includes(key))await page.screenshot({path:`${out}/forma${form}-${face>0?'right':'left'}-${key}.png`});
  }
  const states=[['andar','walk'],['andar-tras','walk'],['correr','run'],['agachar','crouch'],['pulo','air'],['recuo','backdash'],['escape-agarrao','tech'],['recuperacao-rolamento','techroll'],['defesa-em-pe','guard'],['defesa-agachado','guard'],['defesa-no-ar','blockstun'],['dano-alto','hitstun'],['dano-baixo','hitstun'],['dano-no-ar','air_hit'],['caido','knockdown'],['levantar','wakeup'],['tonto','crumple'],['vitoria','win']];
  for(const face of [1,-1])for(const [action,state]of states){
   const pack='djabo-'+(form===1?'politico':'demonio')+(face<0?'-esquerda':'');
   await page.evaluate(async({face,action,state})=>{
    const a=window.__app,st=a.st,f=st.f[1];st.phase='fight';st.freeze=0;st.hitstop=0;st.ents=[];a.fx.parts=[];a.fx.pops=[];
    Object.assign(f,{x:1200,y:['pulo','defesa-no-ar','dano-no-ar'].includes(action)?260:0,vy:0,vx:action==='andar-tras'?-face*4:face*4,face,state,sf:8,stun:20,move:null,moveKey:null,crouchBlock:['dano-baixo','defesa-agachado'].includes(action),airGuard:false,comboHits:1});await a.render();
   },{face,action,state});
   await page.waitForFunction(async({pack,action})=>{await window.__app.render();return window.__spriteLoadStatus(pack)[action]==='decoded';},{pack,action});
   await page.evaluate(()=>window.__app.render());scenes.push({form,face,state,pack,action});
   if(['defesa-agachado','pulo','vitoria'].includes(action))await page.screenshot({path:`${out}/forma${form}-${face>0?'right':'left'}-${action}.png`});
  }
 }
 await page.setViewportSize({width:844,height:390});await page.evaluate(async()=>{window.dispatchEvent(new Event('resize'));await window.__app.render();});
 await page.screenshot({path:out+'/mobile.png'});assert.deepEqual(errors,[]);
 await writeFile(out+'/result.json',JSON.stringify({inventory,scenes,errors},null,2));
 console.log(JSON.stringify({passed:true,scenes:scenes.length,inventory,errors}));
}finally{await browser.close();server?.kill('SIGTERM');}
