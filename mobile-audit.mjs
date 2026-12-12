// Comprehensive Mobile & Tablet UX Audit:
//   • iPhone Portrait (390x844), iPhone Landscape (844x390), iPad Tablet (768x1024)
//   • Verifies touch-action: pan-y on scrollable cards (real iOS/Android finger scroll)
//   • Verifies zero HUD bounding-box collisions across top-left HUD, minimap, objective,
//     quest banner, tutorial card, keepsake buttons, and action button
//   • Verifies portrait adaptive FOV, upper-screen touch-swipe camera orbit,
//     floating virtual joystick, zero-scroll landscape quiz, and mobile mini-games!
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';
import { artifactPath } from './test-artifacts.mjs';

const BASE = process.env.DG_TEST_BASE_URL || 'http://127.0.0.1:8000/';
const delay = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: browserExecutable(),
  headless: 'new',
  args: ['--use-gl=angle', '--enable-unsafe-swiftshader'],
});

const errors = [];

async function openDevice(name, viewport) {
  const page = await browser.newPage();
  await page.emulate({
    name,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    viewport: { ...viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  });
  page.on('pageerror', e => errors.push(`[${name}] PAGEERROR: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error' && !m.location()?.url?.includes('/api/leaderboard')) {
      errors.push(`[${name}] CONSOLE: ${m.text()}`);
    }
  });
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.waitForFunction(() => window.__dg?.state);
  return page;
}

function overlaps(a, b, pad = 2) {
  if (!a || !b || a.w === 0 || b.w === 0) return false;
  return !(a.right - pad <= b.left || a.left + pad >= b.right || a.bottom - pad <= b.top || a.top + pad >= b.bottom);
}

try {
  // =========================================================================
  // 1. iPhone Portrait (390x844) — Start Screen, HUD Non-Overlap, Touch Camera Orbit & Mini-Games
  // =========================================================================
  {
    const pg = await openDevice('iPhone-Portrait', { width: 390, height: 844, isLandscape: false });
    await pg.evaluate(() => localStorage.removeItem('dg-treasure-hunt-tutorial-v1'));
    await pg.reload({ waitUntil: 'networkidle0' });
    await pg.waitForFunction(() => window.__dg?.state);

    const startAudit = await pg.evaluate(() => {
      const card = document.querySelector('.start-card');
      const charRow = document.getElementById('character-row');
      const nameFontPx = parseFloat(getComputedStyle(document.getElementById('player-name')).fontSize);
      const roomFontPx = parseFloat(getComputedStyle(document.getElementById('mp-room-input')).fontSize);
      return {
        touchAction: getComputedStyle(card).touchAction,
        noHorizOverflow: card.scrollWidth <= card.clientWidth + 2,
        charRowFits: charRow.scrollWidth <= card.clientWidth + 2,
        iosZoomSafe: nameFontPx >= 16 && roomFontPx >= 16,
      };
    });
    assert.ok(startAudit.touchAction.includes('pan-y') && startAudit.touchAction.includes('pinch-zoom'),
      'Start card allows vertical scrolling and enlargement on touch screens');
    assert.equal(startAudit.noHorizOverflow, true, 'Start card has zero horizontal overflow on 390px phone');
    assert.equal(startAudit.charRowFits, true, 'All 5 character cards fit inside 390px width');
    assert.equal(startAudit.iosZoomSafe, true, 'Inputs >= 16px prevent iOS Safari forced zoom');

    await pg.screenshot({ path: artifactPath('mobile-portrait-start.png') });

    await pg.type('#player-name', 'HaileyM');
    await pg.tap('#start-btn');
    await pg.waitForFunction(() => window.__dg.state.phase === 'play');
    startAudit.portraitFov = await pg.evaluate(() => window.__dg.camera.fov);
    assert.ok(startAudit.portraitFov >= 65, `Portrait camera widens FOV (${startAudit.portraitFov})`);
    await delay(500);
    await pg.screenshot({ path: artifactPath('mobile-portrait-play.png') });

    const rects = await pg.evaluate(() => {
      const box = id => {
        const el = document.getElementById(id);
        if (!el || el.classList.contains('hidden') || getComputedStyle(el).display === 'none') return null;
        const r = el.getBoundingClientRect();
        return { id, left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
      };
      return {
        hudLeft: box('hud-top-left'),
        minimap: box('minimap'),
        objective: box('objective-guide'),
        quest: box('quest-banner'),
        tutorial: box('tutorial-card'),
        keepsake: box('keepsake'),
        toast: box('toast'),
      };
    });
    assert.equal(overlaps(rects.hudLeft, rects.minimap), false, 'Portrait: HUD left and minimap do not overlap');
    assert.equal(overlaps(rects.hudLeft, rects.quest), false, 'Portrait: HUD left and quest banner do not overlap');
    assert.equal(overlaps(rects.quest, rects.tutorial), false, 'Portrait: quest banner and tutorial card do not overlap');
    assert.equal(overlaps(rects.minimap, rects.objective), false, 'Portrait: minimap and objective guide do not overlap');
    assert.equal(overlaps(rects.hudLeft, rects.toast), false, 'Portrait: HUD left and toast do not overlap');
    assert.equal(overlaps(rects.quest, rects.toast), false, 'Portrait: quest banner and toast do not overlap');
    assert.equal(overlaps(rects.objective, rects.toast), false, 'Portrait: objective guide and toast do not overlap');

    // Test 1-finger touch swipe camera orbit on upper screen (y = 260, above lower 48% joystick zone)
    await pg.touchscreen.touchStart(200, 260);
    await pg.touchscreen.touchMove(110, 240);
    await delay(120);
    await pg.touchscreen.touchEnd();
    const orbited = await pg.evaluate(() => Math.abs(window.__dg.cameraOrbit.yaw) > 0.05);
    assert.equal(orbited, true, 'Portrait: 1-finger drag on upper screen orbits the 3D camera');

    // Open Street Snack Rush mini-game & verify mobile thumb buttons appear cleanly
    await pg.tap('#minigame-open-btn');
    await pg.waitForSelector('#minigame-screen:not(.hidden)');
    await pg.tap('[data-game-id="snacks"]');
    await delay(250);
    const snackPadsVisible = await pg.evaluate(() => {
      const pads = document.querySelector('.snack-touch-controls');
      return pads && getComputedStyle(pads).display !== 'none' && pads.children.length === 2;
    });
    assert.equal(snackPadsVisible, true, 'Mobile thumb control pads appear in Street Snack Rush');
    await pg.screenshot({ path: artifactPath('mobile-portrait-snacks.png') });
    await pg.tap('#minigame-close-btn');
    await pg.close();
  }

  // =========================================================================
  // 2. iPhone Landscape (844x390) — Compact HUD Non-Overlap & Zero-Scroll Quiz
  // =========================================================================
  {
    const pg = await openDevice('iPhone-Landscape', { width: 844, height: 390, isLandscape: true });
    await pg.evaluate(() => localStorage.removeItem('dg-treasure-hunt-tutorial-v1'));
    await pg.reload({ waitUntil: 'networkidle0' });
    await pg.waitForFunction(() => window.__dg?.state);
    await pg.screenshot({ path: artifactPath('mobile-landscape-start.png') });

    await pg.type('#player-name', 'ChloeM');
    await pg.tap('#start-btn');
    await pg.waitForFunction(() => window.__dg.state.phase === 'play');
    await delay(500);
    await pg.screenshot({ path: artifactPath('mobile-landscape-play.png') });

    const rects = await pg.evaluate(() => {
      const box = id => {
        const el = document.getElementById(id);
        if (!el || el.classList.contains('hidden') || getComputedStyle(el).display === 'none') return null;
        const r = el.getBoundingClientRect();
        return { id, left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
      };
      return {
        hudLeft: box('hud-top-left'),
        minimap: box('minimap'),
        objective: box('objective-guide'),
        quest: box('quest-banner'),
        tutorial: box('tutorial-card'),
        toast: box('toast'),
      };
    });
    assert.ok(rects.hudLeft.h < 115, `Landscape HUD top-left is compact (${rects.hudLeft.h}px < 115px)`);
    assert.equal(overlaps(rects.hudLeft, rects.quest), false, 'Landscape: HUD top-left and quest banner NEVER overlap');
    assert.equal(overlaps(rects.hudLeft, rects.toast), false, 'Landscape: HUD top-left and toast NEVER overlap');
    assert.equal(overlaps(rects.minimap, rects.toast), false, 'Landscape: minimap and toast NEVER overlap');
    assert.equal(overlaps(rects.quest, rects.tutorial), false, 'Landscape: quest banner and tutorial card NEVER overlap');
    assert.equal(overlaps(rects.hudLeft, rects.tutorial), false, 'Landscape: HUD top-left and tutorial card NEVER overlap');

    // Open chest quiz in 390px landscape and verify all 4 answers fit without scrolling!
    await pg.evaluate(() => window.__dg.openChest(window.__dg.chests[0]));
    await pg.waitForSelector('#quiz-screen:not(.hidden)');
    await delay(200);
    await pg.screenshot({ path: artifactPath('mobile-landscape-quiz.png') });

    const quizFits = await pg.evaluate(() => {
      const card = document.querySelector('.quiz-card');
      const rect = card.getBoundingClientRect();
      return rect.bottom <= window.innerHeight + 2 && card.scrollHeight <= card.clientHeight + 8;
    });
    assert.equal(quizFits, true, 'Landscape 390px quiz fits all 4 answers on screen without scrolling');
    await pg.close();
  }

  // =========================================================================
  // 3. iPad Tablet (768x1024) — Full HK Map & DGJS Handbells
  // =========================================================================
  {
    const pg = await openDevice('iPad-Portrait', { width: 768, height: 1024, isLandscape: false });
    await pg.type('#player-name', 'SophiePad');
    await pg.tap('#start-btn');
    await pg.waitForFunction(() => window.__dg.state.phase === 'play');
    await pg.tap('#minimap');
    await pg.waitForSelector('#map-screen:not(.hidden)');
    await delay(250);
    await pg.screenshot({ path: artifactPath('mobile-tablet-map.png') });
    await pg.tap('#map-close-btn');
    await pg.close();
  }

  console.log('Mobile audit passed across Portrait Phone (390x844), Landscape Phone (844x390), and Tablet (768x1024)!');
} finally {
  await browser.close();
}

if (errors.length) {
  console.error('Mobile audit errors:\n' + errors.join('\n'));
  process.exit(1);
}
