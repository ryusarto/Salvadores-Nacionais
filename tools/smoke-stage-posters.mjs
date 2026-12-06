import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const output = 'artifacts/stage-posters'; await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const checks = [], errors = [];
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({ viewport: mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    // Simulate an arena which cannot finish loading; embedded current posters still work.
    await page.route('**/production/stages/**', route => route.abort());
    await page.goto('http://127.0.0.1:8794');
    await page.waitForFunction(() => __app?.frame > 5 && !document.getElementById('loading'));
    const statuses = await page.evaluate(() => Object.keys(__STAGEPOSTERS).map(id => ({ id, ...__stagePosterStatus(id) })));
    assert.equal(statuses.length, 7); assert.ok(statuses.every(s => s.ready && !s.failed));
    await page.locator('[data-action="training"]').click();
    await page.locator('[data-action="confirm-selection"]').click();
    await page.locator('[data-action="pick-1"]').click();
    await page.locator('[data-action="confirm-selection"]').click();
    await page.waitForFunction(() => __app.screen === 'selectStage');
    for (const id of ['belem', 'palco', 'banheiros', 'aeroporto', 'mansao', 'washington', 'inferno']) {
      await page.locator(`[data-action="stage-${id}"]`).click();
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(id => __stagePosterStatus(id).ready, id), true);
      await page.screenshot({ path: `${output}/${mobile ? 'mobile' : 'desktop'}-${id}.png` });
    }
    assert.equal(await page.evaluate(() => __stageArtStatus('inferno').ready), false);
    await page.locator('[data-action="confirm-stage"]').click();
    await page.waitForFunction(() => __app.screen === 'fight');
    assert.equal(await page.evaluate(() => __app.stageId), 'inferno');
    await page.screenshot({ path: `${output}/${mobile ? 'mobile' : 'desktop'}-fight-pack-unavailable.png` });
    // Campaign previews use the same decoded posters even while arena data is absent.
    await page.evaluate(() => { __app.mode = 'story'; __app.story = {hero:'franco',chapter:3,page:0,idx:0}; __app.storyPages=['Teste da arte atual']; __app.screen='storyIntro'; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${output}/${mobile ? 'mobile' : 'desktop'}-story-pack-unavailable.png` });
    checks.push(`${mobile ? 'mobile' : 'desktop'}: all seven current previews ready before menus; selected arena and story preview render with full arena requests blocked`);
    await context.close();
  }
  assert.deepEqual(errors, []);
  const result = { passed: true, checks, errors, physicalMobile: false, arenaRequests: 'blocked intentionally', previewFiles: 18 };
  await writeFile(`${output}/result.json`, JSON.stringify(result, null, 2)); console.log(JSON.stringify(result));
} finally { await browser.close(); }
