// A primeira luta precisa abrir em internet lenta, sem pedir nova tentativa.
// Uso: node tools/smoke-slow-network.mjs --base=http://127.0.0.1:8787 [--mbps=10] [--limit=60]
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const option = (name, fallback) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const base = option('base'), mbps = Number(option('mbps', '10')), limit = Number(option('limit', '60'));
if (!base) throw Error('Use --base=URL do jogo');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: mbps * 125000, uploadThroughput: 250000 });
  await page.goto(base);
  await page.waitForFunction(() => window.__app?.frame > 10 && !document.getElementById('loading'), null, { timeout: 60000 });
  // Pior caso: Franco contra Zaneta no Ver-o-Peso, sem o tempo de leitura da história.
  const started = Date.now();
  await page.evaluate(() => {
    const app = window.__app;
    app.mode = 'versus'; app.hero = 0; app.foe = window.__roster.BOSSES[0]; app.stageId = 'belem'; app.enterVs();
  });
  await page.waitForFunction(() => __app.screen === 'fight' || __app.vsLoad?.phase === 'failed' || __app.vsReady && __app.arenaWarm, null, { timeout: limit * 1000 });
  const state = await page.evaluate(() => ({ screen: __app.screen, phase: __app.vsLoad.phase, arena: __stageStatus().ready }));
  const seconds = (Date.now() - started) / 1000;
  console.log(JSON.stringify({ mbps, seconds, ...state }));
  assert.equal(state.phase, 'ready', 'a luta falhou ao carregar');
  assert.ok(state.arena, 'a arena pintada não chegou antes da luta');
  assert.deepEqual(errors, []);
  console.log(`PASS: primeira luta pronta em ${seconds.toFixed(1)} s a ${mbps} Mbps.`);
} finally { await browser.close(); }
