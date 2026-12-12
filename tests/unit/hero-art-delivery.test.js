import test from 'node:test';
import assert from 'node:assert/strict';
import { SYS } from '../../src/data/system.js';
import { validateHeroActionTiming } from '../../tools/lib/hero-art-delivery.mjs';
const timeline = n => ({ sfToDrawing: Array.from({ length: n }, (_, i) => Math.floor(i * 12 / n)) });

test('a delivery cannot shorten a real collapse or roll clock just to claim twelve drawings', () => {
  for (const [action, duration] of [['tonto-colapso',SYS.CRUMPLE],['recuperacao-rolamento-tras',SYS.TECH_ROLL.frames]]) {
    assert.notEqual(validateHeroActionTiming({action,duration:12,timeline:timeline(12)}).length,0);
    assert.deepEqual(validateHeroActionTiming({action,duration,timeline:timeline(duration)}),[]);
  }
  assert.deepEqual(validateHeroActionTiming({action:'parado',cycleFrames:80,timeline:timeline(80)}),[]);
  assert.notEqual(validateHeroActionTiming({action:'parado',cycleFrames:12,timeline:timeline(12)}).length,0);
});

test('jumps and variable stun reactions require the existing physics phase policy', () => {
  for (const action of ['pulo','dano-alto','dano-baixo','dano-no-ar']) {
    assert.deepEqual(validateHeroActionTiming({action,timingMode:'physics'}),[]);
    assert.notEqual(validateHeroActionTiming({action,duration:12,timeline:timeline(12)}).length,0);
  }
});
