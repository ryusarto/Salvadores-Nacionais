import test from 'node:test';
import assert from 'node:assert/strict';
import { portraitGeometry, coverGeometry, portraitId, drawCoverImage } from '../../src/render/portrait-framing.js';

test('full-body boss portraits align facial landmarks using one uniform scale', () => {
  const landmarks = { faceX: .6, eye: .10, chin: .18 };
  const box = portraitGeometry(768, 1024, 768, 1024, landmarks);
  assert.ok(Math.abs(box.scale - 2.75) < 1e-10);
  assert.ok(Math.abs((box.y + landmarks.eye * 1024 * box.scale) / 1024 - .28) < 1e-10);
  assert.ok(Math.abs((box.y + landmarks.chin * 1024 * box.scale) / 1024 - .50) < 1e-10);
  assert.ok(Math.abs(box.x + landmarks.faceX * 768 * box.scale - 384) < 1e-10);
  assert.equal(box.width / 768, box.height / 1024, 'face and body are never stretched independently');
});

test('square icons use their own framing, rather than the waist of a large portrait', () => {
  const landmarks = { faceX: .5, eye: .25, chin: .45 };
  const box = portraitGeometry(768, 1024, 256, 256, landmarks, 'icon');
  assert.ok(Math.abs((box.y + landmarks.eye * 1024 * box.scale) / 256 - .42) < 1e-10);
  assert.ok(Math.abs((box.y + landmarks.chin * 1024 * box.scale) / 256 - .73) < 1e-10);
});

test('portrait geometry preserves aspect in desktop, square and paired mobile containers', () => {
  for (const [width, height] of [[645, 860], [640, 853], [220, 220], [105, 180]]) {
    const box = coverGeometry(768, 1024, width, height);
    assert.ok(box.width >= width && box.height >= height);
    assert.ok(Math.abs(box.width / 768 - box.height / 1024) < 1e-12);
    assert.equal(box.y, 0, 'the top of the head is retained');
  }
  const calls = [], c = new Proxy({}, { get: (_, key) => (...args) => calls.push([key, ...args]) });
  drawCoverImage(c, { width: 768, height: 1024 }, 15, 20, 220, 220, true);
  assert.ok(calls.find(call => call[0] === 'rect' && call[1] === 15 && call[2] === 20));
  assert.ok(calls.find(call => call[0] === 'scale' && call[1] === -1));
  assert.equal(calls.at(-1)[0], 'restore', 'clipping and facing do not leak to the next portrait');
});

test('demon portrait selection keeps Djabo fighter identity unchanged', () => {
  const demon = { id: 'djabo', form: 2 };
  assert.equal(portraitId(demon), 'djabo-demonio'); assert.equal(demon.id, 'djabo');
  assert.equal(portraitId({ id: 'djabo', form: 1 }), 'djabo'); assert.equal(portraitId('franco'), 'franco');
  assert.equal(portraitId(null), undefined);
});

test('crowns and horns keep a top margin while the eyes stay aligned', () => {
  for (const top of [73 / 1024, 69 / 1024]) {
    const landmarks = { faceX: .54, eye: .35, chin: .56, top };
    const box = portraitGeometry(768, 1024, 768, 1024, landmarks);
    assert.ok(box.y + top * 1024 * box.scale >= 1024 * .02 - 1e-8);
    assert.ok(Math.abs(box.y + landmarks.eye * 1024 * box.scale - 1024 * .28) < 1e-8);
    assert.ok(Math.abs(box.width / 768 - box.height / 1024) < 1e-12);
  }
});
