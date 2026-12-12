import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { heroAssetDelivery, validateHeroAssetDelivery } from '../../tools/lib/hero-asset-delivery.mjs';

const bytes = Buffer.alloc(200001, 37), commit = 'a'.repeat(40);
const blob = createHash('sha1').update(Buffer.from('blob ' + bytes.length + '\0')).update(bytes).digest('hex');
const file = 'production/sprites/final/dney-hd12-esquerda/golpe-SA3.webp';
const digest = createHash('sha256').update(bytes).digest('hex');

test('immutable delivery preserves full master bytes and pins the exact repository commit', () => {
  const delivery = heroAssetDelivery(file, bytes, commit, blob);
  const record = { delivery, changed: false, originalSha256: digest, sha256: digest, originalBytes: bytes.length, bytes: bytes.length };
  assert.equal(validateHeroAssetDelivery(file, record), 'https://raw.githubusercontent.com/ryusarto/Salvadores-Nacionais/' + commit + '/' + file);
  assert.equal(heroAssetDelivery('production/sprites/final/franco/parado.webp', bytes, commit, blob), null);
  assert.equal(heroAssetDelivery('production/sprites/final/dney-hd12/__first-parado.webp', bytes, commit, blob), null);
  assert.equal(heroAssetDelivery(file, Buffer.alloc(200), commit, blob), null);
});

test('uncommitted files, moving refs, third-party origins and changed raster records are rejected', () => {
  assert.throws(() => heroAssetDelivery(file, bytes, 'main', blob), /full commit/);
  assert.throws(() => heroAssetDelivery(file, bytes, commit, 'b'.repeat(40)), /exact hero asset bytes/);
  const delivery = heroAssetDelivery(file, bytes, commit, blob);
  const record = { delivery, changed: false, originalSha256: digest, sha256: digest, originalBytes: bytes.length, bytes: bytes.length };
  for (const bad of [{ ...record, changed: true }, { ...record, sha256: '0'.repeat(64) }, { ...record, delivery: { ...delivery, url: delivery.url.replace('raw.githubusercontent.com', 'example.com') } }, { ...record, delivery: { ...delivery, commit: 'main' } }]) assert.throws(() => validateHeroAssetDelivery(file, bad));
});
