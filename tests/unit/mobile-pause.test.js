import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES } from '../../src/data/characters/index.js';
import { setup } from '../helpers/inert-app.js';

test('portrait starts combat and rotation preserves the match without forcing pause', t => {
  const { app, touch, emit } = setup(t);
  app.mode = 'training'; app.foe = HEROES[1]; app.startFight(); touch.sync();
  assert.equal(app.systemPaused, false); assert.equal(app.paused, false);
  const match = app.st;
  app.tick(); assert.ok(match.frame > 0);
  innerWidth = 667; innerHeight = 375; emit('resize'); touch.sync();
  assert.equal(app.st, match); assert.equal(app.paused, false);
  innerWidth = 375; innerHeight = 667; emit('resize'); touch.sync();
  assert.equal(app.st, match); assert.equal(app.paused, false);
});

test('focus loss and hidden tabs pause combat; returning requires explicit resume in either orientation', t => {
  const { app, devices, touch, emit } = setup(t);
  app.mode = 'training'; app.foe = HEROES[1]; app.startFight(); touch.sync();
  emit('blur'); touch.sync(); assert.equal(app.paused, true);
  const frame = app.st.frame; app.tick(); assert.equal(app.st.frame, frame);
  document.hidden = true; emit('visibilitychange'); assert.equal(app.systemPaused, true);
  devices.pressed.ok = true; app.tick(); assert.equal(app.paused, true);
  document.hidden = false; emit('visibilitychange'); touch.sync();
  assert.equal(app.systemPaused, false); assert.equal(app.paused, true);
  app.pcur = 0; devices.pressed.ok = true; app.tick(); assert.equal(app.paused, false);
});
