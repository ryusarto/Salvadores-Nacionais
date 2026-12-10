import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaytestRecorder, PLAYTEST_INPUT_COLUMNS } from '../../src/ui/playtest-recorder.js';
import { step } from '../../src/core/match.js';
import { fight, I } from './helpers.js';
import { setup } from '../helpers/inert-app.js';

test('inactive recorder is inert; capture preserves combat and RNG with exact input changes', () => {
  let hashes = 0;
  const recorder = createPlaytestRecorder({ getRules: () => { hashes++; return { revision: 1 }; } });
  const a = fight('ryuchi','franco'), b = fight('ryuchi','franco');
  recorder.recordStep(a,I(),I()); assert.equal(recorder.export(),null); assert.equal(hashes,0);
  recorder.begin(); recorder.startMatch(a,{seed:1,partial:false});
  for(let i=0;i<300;i++) {
    const in0=I(i%50===0?{L:1}:i%50<4?{x:1}:{}), in1=I();
    step(a,in0,in1);step(b,in0,in1);recorder.recordStep(a,in0,in1);
    assert.deepEqual(a.f.map(f=>[f.x,f.y,f.hp,f.state,f.sf,f.super,f.ginga]),b.f.map(f=>[f.x,f.y,f.hp,f.state,f.sf,f.super,f.ginga]));
  }
  assert.equal(a.rng(),b.rng());
  const result=recorder.stop(), match=result.matches[0];
  assert.equal(match.frames.length,300); assert.equal(match.metadata.seed,1);
  assert.ok(match.summary.hits[0]>0); assert.ok(match.summary.damage[0]>0);
  assert.equal(match.inputs[0].players[0][PLAYTEST_INPUT_COLUMNS.indexOf('L')],1);
  assert.equal(match.inputs[1].players[0][PLAYTEST_INPUT_COLUMNS.indexOf('L')],0);
  assert.equal(match.events.filter(e=>e.t==='hit'&&e.side===0).reduce((sum,e)=>sum+e.dmg,0),match.summary.damage[0]);
  assert.equal(hashes,1);
});

test('exports are detached; markers, interrupted matches and new sessions have explicit boundaries', () => {
  let time=100; const recorder=createPlaytestRecorder({now:()=>time++});const st=fight();
  recorder.begin({source:'test'});recorder.transition('fight');recorder.startMatch(st,{partial:false,seed:1});
  step(st,I(),I());recorder.recordStep(st,I(),I());recorder.mark('Alcance');
  recorder.transition('title');const snapshot=recorder.export();
  assert.equal(snapshot.matches[0].endReason,'title');assert.equal(snapshot.markers[0].step,1);
  snapshot.matches[0].frames[0].fighters[0][0]=-999;assert.notEqual(recorder.export().matches[0].frames[0].fighters[0][0],-999);
  recorder.stop();recorder.begin();assert.equal(recorder.export().matches.length,0);
});

test('bounded recording stops without freezing or modifying the fight', () => {
  const recorder=createPlaytestRecorder({maxSteps:3}),st=fight();recorder.begin();
  for(let i=0;i<10;i++){step(st,I(),I());recorder.recordStep(st,I(),I());}
  const data=recorder.export();assert.equal(data.matches[0].frames.length,3);
  assert.equal(data.endReason,'step-limit');assert.equal(data.matches[0].metadata.partial,true);
  assert.equal(recorder.status().active,false);assert.equal(recorder.status().limited,true);assert.equal(st.frame,10);
});

test('app capture stores actual seed, mode, inputs and post-step state without recording by default', t => {
  const {app}=setup(t);app.mode='training';app.pickFoe();app.startFight();
  app.st.phase='fight';app.tick();assert.equal(app.playtest.export(),null);
  app.playtest.begin();app.startFight();app.st.phase='fight';for(let i=0;i<5;i++)app.tick();
  const m=app.playtest.stop().matches[0];
  assert.equal(m.frames.length,5);assert.ok(m.metadata.seed>=1);assert.equal(m.metadata.mode,'training');assert.equal(m.metadata.partial,false);
  assert.equal(m.characters[0].id,'franco');assert.equal(m.frames.at(-1).frame,app.st.frame);
});


test('manual training resets and dummy changes retain explicit causes before step clears events', t => {
  const {app,devices}=setup(t);app.mode='training';app.pickFoe();app.playtest.begin();app.startFight();app.st.phase='fight';
  app.st.f[0].hp=10;devices.pressed.reset=true;app.tick();
  devices.pressed.dummy=true;app.tick();devices.pressed.level=true;app.tick();
  const m=app.playtest.stop().matches[0];
  assert.ok(m.events.some(e=>e.t==='trainingReset'&&e.source==='manual'));
  assert.ok(m.events.some(e=>e.t==='dummyChanged'));assert.ok(m.events.some(e=>e.t==='cpuLevelChanged'));
  assert.equal(m.frames[0].fighters[0][2],app.st.f[0].maxHp);
});
