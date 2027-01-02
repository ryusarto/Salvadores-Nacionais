/**
 * Pipeline offline de otimização para Nintendo Switch (nx.js, 1280×720).
 *
 * - Redimensiona tiras de sprite de alta resolução (ex: 768px/quadro -> 384px/quadro,
 *   4× menos VRAM) preservando exatamente a razão w/h (número de frames) e transparência RGBA real.
 * - Aplica keyOutPixels offline em tiras sem canal alpha real (zero getImageData em runtime).
 * - Aplica shadeRyuchi offline nos retratos/ícones do Ryuchi (zero getImageData em runtime).
 * - Otimiza cenários (escala 720p onde seguro) e empacota o bundle JS minificado + shim nx.js.
 * - Usa cache incremental por SHA-256 para reconstruir em poucos segundos.
 *
 * Uso: node tools/build-switch.mjs [--out=dist/switch/salvadores-nacionais] [--sprite-cell=384] [--skip-assets]
 */
import { build } from 'esbuild';
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { join, dirname, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { cpus } from 'node:os';
import { keyOutPixels } from '../src/render/sprite-pixels.js';
import { shadeRyuchi } from '../src/render/portrait-palette.js';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const outDir = arg('out', 'dist/switch/salvadores-nacionais');
const maxSpriteCell = Math.max(256, parseInt(arg('sprite-cell', '384'), 10) || 384);
const skipAssets = process.argv.includes('--skip-assets');
const stageScale = 2 / 3;
const CONCURRENCY = Math.max(2, Math.min(8, cpus().length));

const cachePath = join(outDir, '.switch-bake-cache.json');
let cache = {};
if (existsSync(cachePath)) {
  try { cache = JSON.parse(readFileSync(cachePath, 'utf8')); } catch { cache = {}; }
}
const nextCache = {};

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function runPool(items, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await fn(current);
    }
  });
  await Promise.all(workers);
}

let rawTotalBytes = 0;
let bakedTotalBytes = 0;
let bakedSprites = 0;
let cachedHits = 0;

async function bakeSprite(srcPath, destPath) {
  const raw = readFileSync(srcPath);
  rawTotalBytes += raw.length;
  const key = `sprite|${maxSpriteCell}|${srcPath.split(sep).join('/')}`;
  const hash = sha256(raw);
  if (cache[key] === hash && existsSync(destPath)) {
    nextCache[key] = hash;
    bakedTotalBytes += statSync(destPath).size;
    cachedHits++;
    return;
  }
  mkdirSync(dirname(destPath), { recursive: true });
  const meta = await sharp(raw).metadata();
  const h = meta.height || 0;
  const w = meta.width || 0;
  const frames = h > 0 ? Math.max(1, Math.round(w / h)) : 1;

  let pipeline = sharp(raw).ensureAlpha();
  let targetW = w;
  let targetH = h;
  if (h > maxSpriteCell) {
    targetH = maxSpriteCell;
    targetW = frames * maxSpriteCell;
    pipeline = pipeline.resize(targetW, targetH, { fit: 'fill', kernel: sharp.kernel.lanczos3 });
  }

  // Se a imagem original não tinha alpha real, aplica keyOutPixels offline uma única vez.
  if (!meta.hasAlpha) {
    const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
    keyOutPixels(data, info.width, info.height);
    pipeline = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
  }

  const outBuf = await pipeline.webp({ quality: 90, alphaQuality: 100, effort: 4 }).toBuffer();
  writeFileSync(destPath, outBuf);
  bakedTotalBytes += outBuf.length;
  bakedSprites++;
  nextCache[key] = hash;
}

async function bakeUiAsset(id, srcPath, destPath, kind) {
  const raw = readFileSync(srcPath);
  rawTotalBytes += raw.length;
  const key = `ui|${id}|${srcPath.split(sep).join('/')}`;
  const hash = sha256(raw);
  if (cache[key] === hash && existsSync(destPath)) {
    nextCache[key] = hash;
    bakedTotalBytes += statSync(destPath).size;
    cachedHits++;
    return;
  }
  mkdirSync(dirname(destPath), { recursive: true });
  if (kind === 'font') {
    copyFileSync(srcPath, destPath);
    bakedTotalBytes += raw.length;
    nextCache[key] = hash;
    return;
  }

  let pipeline = sharp(raw).ensureAlpha();
  if (id === 'paper') {
    pipeline = pipeline.resize(960, 540, { fit: 'cover', withoutEnlargement: true });
  }
  if (id === 'portrait-ryuchi' || id === 'icon-ryuchi') {
    const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
    shadeRyuchi(data, info.width, info.height);
    pipeline = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
  }
  const outBuf = await pipeline.webp({ quality: 88, alphaQuality: 100, effort: 4 }).toBuffer();
  writeFileSync(destPath, outBuf);
  bakedTotalBytes += outBuf.length;
  nextCache[key] = hash;
}

async function bakeStageAsset(srcPath, destPath, assetDef) {
  const raw = readFileSync(srcPath);
  rawTotalBytes += raw.length;
  const isImage = assetDef.kind !== 'audio' && !srcPath.endsWith('.svg');
  const key = `stage|${stageScale.toFixed(4)}|${srcPath.split(sep).join('/')}`;
  const hash = sha256(raw);

  // Só redimensiona camadas grandes (sem crop/frames rígidos) para manter 100% da fidelidade de recorte
  const canResize = isImage && !(assetDef.frames > 1) && !assetDef.crop;

  if (cache[key] === hash && existsSync(destPath)) {
    nextCache[key] = hash;
    bakedTotalBytes += statSync(destPath).size;
    cachedHits++;
    return;
  }
  mkdirSync(dirname(destPath), { recursive: true });
  if (!canResize) {
    copyFileSync(srcPath, destPath);
    bakedTotalBytes += raw.length;
    nextCache[key] = hash;
    return;
  }

  const meta = await sharp(raw).metadata();
  const nw = Math.max(1, Math.round((meta.width || 1) * stageScale));
  const nh = Math.max(1, Math.round((meta.height || 1) * stageScale));
  let pipeline = sharp(raw).resize(nw, nh, { fit: 'fill', kernel: sharp.kernel.lanczos3 });
  const outBuf = srcPath.endsWith('.png')
    ? await pipeline.png({ compressionLevel: 8 }).toBuffer()
    : await pipeline.webp({ quality: 86, alphaQuality: 100, effort: 4 }).toBuffer();
  writeFileSync(destPath, outBuf);
  bakedTotalBytes += outBuf.length;
  nextCache[key] = hash;
}

mkdirSync(outDir, { recursive: true });

// 1. Coleta e otimiza sprites (pula __first-* posters para economizar VRAM/SD no Switch)
const sprites = {};
const spriteJobs = [];
const spritesRoot = 'production/sprites/final';
if (existsSync(spritesRoot)) {
  for (const id of readdirSync(spritesRoot).sort()) {
    const dir = join(spritesRoot, id);
    let files = [];
    try { files = readdirSync(dir).filter((f) => (f.endsWith('.png') || f.endsWith('.webp')) && !f.startsWith('__first-')); } catch { continue; }
    if (!files.length) continue;
    sprites[id] = {};
    for (const f of files.sort()) {
      const name = f.replace(/\.(png|webp)$/, '');
      const rel = `assets/sprites/${id}/${name}.webp`;
      sprites[id][name] = rel;
      if (!skipAssets) spriteJobs.push({ src: join(dir, f), dest: join(outDir, rel) });
    }
  }
}

// 2. UI Comic pack
let uiPack = null;
const uiJobs = [];
if (existsSync('production/ui/comic-v1/manifest.json')) {
  uiPack = JSON.parse(readFileSync('production/ui/comic-v1/manifest.json', 'utf8'));
  for (const [id, a] of Object.entries(uiPack.assets)) {
    const src = join('production/ui/comic-v1', a.path);
    const rel = `assets/ui/${a.path}`;
    a.url = rel;
    if (!skipAssets) uiJobs.push({ id, src, dest: join(outDir, rel), kind: a.kind });
  }
}

// 3. Cenários + posters pequenos embutidos
const stagePacks = {};
const stagePosters = {};
const stageJobs = [];
if (existsSync('production/stages')) {
  for (const id of readdirSync('production/stages').sort()) {
    const manifestFile = join('production/stages', id, 'manifest.json');
    if (!existsSync(manifestFile)) continue;
    const pack = JSON.parse(readFileSync(manifestFile, 'utf8'));
    for (const a of Object.values(pack.assets || {})) {
      const src = join('production/stages', id, a.path);
      const rel = `assets/stages/${id}/${a.path}`;
      a.url = rel;
      if (!skipAssets) stageJobs.push({ src, dest: join(outDir, rel), def: a });
    }
    stagePacks[id] = pack;
    const preview = pack.assets?.miniatura;
    if (preview?.path) {
      const bytes = await sharp(join('production/stages', id, preview.path))
        .resize(426, 240, { fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      stagePosters[id] = 'data:image/webp;base64,' + bytes.toString('base64');
    }
  }
}

// 4. Trilha sonora (cópia direta dos arquivos de música)
const soundtrack = {};
if (existsSync('production/music/manifest.json')) {
  const manifest = JSON.parse(readFileSync('production/music/manifest.json', 'utf8'));
  for (const { id, title, artist, hero, path, duration } of manifest.tracks) {
    const src = join('production/music', path);
    const rel = `assets/music/${path}`;
    soundtrack[id] = { title, artist, hero, duration, url: rel };
    if (!skipAssets && existsSync(src)) {
      const dest = join(outDir, rel);
      mkdirSync(dirname(dest), { recursive: true });
      if (!existsSync(dest)) copyFileSync(src, dest);
    }
  }
}

if (!skipAssets) {
  console.log(`[build:switch] Otimizando ${spriteJobs.length} sprites, ${stageJobs.length} assets de cenário e ${uiJobs.length} itens de UI (max cell=${maxSpriteCell}px)...`);
  await runPool(spriteJobs, (j) => bakeSprite(j.src, j.dest));
  await runPool(uiJobs, (j) => bakeUiAsset(j.id, j.src, j.dest, j.kind));
  await runPool(stageJobs, (j) => bakeStageAsset(j.src, j.dest, j.def));
  writeFileSync(cachePath, JSON.stringify(nextCache));
}

// 5. Bundle JS + shim nx.js
const bundleOut = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  loader: { '.wav': 'dataurl' },
  minify: true,
  write: false,
  target: 'es2020',
});

const shimSrc = readFileSync('tools/switch/nxjs-shim.js', 'utf8');
writeFileSync(join(outDir, 'nxjs-shim.js'), shimSrc);

const manifestJs =
  `window.__SPRITES=${JSON.stringify(sprites)};\n` +
  `window.__SPRITEPOSTERS={};\n` +
  `window.__STAGEPOSTERS=${JSON.stringify(stagePosters)};\n` +
  `window.__STAGEPACKS=${JSON.stringify(stagePacks)};\n` +
  `window.__COMIC_UI=${JSON.stringify(uiPack)};\n` +
  `window.__SOUNDTRACK=${JSON.stringify(soundtrack)};\n`;
writeFileSync(join(outDir, 'assets-manifest.js'), manifestJs);
writeFileSync(join(outDir, 'game-bundle.js'), bundleOut.outputFiles[0].text);

// Entrypoint executado automaticamente por salvadores-nacionais.nro (nx.js)
const entryJs =
  `// Entrypoint automatically executed by salvadores-nacionais.nro (nx.js)\n` +
  `import './nxjs-shim.js';\n` +
  `try {\n` +
  `  globalThis.__setSwitchLoadText?.('Carregando manifesto de assets...');\n` +
  `  await import('./assets-manifest.js');\n` +
  `  globalThis.__setSwitchLoadText?.('Carregando motor do jogo...');\n` +
  `  await import('./game-bundle.js');\n` +
  `} catch (err) {\n` +
  `  if (typeof globalThis.__showSwitchError === 'function') globalThis.__showSwitchError(err);\n` +
  `  else console.error('[SN-Switch] Fatal startup error:', err);\n` +
  `}\n`;
writeFileSync(join(outDir, 'salvadores-nacionais.js'), entryJs);
writeFileSync(join(outDir, 'main.js'), entryJs);

const mb = (n) => `${(n / (1024 * 1024)).toFixed(1)} MB`;
console.log(
  `[build:switch] Concluído em ${outDir} — bundle ${(bundleOut.outputFiles[0].text.length / 1024).toFixed(0)} KB` +
  (skipAssets ? ' (--skip-assets)' : ` — assets ${mb(rawTotalBytes)} → ${mb(bakedTotalBytes)} (reprocessados: ${bakedSprites}, cache: ${cachedHits})`)
);
