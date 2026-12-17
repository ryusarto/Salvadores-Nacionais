// Deterministic diagnostic fixtures; this does not certify manual campaign play.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const report={method:'Chromium, real production rendering/cache/RAF with held native decodes; injected match state, not manual gameplay',cases:[],errors:[]};
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});page.on('pageerror',e=>report.errors.push(String(e)));
 await page.addInitScript(()=>{const native=createImageBitmap;window.__heldDecodes=[];window.__holdDecode=false;window.createImageBitmap=(...args)=>window.__holdDecode?new Promise((resolve,reject)=>__heldDecodes.push(()=>native(...args).then(resolve,reject))):native(...args);});
 await page.goto(process.argv[2]||'http://127.0.0.1:8920/candidate.html?auto=1&audioLab=1');
 await page.waitForFunction(()=>__app?.screen==='title'&&__comicUiStatus().loaded&&!document.getElementById('loading'));
 await page.evaluate(async()=>{const a=__app;a.stop();a.hero=7;a.foe=__roster.BOSSES[6];a.mode='training';a.stageId='inferno';a.enterVs();a.run();});
 await page.waitForFunction(()=>__app.vsReady&&__app.arenaWarm,null,{timeout:60000});
 await page.evaluate(()=>{__app.startFight();__app.run();});await page.waitForFunction(()=>__app.st.phase==='fight');
 await page.locator('#game').click({position:{x:40,y:40}});await page.waitForFunction(()=>__fighterAudioStatus().ready);
 report.audioBefore=await page.evaluate(()=>__fighterAudioStatus());
 async function stall(){
  await page.evaluate(()=>{const a=__app;a.stop();const f=a.st.f[1];a.paused=false;a.systemPaused=false;a.fx.big=null;a.fx.banner=null;a.st.freeze=0;a.st.hitstop=0;a.st.phase='fight';
   f.state='attack';f.moveKey='SA3';f.move=f.ch.moves.SA3;f.sf=Math.max(1,f.move.hits[0]?.from||f.move.startup);f.hitDone=[];f.holdT=0;f.mashN=0;f.mashLoops=0;f.x=1400;f.y=0;f.face=-1;f.stun=0;
   window.__holdDecode=true;a.run();});
  await page.waitForFunction(()=>__app.nativeFrames.waiting&&__heldDecodes.length>0);
 }
 await stall();const before=await page.evaluate(()=>({frame:__app.st.frame,played:__fighterAudioStatus().played,hidden:document.hidden}));
 await page.evaluate(()=>__app.interrupt('blur'));await page.waitForTimeout(350);
 assert.equal(await page.evaluate(()=>__app.st.frame),before.frame,'resource time cannot advance simulation');
 await page.evaluate(()=>{__holdDecode=false;for(const release of __heldDecodes.splice(0))release();});
 await page.waitForFunction(()=>!__app.nativeFrames.waiting);assert.equal(await page.evaluate(()=>__app.paused),true);
 assert.equal(await page.evaluate(()=>__fighterAudioStatus().played),before.played,'pending cues remain silent after focus interruption');
 assert.equal(await page.evaluate(()=>document.hidden),before.hidden);report.cases.push('interruption during native wait pauses and discards pending audio');
 // A new uncached action, then leave through the actual visible resource panel.
 await page.evaluate(()=>{const a=__app;a.stop();const f=a.st.f[1];a.paused=false;a.systemPaused=false;f.state='attack';f.moveKey='5H';f.move=f.ch.moves['5H'];f.sf=f.move.total-3;f.hitDone=[];window.__holdDecode=true;a.run();});
 await page.waitForFunction(()=>__app.nativeFrames.waiting&&__heldDecodes.length>0);
 await page.getByRole('button',{name:'Voltar ao menu',exact:true}).click();
 await page.waitForFunction(()=>__app.screen==='title');
 const released=await page.evaluate(()=>__nativeCellStatus());assert.equal(released.bytes,0);assert.equal(released.compressedBytes,0);assert.equal(released.queued,0);
 await page.evaluate(()=>{__holdDecode=false;for(const release of __heldDecodes.splice(0))release();});await page.waitForTimeout(100);
 const late=await page.evaluate(()=>__nativeCellStatus());assert.equal(late.bytes,0);assert.equal(late.compressedBytes,0);assert.equal(late.frames,0);assert.equal(await page.evaluate(()=>__app.screen),'title');
 report.cases.push('visible back action releases both memory budgets; late decodes cannot revive the match');
 assert.deepEqual(report.errors,[]);report.passed=true;console.log(JSON.stringify(report));
}finally{await writeFile(process.argv[3]||'/private/tmp/sn-native-recovery.json',JSON.stringify(report,null,2));await browser.close();}
