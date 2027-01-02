import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatchLoading} from '../../src/ui/match-loading.js';

function clock() {
  let time = 0, id = 0; const pending = new Map();
  return {now: () => time, schedule(fn,delay) {const key=++id;pending.set(key,{fn,at:time+delay});return key;},
    unschedule(key) {pending.delete(key);}, advance(ms) {const end=time+ms;for(;;){const row=[...pending].sort((a,b)=>a[1].at-b[1].at).find(([,v])=>v.at<=end);if(!row)break;time=row[1].at;pending.delete(row[0]);row[1].fn();}time=end;},pending};
}
const flush = async () => {for(let i=0;i<8;i++)await Promise.resolve();};
test('fully decoded encounter starts after preparation without waiting for a deadline',async()=>{
 const c=clock(),states=[];const gate=createMatchLoading({...c,tasks:[()=>Promise.resolve(),()=>Promise.resolve()],canStart:()=>({ready:true}),onChange:s=>states.push(s)});
 await flush();assert.equal(gate.status.phase,'ready');assert.equal(gate.status.degraded,false);assert.equal(c.pending.size,0);assert.equal(states.length,1);
});
test('a stalled optional decode can start with valid current previews after the grace period',async()=>{
 const c=clock();let drawable=false;const gate=createMatchLoading({...c,tasks:[new Promise(()=>{})],canStart:()=>({ready:drawable,degraded:true}),graceMs:200,timeoutMs:1000,pollMs:25});
 await flush();c.advance(199);assert.equal(gate.status.phase,'loading');drawable=true;c.advance(1);assert.equal(gate.status.phase,'ready');assert.equal(gate.status.degraded,true);assert.equal(c.pending.size,0);
});
test('the deadline never admits missing bodies or unrelated placeholders and permits a fresh retry',async()=>{
 const c=clock();const gate=createMatchLoading({...c,tasks:[new Promise(()=>{})],canStart:()=>({ready:false,missing:['dney']}),graceMs:50,timeoutMs:200,pollMs:25});
 c.advance(200);assert.equal(gate.status.phase,'failed');assert.deepEqual(gate.status.readiness.missing,['dney']);assert.equal(c.pending.size,0);
 const retry=createMatchLoading({...c,tasks:[Promise.resolve()],canStart:()=>({ready:true})});await flush();assert.equal(retry.status.phase,'ready');
});
test('rejected preparation is recorded and cannot leave the versus pending forever',async()=>{
 const c=clock();const gate=createMatchLoading({...c,tasks:[()=>Promise.reject(Error('503 exhausted'))],canStart:()=>false,timeoutMs:200,pollMs:25});
 await flush();c.advance(200);assert.equal(gate.status.phase,'failed');assert.match(gate.status.errors[0].message,/503/);
});
test('cancelled selection ignores late completion and never mutates the next encounter',async()=>{
 const c=clock(),states=[];let finish;const gate=createMatchLoading({...c,tasks:[new Promise(resolve=>finish=resolve)],canStart:()=>true,onChange:s=>states.push(s)});
 gate.cancel();finish();await flush();c.advance(30000);assert.equal(states.length,0);assert.equal(c.pending.size,0);
});

test('a slow connection that keeps delivering files is never failed by the stall deadline',()=>{
 const c=clock();let files=0;const gate=createMatchLoading({...c,tasks:[new Promise(()=>{})],canStart:()=>files>=10,progress:()=>files,graceMs:50,timeoutMs:200,pollMs:25});
 for(;files<9;files++)c.advance(150);
 assert.equal(gate.status.phase,'loading');files++;c.advance(2000);assert.equal(gate.status.phase,'ready');
});
test('a connection that stops delivering fails after the stall deadline, and the total wait is bounded',()=>{
 const c=clock();let files=0;const options={...c,tasks:[new Promise(()=>{})],canStart:()=>false,progress:()=>files,timeoutMs:200,maxMs:1000,pollMs:25};
 const stalled=createMatchLoading(options);c.advance(100);files++;c.advance(200);assert.equal(stalled.status.phase,'loading');c.advance(50);assert.equal(stalled.status.phase,'failed');
 const endless=createMatchLoading(options);for(let i=0;i<11;i++){files++;c.advance(100);}assert.equal(endless.status.phase,'failed');assert.equal(c.pending.size,0);
});
