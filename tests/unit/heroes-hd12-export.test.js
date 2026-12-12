import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const exporter = fileURLToPath(new URL('../../tools/export-heroes-hd12.mjs', import.meta.url));
const clean = b => { for (let i = 0; i < b.length; i += 4) if (!b[i + 3]) b.fill(0, i, i + 3); return b; };
async function fixture(t, { duplicate = false, opaque = false, edge = false, scale = .88 } = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'heroes-hd12-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const source = path.join(root, 'source'), out = path.join(root, 'candidates');
  await fs.mkdir(source);
  const groups = [];
  // Synthetic test patterns only: never game art or a source of final drawings.
  for (let g = 0; g < 3; g++) {
    const panels = [];
    for (let k = 0; k < 4; k++) panels.push({
      input: await sharp({ create: { width: 60, height: 600, channels: 4, background: { r: duplicate ? 80 : 40 + (g * 4 + k) * 15, g: 100, b: 150, alpha: 1 } } }).png().toBuffer(),
      left: k * 300 + 120, top: 50,
    });
    if (edge) panels.push({ input: await sharp({ create: { width: 1, height: 1, channels: 4, background: { r: 90, g: 80, b: 70, alpha: .08 } } }).png().toBuffer(), left: 0, top: 0 });
    const file = 'group-' + g + '.png';
    await sharp({ create: { width: 1200, height: 700, channels: 4, background: opaque ? '#ffffff' : '#00000000' } }).composite(panels).png().toFile(path.join(source, file));
    groups.push({ file, size: [1200, 700], grid: [4, 1], anchors: Array.from({ length: 4 }, (_, k) => [k * 300 + 150, 650]) });
  }
  await fs.writeFile(path.join(source, 'inventory.json'), JSON.stringify({ character: 'dney', cell: [768, 768], foot: [384, 700], framesPerAction: 12, inventory: [{ action: 'parado', direction: 'right', status: 'pending' }, { action: 'golpe-5L', direction: 'left', status: 'pending' }] }));
  await fs.writeFile(path.join(source, 'registration.json'), JSON.stringify({ character: 'dney', fixedScale: scale, actions: { 'right/parado': { groups } } }));
  return { root, source, out, args: [exporter, '--source=' + source, '--out=' + out] };
}

test('HD12 export preserves exact visible PNG/WebP/poster pixels and leaves runtime unapproved', async t => {
  const f = await fixture(t);
  await run(process.execPath, f.args);
  const m = JSON.parse(await fs.readFile(path.join(f.out, 'manifest.json')));
  assert.equal(m.inventory[0].status, 'candidate-needs-visual-review');
  assert.equal(m.inventory[1].status, 'pending', 'case-sensitive attack IDs survive checkpoints');
  assert.equal(m.inventory[0].frames.length, 12);
  assert.equal(m.inventory[0].runtimeApproved, false);
  assert.equal(m.inventory[0].sourceInputs.length, 3);
  assert.ok(m.inventory[0].sourceInputs.every(s => /^[a-f0-9]{64}$/.test(s.sha256)));
  assert.ok(m.inventory[0].frames.every(d => d.scale === .88 && d.inkHeight >= 500));
  const png = path.join(f.out, 'right/parado.png'), webp = path.join(f.out, 'right/parado.webp');
  const meta = await sharp(png).metadata();
  assert.equal(meta.width, 9216); assert.equal(meta.height, 768); assert.equal(meta.hasAlpha, true);
  assert.deepEqual(clean(await sharp(png).ensureAlpha().raw().toBuffer()), clean(await sharp(webp).ensureAlpha().raw().toBuffer()));
  assert.deepEqual(clean(await sharp(png).extract({ left: 0, top: 0, width: 768, height: 768 }).ensureAlpha().raw().toBuffer()), clean(await sharp(path.join(f.out, 'right/__first-parado.webp')).ensureAlpha().raw().toBuffer()));
});

test('HD12 rejects duplicate visible cells and opaque boards instead of counting them as new drawings', async t => {
  for (const options of [{ duplicate: true }, { opaque: true }]) {
    const f = await fixture(t, options);
    await assert.rejects(run(process.execPath, f.args));
    const m = JSON.parse(await fs.readFile(path.join(f.out, 'manifest.json')));
    assert.equal(m.inventory[0].status, 'rejected');
    assert.match(m.inventory[0].reason, options.opaque ? /Opaque/ : /Duplicate/);
    await assert.rejects(fs.access(path.join(f.out, 'right/parado.webp')));
  }
});

test('HD12 forbids enlargement before writing any candidate assets', async t => {
  const f = await fixture(t, { scale: 1.2 });
  await assert.rejects(run(process.execPath, f.args), /enlargement is forbidden/);
  await assert.rejects(fs.access(f.out));
});

test('HD12 refuses standing exports smaller than five hundred native pixels', async t => {
  const f = await fixture(t, { scale: .5 });
  await assert.rejects(run(process.execPath, f.args));
  const m = JSON.parse(await fs.readFile(path.join(f.out, 'manifest.json')));
  assert.equal(m.inventory[0].status, 'rejected');
  assert.match(m.inventory[0].reason, /below 500 native pixels/);
});

test('HD12 refuses even semitransparent ink clipped at a source outer edge', async t => {
  const f = await fixture(t, { edge: true });
  await assert.rejects(run(process.execPath, f.args));
  const m = JSON.parse(await fs.readFile(path.join(f.out, 'manifest.json')));
  assert.match(m.inventory[0].reason, /complete margin/);
});

test('HD12 refuses changed bytes after a source was selected for review', async t => {
  const f = await fixture(t);
  const file = path.join(f.source, 'registration.json');
  const reg = JSON.parse(await fs.readFile(file));
  reg.actions['right/parado'].groups[0].sha256 = '0'.repeat(64);
  await fs.writeFile(file, JSON.stringify(reg));
  await assert.rejects(run(process.execPath, f.args));
  const m = JSON.parse(await fs.readFile(path.join(f.out, 'manifest.json')));
  assert.match(m.inventory[0].reason, /Selected source changed/);
  await assert.rejects(fs.access(path.join(f.out, 'right/parado.webp')));
});

test('HD12 keeps a virtual ground outside the source canvas without planting airborne feet', async t => {
  const f = await fixture(t);
  const file = path.join(f.source, 'registration.json');
  const reg = JSON.parse(await fs.readFile(file));
  for (const group of reg.actions['right/parado'].groups) for (const anchor of group.anchors) anchor[1] = 710;
  await fs.writeFile(file, JSON.stringify(reg));
  await run(process.execPath, f.args);
  const m = JSON.parse(await fs.readFile(path.join(f.out, 'manifest.json')));
  assert.ok(m.inventory[0].frames.every(f => f.anchor[1] === 710 && f.placement[1] + f.placement[3] < 700));
});

test('authored optical landmarks follow actual export placement and frame order', async t => {
  const f = await fixture(t);
  const file = path.join(f.source, 'registration.json');
  const reg = JSON.parse(await fs.readFile(file));
  const row = reg.actions['right/parado'];
  row.sourceAttachments = Array.from({ length: 12 }, (_, i) => ({ eyes: [(i % 4) * 300 + 150, 100 + i] }));
  row.frameOrder = Array.from({ length: 12 }, (_, i) => 11 - i);
  await fs.writeFile(file, JSON.stringify(reg));
  await run(process.execPath, f.args);
  const manifest = JSON.parse(await fs.readFile(path.join(f.out, 'manifest.json')));
  const drawing = manifest.inventory[0].frames[0];
  assert.equal(drawing.sourceFrame, 11);
  const [left, top, width, height] = drawing.placement, box = drawing.source;
  assert.deepEqual(drawing.attachments.eyes, [left + (1050 - box.left) * width / box.width, top + (111 - box.top) * height / box.height]);
});
