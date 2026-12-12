import test from 'node:test';
import assert from 'node:assert/strict';
import { validateHeroArtUnits } from '../../tools/lib/hero-art-delivery.mjs';

const action = (character, direction, runtimeScale = .768) => ({
  character, direction, runtimeScale, exportScale: .88, cell: [768,768], foot: [384,700],
});

test('a new move and native facing preserve the already delivered physical unit', () => {
  assert.deepEqual(validateHeroArtUnits([action('majis','right'), action('majis','left')]), []);
  assert.match(validateHeroArtUnits([action('majis','right'), action('majis','left',.8)]).join(), /Mixed physical runtime units/);
  // Different heroes can have different deliberate physical units.
  assert.deepEqual(validateHeroArtUnits([action('majis','right'), action('chapuh','left',.7)]), []);
});

test('delivery rejects shifted feet, cells and export scales before importing a batch', () => {
  for (const changed of [{foot:[384,699]}, {cell:[767,768]}, {exportScale:.87}, {runtimeScale:NaN}]) {
    assert.ok(validateHeroArtUnits([{...action('dney','right'), ...changed}]).length);
  }
});
