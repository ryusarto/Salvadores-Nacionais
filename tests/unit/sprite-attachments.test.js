import test from 'node:test';
import assert from 'node:assert/strict';
import { projectSpriteAttachments } from '../../tools/lib/sprite-attachments.mjs';

test('optical landmarks use actual rounded destination dimensions, not an ideal scale', () => {
  const source = { eyes: [171, 88], muzzle: [320, 205] };
  const copy = structuredClone(source);
  const result = projectSpriteAttachments(source, { left: 100, top: 20, width: 301, height: 599 }, [120, 140, 265, 527]);
  assert.deepEqual(source, copy);
  assert.equal(result.eyes[0], 120 + 71 * 265 / 301);
  assert.equal(result.eyes[1], 140 + 68 * 527 / 599);
  assert.equal(result.muzzle[0], 120 + 220 * 265 / 301);
});

test('no landmark is synthesized when none was authored; malformed or outside landmarks fail', () => {
  const box = { left: 10, top: 20, width: 100, height: 200 }, placement = [100, 200, 88, 176];
  assert.equal(projectSpriteAttachments(undefined, box, placement), undefined);
  for (const input of [{ eyes: [110, 40] }, { eyes: [30, NaN] }, { eyes: [30] }, [], { 'bad name': [20, 40] }]) {
    assert.throws(() => projectSpriteAttachments(input, box, placement));
  }
});
