// Export only registered sources into review candidates, never into runtime.
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, rmSync, statfsSync } from 'node:fs';
import { resolve, join, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { projectSpriteAttachments } from './lib/sprite-attachments.mjs';
import { splitPosesGrid, extractPose } from './lib/sprite-components.mjs';

sharp.cache({ memory: 8, items: 20, files: 8 });
sharp.concurrency(1);
const arg = name => process.argv.find(a => a.startsWith('--' + name + '='))?.slice(name.length + 3);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const visible = bytes => {
  for (let i = 0; i < bytes.length; i += 4) if (!bytes[i + 3]) bytes.fill(0, i, i + 3);
  return bytes;
};
function atomic(file, bytes) {
  const tmp = file + '.incoming-' + process.pid;
  try { writeFileSync(tmp, bytes); renameSync(tmp, file); }
  finally { rmSync(tmp, { force: true }); }
}
function space(dir) {
  const s = statfsSync(dir);
  if (s.bavail * s.bsize < 1024 ** 3) {
    const error = Error('Keep at least 1 GiB free; sources and existing assets are preserved.');
    error.code = 'ENOSPC'; throw error;
  }
}
function local(root, file) {
  const target = resolve(root, file), rel = relative(root, target);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw Error('Source path escapes delivery: ' + file);
  return target;
}
if (!arg('source') || !arg('out')) throw Error('Required: --source=character-folder --out=candidate-folder [--action=name] [--direction=right|left]');
const source = resolve(arg('source')), out = resolve(arg('out'));
const exporterVersion = 'heroes-hd12-export-v2-edge-owner-mask';
if (source === out || relative(source, out).split('/').includes('matrizes')) throw Error('Output must not overwrite sources.');
const inventory = json(join(source, 'inventory.json'));
const registration = json(join(source, 'registration.json'));
const scale = registration.fixedScale;
if (!['majis', 'chapuh', 'dney'].includes(inventory.character) || registration.character !== inventory.character) throw Error('Unknown/mismatched character.');
if (inventory.cell?.join() !== '768,768' || inventory.foot?.join() !== '384,700' || inventory.framesPerAction !== 12) throw Error('Invalid 12-drawing cell/root contract.');
if (!Number.isFinite(scale) || scale <= 0 || scale > 1) throw Error('A single fixed downscale (0,1] is required; enlargement is forbidden.');
const previousManifest = existsSync(join(out, 'manifest.json')) ? json(join(out, 'manifest.json')) : null;
if (previousManifest && previousManifest.character !== inventory.character) throw Error('Output belongs to another character; preserve the existing candidates.');
const previous = previousManifest?.inventory || [];
const same = (a, b) => a.action === b.action && a.direction === b.direction;
const results = [];
const checkpoint = () => {
  mkdirSync(out, { recursive: true });
  atomic(join(out, 'manifest.json'), JSON.stringify({ ...inventory, exporterVersion, targetExportScale: scale, fixedScale: scale, upscaled: false,
    integration: 'candidates only; visual playback review required', inventory: inventory.inventory.map(item => results.find(r => same(r, item)) || previous.find(r => same(r, item)) || item) }, null, 2) + '\n');
};
space(source);
for (const item of inventory.inventory) {
  const { action, direction } = item, id = direction + '/' + action;
  if (!/^[a-zA-Z0-9-]+$/.test(action) || !['left', 'right'].includes(direction)) throw Error('Unsafe/invalid inventory ID: ' + id);
  const old = previous.find(p => same(p, item));
  if ((arg('action') && arg('action') !== action) || (arg('direction') && arg('direction') !== direction)) {
    results.push(old || item); continue;
  }
  const record = registration.actions?.[id];
  if (!record) { results.push({ ...item, status: 'pending', reason: 'No reviewed source registration' }); continue; }
  try {
    if (!Array.isArray(record.groups) || record.groups.reduce((n, g) => n + g.grid[0] * g.grid[1], 0) !== 12) throw Error('Exactly 12 source drawings required.');
    const inputs = record.groups.map(g => readFileSync(local(source, g.file)));
    for (let i = 0; i < inputs.length; i++) {
      if (record.groups[i].sha256 && sha(inputs[i]) !== record.groups[i].sha256) throw Error('Selected source changed; review the new bytes: ' + record.groups[i].file);
    }
    const sourceInputs = record.groups.map((g, i) => ({ file: g.file, grid: g.grid, size: g.size, sha256: sha(inputs[i]) }));
    const reviewMetadata = { sourceInputs, sourceReview: record.sourceReview || null, rootMethod: record.rootMethod || null, runtimeApproved: false };
    const sourceHash = createHash('sha256').update(exporterVersion).update(JSON.stringify({ scale, record }));
    for (const bytes of inputs) sourceHash.update(bytes);
    const sourceSha256 = sourceHash.digest('hex'), dir = join(out, direction);
    const expected = [[action + '.png', old?.pngSha256], [action + '.webp', old?.webpSha256], ['__first-' + action + '.webp', old?.firstSha256]];
    if (old?.sourceSha256 === sourceSha256 && old.status === 'candidate-needs-visual-review' && expected.every(([file, hash]) => hash && existsSync(join(dir, file)) && sha(readFileSync(join(dir, file))) === hash)) {
      results.push({ ...old, ...reviewMetadata }); continue;
    }
    if (record.sourceAttachments && (!Array.isArray(record.sourceAttachments) || record.sourceAttachments.length !== 12)) throw Error('Expected source attachments for all twelve drawings.');
    const frames = [], drawings = [];
    for (let group = 0; group < inputs.length; group++) {
      const g = record.groups[group], [columns, rows] = g.grid;
      if (![columns, rows].every(n => Number.isInteger(n) && n > 0 && n <= 12) || g.anchors?.length !== columns * rows) throw Error('Every source drawing needs its own reviewed root anchor.');
      const { data, info } = await sharp(inputs[group]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (g.size?.join() !== [info.width, info.height].join()) throw Error('Source dimensions changed: ' + g.file);
      let transparent = 0;
      for (let i = 3; i < data.length; i += 4) if (!data[i]) transparent++;
      if (transparent < info.width * info.height * .05) throw Error('Opaque source background: ' + g.file);
      const edgeAlpha = (x, y) => data[(y * info.width + x) * 4 + 3];
      if (Array.from({ length: info.width }, (_, x) => Math.max(edgeAlpha(x, 0), edgeAlpha(x, info.height - 1))).some(a => a > 8)
        || Array.from({ length: info.height }, (_, y) => Math.max(edgeAlpha(0, y), edgeAlpha(info.width - 1, y))).some(a => a > 8)) throw Error('Source ink touches outer edge; regenerate complete margin: ' + g.file);
      const split = splitPosesGrid(data, info.width, info.height, columns, rows);
      for (let k = 0; k < columns * rows; k++) {
        const box = split.boxes[k], anchor = g.anchors[k], index = frames.length;
        if (box.clipped) throw Error('Clipped drawing: ' + g.file + '/' + k);
        // Bounding rectangles may overlap across a gutter without the actual
        // figures touching. extractPose masks out every neighbouring owner.
        // Logical ground can lie outside a packed airborne source cell.
        // The complete drawing still has to fit the destination below.
        if (!Array.isArray(anchor) || anchor.length !== 2 || !anchor.every(Number.isFinite)) throw Error('Invalid source root anchor.');
        const width = Math.round(box.width * scale), height = Math.round(box.height * scale);
        const left = Math.round(384 + (box.left - anchor[0]) * scale), top = Math.round(700 + (box.top - anchor[1]) * scale);
        if (width < 1 || height < 1 || left < 1 || top < 1 || left + width >= 768 || top + height >= 768) throw Error('Drawing does not fit fixed-scale cell: ' + index);
        const cut = await sharp(extractPose(data, info.width, info.height, split, k), { raw: { width: box.width, height: box.height, channels: 4 } }).resize(width, height, { kernel: 'lanczos3' }).png().toBuffer();
        const raw = visible(await sharp({ create: { width: 768, height: 768, channels: 4, background: '#00000000' } }).composite([{ input: cut, left, top }]).raw().toBuffer());
        let topInk = 768, bottomInk = -1;
        for (let y = 0; y < 768; y++) for (let x = 0; x < 768; x++) if (raw[(y * 768 + x) * 4 + 3] > 127) { topInk = Math.min(topInk, y); bottomInk = Math.max(bottomInk, y); }
        if (action === 'parado' && bottomInk - topInk + 1 < 500) throw Error('Standing figure below 500 native pixels.');
        const attachments = projectSpriteAttachments(record.sourceAttachments?.[index], box, [left, top, width, height]);
        drawings.push({ index, ...(attachments ? { attachments } : {}), sha256: sha(raw), sourceFile: g.file, sourceIndex: k, source: box, anchor, scale, placement: [left, top, width, height], inkHeight: bottomInk - topInk + 1 });
        frames.push(raw);
      }
    }
    if (new Set(drawings.map(d => d.sha256)).size !== 12) throw Error('Duplicate visible drawings.');
    if (record.frameOrder) {
      const order = record.frameOrder;
      if (order.length !== 12 || new Set(order).size !== 12 || order.some(n => !Number.isInteger(n) || n < 0 || n >= 12)) throw Error('Invalid frame order.');
      const ordered = order.map(n => frames[n]), meta = order.map((n, index) => ({ ...drawings[n], sourceFrame: n, index }));
      frames.splice(0, 12, ...ordered); drawings.splice(0, 12, ...meta);
    }
    // Copy raw pixels instead of a second alpha composite, preserving edge RGB.
    const strip = Buffer.alloc(9216 * 768 * 4);
    for (let i = 0; i < 12; i++) for (let y = 0; y < 768; y++) frames[i].copy(strip, (y * 9216 + i * 768) * 4, y * 768 * 4, (y + 1) * 768 * 4);
    const png = await sharp(strip, { raw: { width: 9216, height: 768, channels: 4 } }).png().toBuffer();
    const webp = await sharp(strip, { raw: { width: 9216, height: 768, channels: 4 } }).webp({ lossless: true, effort: 5 }).toBuffer();
    const first = await sharp(frames[0], { raw: { width: 768, height: 768, channels: 4 } }).webp({ lossless: true, effort: 5 }).toBuffer();
    space(source); mkdirSync(dir, { recursive: true });
    for (const [file, bytes] of [[action + '.png', png], [action + '.webp', webp], ['__first-' + action + '.webp', first]]) atomic(join(dir, file), bytes);
    results.push({ ...item, ...reviewMetadata, status: 'candidate-needs-visual-review', sourceSha256, pngSha256: sha(png), webpSha256: sha(webp), firstSha256: sha(first), frames: drawings });
  } catch (error) {
    if (['ENOSPC', 'EDQUOT', 'EIO'].includes(error.code)) throw error;
    results.push({ ...item, status: 'rejected', reason: error.message });
  }
  checkpoint();
}
checkpoint();
console.log(JSON.stringify(results.reduce((counts, r) => (counts[r.status] = (counts[r.status] || 0) + 1, counts), {})));
if (results.some(r => r.status === 'rejected' && (!arg('action') || r.action === arg('action')) && (!arg('direction') || r.direction === arg('direction')))) process.exitCode = 1;
