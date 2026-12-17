import {chromium} from 'playwright-core';
import {writeFileSync,mkdirSync} from 'node:fs';
const root=process.env.HD_OUTPUT||'artifacts/djabo-hd';mkdirSync(root,{recursive:true});
const base=process.env.HD_BASE||'http://127.0.0.1:8000';
const variants=process.argv.slice(2).length?process.argv.slice(2):['candidate'];
const paths={baseline:'/baseline.html',candidate:process.env.HD_PATH||'/dist/salvadores-nacionais.html'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try {for(const variant of variants){
 const context=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'}),page=await context.newPage();
 if(process.env.HD_DOWNLOAD_MBIT){const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:Number(process.env.HD_DOWNLOAD_MBIT)*1000000/8,uploadThroughput:1000000,connectionType:'cellular4g'});}
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{const post=Worker.prototype.postMessage;performance.setResourceTimingBufferSize(10000);window.__hdDecodes=[];Worker.prototype.postMessage=function(m,...args){if(m?.type==='strip'){__hdDecodes.push({t:performance.now(),url:m.url,alt:!!m.alt});}return Reflect.apply(post,this,[m,...args]);};});
 await page.goto(base+paths[variant]+'?auto=1');
 await page.waitForFunction(()=>window.__app?.screen==='title'&&window.__comicUiStatus?.().loaded&&!document.getElementById('loading'),{},{timeout:60000});
 const data=await page.evaluate(async(timeout)=>{
  const a=__app;a.stop?.();cancelAnimationFrame(a.raf);a.autoplay=true;a.mode='versus';a.hero=7;a.foe=__roster.BOSSES[6];a.stageId='inferno';
  const loadStart=performance.now();a.enterVs();
  while(!(a.vsReady&&a.arenaWarm)){a.render(performance.now());if(a.vsLoad.phase==='failed'||performance.now()-loadStart>timeout)throw Error('VS failed '+JSON.stringify(a.vsLoad));await new Promise(r=>setTimeout(r,50));}
  const vs={ms:performance.now()-loadStart,readiness:a.vsLoad,worker:__spriteWorkerStatus(),transport:__assetLoadStatus()};
  const now=Date.now;Date.now=()=>12345;try{a.startFight();}finally{Date.now=now;}a.run();
  const start=performance.now(),rows=[],long=[];let last,triggered=false;
  const observer=new PerformanceObserver(l=>long.push(...l.getEntries().map(e=>({t:e.startTime,duration:e.duration}))));observer.observe({type:'longtask'});
  await new Promise(resolve=>requestAnimationFrame(function sample(t){
   const f=a.st.f[1],elapsed=performance.now()-start,p=__spritePresentationStatus(f);
   if(last!==undefined)rows.push({t,dt:t-last,valid:last>=start,phase:a.st.phase,form:f.ch.form,state:f.state,screen:a.screen,face:f.face,presentation:p,workerPending:__spriteWorkerStatus().pending});last=t;
   // A diagnostic fixture, not a campaign win: let the next real CPU hit invoke
   // the production beforeKo/transform event, rather than swapping art directly.
   if(elapsed>8000&&!triggered&&a.screen==='fight'&&a.st.phase==='fight'){f.hp=1;triggered=true;}
   if(elapsed<22000&&a.screen==='fight')requestAnimationFrame(sample);else resolve();
  }));observer.disconnect();a.stop?.();cancelAnimationFrame(a.raf);
  const resources=performance.getEntriesByType('resource').filter(r=>(r.name.includes('/djabo')||r.name.includes('.snframes')));
  return{ua:navigator.userAgent,vs,start,rows,long:long.filter(e=>e.t>=start),resources:resources.map(r=>({url:r.name,startTime:r.startTime,bytes:r.encodedBodySize,transfer:r.transferSize,duration:r.duration})),decodes:__hdDecodes.filter(r=>r.url.includes('/djabo')),diagnostics:__spriteLoadingDiagnostics(),arena:__stageArtStatus('inferno'),worker:__spriteWorkerStatus(),native:window.__nativeCellStatus?.(),gate:a.nativeFrames};
 },process.env.HD_DOWNLOAD_MBIT?190000:45000);
 const phases=[1,2].map(form=>{const r=data.rows.filter(r=>r.form===form&&r.presentation),fight=r.filter(r=>r.phase==='fight');return{form,frames:r.length,fightFrames:fight.length,nativeRatio:fight.length?fight.filter(r=>!r.presentation.preview).length/fight.length:null,coherentNativeRatio:fight.length?fight.filter(r=>!r.presentation.preview&&r.presentation.action===r.presentation.requested&&r.presentation.pack.startsWith('djabo-'+(form===1?'politico':'demonio'))).length/fight.length:null,previewFrames:fight.filter(r=>r.presentation.preview).length};});
 const intervals=data.rows.filter(r=>r.valid).map(r=>r.dt).sort((a,b)=>a-b),q=p=>intervals[Math.min(intervals.length-1,Math.floor(intervals.length*p))];
 const nativePaints=data.rows.filter((r,i,a)=>r.presentation?.nativeCell&&r.presentation?.serial!==a[i-1]?.presentation?.serial).map(r=>r.presentation.paintedAt),paintIntervals=nativePaints.slice(1).map((t,i)=>t-nativePaints[i]).sort((a,b)=>a-b);
 const summary={nativeRequestsDuringFight:data.resources.filter(r=>r.startTime>=data.start).length,native:data.native,gate:data.gate,paintP99:paintIntervals[Math.floor(paintIntervals.length*.99)],paintMax:paintIntervals.at(-1),variant,vsMs:data.vs.ms,requests:data.resources.length,bytes:data.resources.reduce((s,r)=>s+r.bytes,0),decodes:data.decodes.length,longTasks:data.long.length,p99:q(.99),max:intervals.at(-1),phases,errors};
 writeFileSync(root+'/'+variant+'-djabo-hd.json',JSON.stringify({summary,...data},null,2));
 console.log(JSON.stringify(summary));await context.close();
}}finally{await browser.close();}
