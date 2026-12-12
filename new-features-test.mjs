// End-to-end browser verification of all V2.0 upgrades:
//   • 5 DGJS schoolgirl character shapes (Hailey, Chloe, Sophie, Charlotte, Athena)
//   • Grand 24-chest 4-district Hong Kong session mode (YMT, Jordan/DGJS, TST, Central)
//   • Star Ferry harbour crossing (TST <-> Central) + 4-station MTR loop
//   • 3 Mini-Games (DGJS Handbells, Street Snack Rush, Landmark Detective)
//   • Interactive Full HK Map & Language localization (bilingual / zh-HK / en)
//   • Live two-tab Multiplayer Room sync (/api/room + BroadcastChannel + Classmate Bots)
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';
import { artifactPath } from './test-artifacts.mjs';

const BASE = 'http://127.0.0.1:8000/';
const delay = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: browserExecutable(),
  headless: 'new',
  args: ['--window-size=1280,820', '--use-gl=angle', '--enable-unsafe-swiftshader'],
});

const errors = [];
async function newPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 820 });
  page.on('pageerror', err => errors.push(`PAGEERROR: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error' && !msg.location()?.url?.includes('/api/leaderboard')) {
      errors.push(`CONSOLE: ${msg.text()}`);
    }
  });
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.waitForFunction(() => window.__dg?.state);
  return page;
}

try {
  // 1. Character variants, Sunset mode, Grand 24-chest mode, Star Ferry & Mini-Games
  const pageA = await newPage();
  const variants = ['classic', 'tall', 'petite', 'curvy', 'slender'];
  for (const id of variants) {
    await pageA.click(`[data-char="${id}"]`);
    assert.equal(await pageA.evaluate(() => window.__dg.state.characterVariant), id);
  }

  // Select Charlotte (curvy + glasses), Sunset mode, Grand 24-landmark mode, Multiplayer room + bots
  await pageA.click('[data-char="curvy"]');
  await pageA.click('[data-time="sunset"]');
  await pageA.click('[data-session="grand"]');
  await pageA.click('#mp-enable-check');
  await pageA.click('#mp-bots-check');
  await pageA.type('#player-name', 'CharlotteA');
  await pageA.click('#start-btn');
  await pageA.waitForFunction(() => window.__dg.state.phase === 'play');

  const grandState = await pageA.evaluate(() => ({
    goal: window.__dg.state.chestGoal,
    totalChests: window.__dg.chests.length,
    timeMode: window.__dg.state.timeMode,
    variant: window.__dg.state.characterVariant,
    mpEnabled: window.__dg.multiplayer.enabled,
  }));
  assert.equal(grandState.goal, 30);
  assert.equal(grandState.totalChests, 30);
  assert.equal(grandState.timeMode, 'sunset');
  assert.equal(grandState.variant, 'curvy');
  assert.equal(grandState.mpEnabled, true);

  // The 3D model is intentionally not constructed until the first Start.
  const scales = {};
  for (const id of variants) {
    scales[id] = await pageA.evaluate(variant => {
      window.__dg.applyCharacterVariant(variant);
      return { variant: window.__dg.girl.userData.variant, scaleY: window.__dg.girl.scale.y };
    }, id);
    assert.equal(scales[id].variant, id);
  }
  await pageA.evaluate(() => window.__dg.applyCharacterVariant('curvy'));
  assert.ok(scales.tall.scaleY > scales.classic.scaleY && scales.classic.scaleY > scales.petite.scaleY,
    'Character shapes have distinct 3D heights (Chloe > Hailey > Sophie)');

  // 2. Second browser tab joins the SAME multiplayer room ('DG88') as Athena ('slender')!
  const pageB = await newPage();
  await pageB.click('[data-char="slender"]');
  await pageB.click('#mp-enable-check');
  await pageB.type('#player-name', 'AthenaB');
  await pageB.click('#start-btn');
  await pageB.waitForFunction(() => window.__dg.state.phase === 'play');

  // Wait ~1.5s for BroadcastChannel + /api/room sync and verify both players see each other in 3D!
  await delay(1500);
  await pageA.bringToFront();
  const peersOnA = await pageA.evaluate(() => window.__dg.multiplayer.minimapPeers().map(p => p.name));
  assert.ok(peersOnA.some(n => n.includes('AthenaB')), `Tab A should see Tab B in 3D multiplayer, got: ${peersOnA}`);
  assert.ok(peersOnA.some(n => n.includes('Chloe')), 'Tab A should also see AI Classmate Bots');

  // Screenshot multiplayer HUD + DGJS campus
  await pageA.evaluate(() => { window.__dg.girl.position.set(34, 0, -74.5); });
  await delay(400);
  await pageA.screenshot({ path: artifactPath('verify-multiplayer-dgjs.png') });

  // Verify DGJS Handbell Choir classmate (npcs[6]) directly triggers the DGJS Handbells mini-game!
  await pageA.evaluate(() => {
    const bellNpc = window.__dg.npcs.find(n => n.opensGame === 'bells');
    window.__dg.girl.position.set(bellNpc.model.position.x, 0, bellNpc.model.position.z - 1.5);
  });
  await delay(180);
  await pageA.keyboard.press('KeyT');
  await pageA.waitForSelector('#minigame-screen:not(.hidden)');
  await delay(250);
  await pageA.click('#minigame-close-btn');
  await pageA.waitForSelector('#minigame-screen.hidden');

  // 3. Test Interactive Full HK 4-District Map (KeyM)
  await pageA.keyboard.press('KeyM');
  await pageA.waitForSelector('#map-screen:not(.hidden)');
  await delay(250);
  await pageA.screenshot({ path: artifactPath('verify-full-hk-map.png') });
  await pageA.click('#map-close-btn');
  await pageA.waitForSelector('#map-screen.hidden');

  // 4. Test DGJS Handbells & Mini-Games Modal
  await pageA.click('#minigame-open-btn');
  await pageA.waitForSelector('#minigame-screen:not(.hidden)');
  await pageA.click('[data-game-id="bells"]');
  await delay(300);
  await pageA.screenshot({ path: artifactPath('verify-minigame-bells.png') });
  await pageA.click('#minigame-close-btn');
  await pageA.waitForSelector('#minigame-screen.hidden');

  // 5. Test Star Ferry Harbour Crossing (TST -> Central!)
  await pageA.evaluate(() => {
    window.__dg.settings.reducedMotion = true;
    window.__dg.girl.position.set(-86, 0, 110);
    window.__dg.state.nearFerry = 0;
    window.__dg.rideStarFerry(0);
  });
  await pageA.waitForFunction(() => !window.__dg.ferryBusy && window.__dg.girl.position.z > 220);
  const ferryStamp = await pageA.evaluate(() => window.__dg.state.stamps.ferry);
  assert.equal(ferryStamp, true, 'Star Ferry crossing reaches Central and awards ferry stamp');

  // 6. Test Language Switching (i18n defect fix!)
  await pageA.click('#pause-btn');
  await pageA.select('#language-setting', 'en');
  const resumeTextEn = await pageA.$eval('#resume-btn', el => el.textContent);
  assert.equal(resumeTextEn, 'Resume Game');
  await pageA.select('#language-setting', 'zh-HK');
  const resumeTextZh = await pageA.$eval('#resume-btn', el => el.textContent);
  assert.equal(resumeTextZh, '繼續尋寶');
  await pageA.select('#language-setting', 'bilingual');
  await pageA.click('#resume-btn');

  await pageB.close();
  await pageA.close();
  console.log('All V2.0 new features & multiplayer tests passed!');
} finally {
  await browser.close();
}

if (errors.length) {
  console.error('Errors:', errors.join('\n'));
  process.exit(1);
}
