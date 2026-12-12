// Real menu -> street -> quiz -> both transit routes, without pointer clicks,
// DOM focus calls, debug teleports or game-state injection. No live endpoints.
// Add --production to serve the existing dist/ instead of the Vite dev graph.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createServer, preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';

let vite, http, browser, page;
const errors = [];
const schoolRequests = [];
const postcardRequests = [];

try {
  if (process.argv.includes('--production')) {
    vite = await preview({ configFile: false, build: { outDir: 'dist' }, logLevel: 'error',
      preview: { host: '127.0.0.1', port: 0, open: false } });
  } else {
    vite = await createServer({ cacheDir: 'node_modules/.cache/vite-street-keys', logLevel: 'error',
      server: { middlewareMode: true, hmr: false, watch: null },
    });
    http = createHttpServer(vite.middlewares);
    await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  }
  const base = 'http://127.0.0.1:' + (http || vite.httpServer).address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--enable-unsafe-swiftshader'] });
  page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.setViewport({ width: 1200, height: 780 });
  page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin === base && /^\/(?:js\/school\/|assets\/(?:hub|view|games)-[^/]+\.(?:js|css)$)/.test(url.pathname)) {
      schoolRequests.push(url.pathname);
    }
    if (url.origin === base && /\/postcard-(?:view|art)[.-]/.test(url.pathname)) {
      postcardRequests.push(url.pathname);
    }
    if (url.origin === base && url.pathname.startsWith('/api/')) {
      void request.respond({ status: 200, contentType: 'application/json', body: '[]' });
    } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) {
      void request.continue();
    } else { void request.abort(); }
  });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
    localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
      onlineScores: false, quality: 'low', fixedCamera: true, musicVolume: 0, effectsVolume: 0,
    }));
  });
  const key = code => page.keyboard.press(code);
  const focus = selector => page.waitForFunction(s => document.activeElement.matches(s), {}, selector);
  const street = () => focus('#game-canvas');
  const tabTo = async selector => {
    for (let n = 0; n < 40; n++) {
      if (await page.evaluate(s => document.activeElement.matches(s), selector)) return;
      await key('Tab');
    }
    assert.fail('Unreachable using Tab: ' + selector);
  };
  const walk = async (code, here) => {
    await page.keyboard.down(code);
    try { await page.waitForFunction(here); } finally { await page.keyboard.up(code); }
  };
  const shuttle = async district => {
    await key('KeyM');
    await focus('#map-ferry-btn');
    for (let n = 0; n < 6; n++) {
      if (await page.evaluate(() => document.activeElement.dataset.shuttle) === district) break;
      await key('ArrowRight');
    }
    assert.equal(await page.evaluate(() => document.activeElement.dataset.shuttle), district);
    await key('Enter');
    await street();
  };
  const score = () => page.evaluate(() => window.__dg.state.score);
  const prompt = () => page.$eval('#interact-prompt', el => el.innerText);
  const active = () => page.evaluate(() => document.activeElement.id);
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await focus('#player-name');
  await page.keyboard.type('Teq');
  assert.equal(await page.$eval('#player-name', el => el.value), 'Teq');
  await tabTo('[data-session="teacher"]');
  await key('Enter');
  await tabTo('#start-btn');
  await key('Enter');
  await page.waitForFunction(() => window.__dg?.state.phase === 'play', { timeout: 90000 });
  await street();
  assert.equal(await page.evaluate(() => window.__dg.state.sessionMode), 'teacher');
  const initial = await score();
  for (const code of ['Enter', 'KeyE', 'KeyT', 'KeyQ']) await key(code);
  assert.equal(await score(), initial);
  assert.equal(await active(), 'game-canvas');
  await key('KeyM');
  await focus('#map-ferry-btn');
  await key('Escape');
  await street();
  console.log('PASS keyboard-only start, editor, no-target actions and map cancel');

  await walk('ArrowDown', () => window.__dg.girl.position.z <= -19.5);
  await walk('ArrowRight', () => window.__dg.state.nearDog);
  await key('KeyT');
  assert.equal(await page.evaluate(() => window.__dg.dogFollowing), false);
  await key('KeyE');
  assert.equal(await page.evaluate(() => window.__dg.dogFollowing), true);
  console.log('PASS T does not activate pets, E adopts');

  await shuttle('mk');
  await walk('ArrowRight', () => window.__dg.girl.position.x <= -10);
  await walk('ArrowDown', () => window.__dg.state.nearNpc);
  assert.match(await prompt(), /T \/ Enter.*Talk/);
  await key('Escape');
  await page.waitForFunction(() => window.__dg.state.phase === 'paused');
  await key('KeyT');
  await key('Escape');
  await street();
  await key('KeyE');
  assert.equal(await page.evaluate(() => window.__dg.npcs[0].talked), false);
  const beforeChat = await score();
  await page.keyboard.down('KeyT');
  await page.keyboard.down('KeyT');
  await page.keyboard.up('KeyT');
  assert.equal(await page.evaluate(() => window.__dg.npcs[0].talked), true);
  assert.equal(await score(), beforeChat + 20);
  await key('Enter');
  assert.equal(await score(), beforeChat + 20);
  assert.equal(await active(), 'game-canvas');
  console.log('PASS T and Enter chat; E and paused T ignored; one-time +20');

  await shuttle('ymt');
  await page.waitForFunction(() => window.__dg.state.nearChest);
  assert.match(await prompt(), /E \/ Enter.*Chest/);
  await key('KeyT');
  assert.equal(await page.evaluate(() => window.__dg.state.phase), 'play');
  await page.keyboard.down('Enter');
  const answer = '#quiz-answers button:enabled';
  await focus(answer);
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.equal(await page.$$eval(answer, all => all.length), 4);
  for (let index = 0; index < 3; index++) {
    await page.waitForFunction(i => window.__dg.quiz.index === i, {}, index);
    await focus(answer);
    await key('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.choiceIndex), '2');
    await key(index === 1 ? 'Digit3' : 'Enter');
  }
  await focus('#chest-continue-btn');
  await key('Enter');
  await street();
  await key('Enter');
  assert.equal(await page.evaluate(() => window.__dg.state.chestsOpened), 1);
  assert.equal(await page.evaluate(() => window.__dg.state.phase), 'play');
  console.log('PASS held Enter cannot answer, all 3 questions focus, one chest, resume');

  assert.equal(await page.evaluate(() => Boolean(window.__dg.state.wowChest)), false);
  await shuttle('dgjs');
  await walk('ArrowUp', () => window.__dg.girl.position.z > -71.5);
  await walk('ArrowLeft', () => window.__dg.girl.position.x >= 36.8);
  assert.match(await prompt(), /Handbells.*Next/);
  await key('KeyT');
  await focus('#minigame-screen button');
  await key('KeyT');
  await key('Escape');
  await street();
  assert.equal(await page.evaluate(() => window.__dg.npcs[6].talked), true);
  console.log('PASS handbell classmate with overlapping stand, minigame cancel and focus');

  await shuttle('dgjs');
  await walk('ArrowUp', () => window.__dg.state.nearGate);
  assert.match(await prompt(), /E \/ Enter.*School Tour/);
  const gateScore = await score();
  assert.deepEqual(schoolRequests, [], 'street play must not fetch the separate campus');
  await key('Enter');
  await page.waitForSelector('#school-screen:not(.hidden) [data-school-room="courtyard"]', { visible: true });
  await page.waitForFunction(() => document.querySelector('#school-screen .school-status')?.hidden === true);
  assert.ok(schoolRequests.some(path => /\/hub[.-]/.test(path)), 'campus opens on demand');
  await key('KeyT');
  await key('Escape');
  await street();
  assert.equal(await score(), gateScore);
  assert.equal(await page.evaluate(() => window.__dg.state.chestsOpened), 1);
  console.log('PASS school gate approach, Enter, Escape and focus restore without a street reward');

  await shuttle('dgjs');
  await walk('ArrowRight', () => window.__dg.girl.position.x <= 15);
  await page.waitForFunction(() => document.querySelector('#interact-prompt').innerText.includes('Next'));
  await key('KeyQ');
  await page.waitForFunction(() => window.__dg.state.nearMtr === 0);
  await key('KeyE');
  await focus('[data-mtr-dest]');
  await key('KeyT');
  assert.equal(await page.evaluate(() => window.__dg.npcs[3].talked), false);
  await key('Escape');
  await street();
  await key('KeyQ');
  await page.waitForFunction(() => window.__dg.state.nearNpc === window.__dg.npcs[3]);
  await key('Enter');
  assert.equal(await page.evaluate(() => window.__dg.npcs[3].talked), true);
  await key('KeyQ');
  await key('Enter');
  await focus('[data-mtr-dest]');
  await key('ArrowDown');
  await focus('[data-mtr-dest="3"]');
  await key('ArrowDown');
  await focus('[data-mtr-dest="1"]');
  await key('Enter');
  await focus('[data-mtr-skip]');
  await key('Escape');
  await street();
  assert.equal(await page.evaluate(() => Boolean(window.__dg.state.stamps.mtr)), false);
  await key('Enter');
  await focus('[data-mtr-dest]');
  await key('End');
  await focus('[data-mtr-dest="2"]');
  await key('Enter');
  await focus('[data-mtr-skip]');
  await key('Enter');
  await street();
  assert.ok(await page.evaluate(() => window.__dg.state.stamps.mtr && window.__dg.girl.position.z > 200));
  console.log('PASS Q selects Jordan MTR, chooser and ride cancel, skip to Central');

  await shuttle('tst');
  await walk('ArrowRight', () => window.__dg.girl.position.x <= -85);
  assert.match(await prompt(), /Chest.*Next/);
  await key('KeyQ');
  await page.waitForFunction(() => window.__dg.state.nearFerry === 0);
  await key('Enter');
  await focus('[data-ferry-skip]');
  await key('Enter');
  await street();
  assert.ok(await page.evaluate(() => window.__dg.state.stamps.ferry && window.__dg.girl.position.z > 200));
  assert.equal(await page.evaluate(() => window.__dg.state.chestsOpened), 1);
  console.log('PASS Q selects ferry instead of unopened pier chest, crossing and focus restore');

  await tabTo('#minigame-open-btn');
  await key('Enter');
  await focus('[data-game-id]');
  await tabTo('[data-game-id="postcards"]');
  assert.deepEqual(postcardRequests, [], 'no postcard illustrations or views before opening their game');
  await key('Enter');
  await page.waitForSelector('#minigame-stage [data-postcard-choice]', { visible: true });
  await page.waitForFunction(() => document.querySelector('#minigame-stage img')?.naturalWidth > 0);
  assert.ok(postcardRequests.length > 0, 'postcard view loaded only after entering the game');
  await key('KeyT');
  await key('KeyE');
  await key('Escape');
  await focus('#minigame-open-btn');
  assert.deepEqual(errors, []);
  console.log('PASS postcard launch and native HUD button focus restored');
} catch (error) {
  if (page && !page.isClosed()) console.error(await page.evaluate(() => ({
    focus: document.activeElement.outerHTML.slice(0, 175), phase: window.__dg?.state.phase,
    pos: window.__dg?.girl?.position.toArray(), prompt: document.querySelector('#interact-prompt')?.innerText,
    visible: [...document.querySelectorAll('[role="dialog"]:not(.hidden)')].map(el => el.id),
  })));
  throw error;
} finally {
  await browser?.close();
  http?.close();
  await vite?.close();
}
