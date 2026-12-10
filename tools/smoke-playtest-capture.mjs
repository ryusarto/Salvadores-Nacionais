import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const output='qa/playtest-capture-20261210';await mkdir(output,{recursive:true});let browser,server;
const errors=[];const click=(p,id)=>p.locator(`[data-action="${id}"]`).click();
try {
 server=spawn(process.execPath,['tools/dev-server.mjs','--port=8821'],{stdio:['ignore','pipe','pipe']});let logs='';server.stdout.on('data',d=>logs+=d);server.stderr.on('data',d=>logs+=d);
 for(let i=0;i<100&&!logs.includes('Servidor de desenvolvimento');i++)await new Promise(r=>setTimeout(r,50));assert.ok(logs.includes('Servidor de desenvolvimento'),logs);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});const context=await browser.newContext({viewport:{width:1440,height:810},acceptDownloads:true});const p=await context.newPage();p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.__mediaRequests=0;for(const method of ['getUserMedia','getDisplayMedia'])if(navigator.mediaDevices?.[method])navigator.mediaDevices[method]=()=>{window.__mediaRequests++;return Promise.reject(Error('Unexpected media request'));};});
 await p.goto('http://127.0.0.1:8821');await p.waitForFunction(()=>window.__app?.frame>5&&!document.getElementById('loading'));assert.equal(await p.locator('#playtest-capture').count(),0);assert.equal(await p.evaluate(()=>__app.playtest.status().active),false);
 await p.goto('http://127.0.0.1:8821/?playtest=0');await p.waitForFunction(()=>window.__app?.frame>5&&!document.getElementById('loading'));assert.equal(await p.locator('#playtest-capture').count(),0);
 await p.goto('http://127.0.0.1:8821/?playtest=1');await p.waitForFunction(()=>window.__app?.frame>5&&!document.getElementById('loading'));
 assert.equal(await p.evaluate(()=>__app.playtest.status().active),false);
 assert.equal(await p.locator('#playtest-capture').count(),0,'public entrypoint never mounts a playtest overlay, even with the old query parameter');
 await p.evaluate(async()=>{const{mountPlaytestControls}=await import('/tools/qa/playtest-controls.js');mountPlaytestControls(__app);});
 await p.locator('#playtest-capture summary').click();await p.locator('[data-playtest="start"]').click();assert.equal(await p.evaluate(()=>__app.playtest.status().active),true);
 await click(p,'training');await click(p,'confirm-selection');await click(p,'pick-1');await click(p,'confirm-selection');await click(p,'stage-belem');await click(p,'confirm-stage');await p.waitForFunction(()=>__app.screen==='fight'&&__app.st.phase==='fight');
 await p.keyboard.down('d');await p.waitForTimeout(800);await p.keyboard.up('d');await p.keyboard.down('j');await p.waitForTimeout(100);await p.keyboard.up('j');await p.waitForTimeout(400);
 await p.locator('#playtest-capture summary').click();await p.locator('[data-playtest="mark"]').click();await p.locator('[data-playtest="stop"]').click();const stopped=await p.evaluate(()=>__app.playtest.status());await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>__app.playtest.status().steps),stopped.steps);
 const downloaded=p.waitForEvent('download');await p.locator('[data-playtest="download"]').click();const file=await downloaded;await file.saveAs(`${output}/browser-capture.json`);
 const data=JSON.parse(await readFile(`${output}/browser-capture.json`,'utf8'));assert.equal(data.schema,'salvadores-playtest-v1');assert.equal(data.rules.system.FPS,60);assert.equal(data.rules.characters.find(ch=>ch.id==='belga').moves['5LLL'].hits[0].dmg,550);assert.equal(data.matches.length,1);assert.equal(data.matches[0].metadata.partial,false);assert.ok(data.matches[0].metadata.seed>0);assert.equal(data.matches[0].metadata.mode,'training');assert.ok(data.matches[0].frames.length>60);assert.ok(data.matches[0].inputs.some(x=>x.players[0][0]===1));assert.ok(data.matches[0].events.some(e=>e.t==='move'));assert.ok(data.matches[0].events.some(e=>e.t==='hit'));assert.equal(data.markers.length,1);assert.equal(await p.evaluate(()=>__mediaRequests),0);assert.deepEqual(errors,[]);
 await p.screenshot({path:`${output}/controls-stopped.png`});await writeFile(`${output}/result.json`,JSON.stringify({passed:true,frames:data.matches[0].frames.length,hits:data.matches[0].summary.hits,seed:data.matches[0].metadata.seed,markers:data.markers.length,mediaRequests:0,errors,physicalControls:false},null,2));console.log(JSON.stringify({passed:true,frames:data.matches[0].frames.length,hits:data.matches[0].summary.hits,markers:data.markers.length,errors}));
}finally{await browser?.close();server?.kill();}
