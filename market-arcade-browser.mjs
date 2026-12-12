// Real start screen → HUD → mini-game cards, no saved profile or external traffic.
// Optional: node market-arcade-browser.mjs --shots
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';
import { artifactPath } from './test-artifacts.mjs';

const errors = [];
let server, http, browser;
try {
  // Keep Vite's client socket on this test's ephemeral loopback port, never on shared 24678.
  http = createHttpServer();
  server = await createServer({ cacheDir: 'node_modules/.cache/vite-market', logLevel: 'error',
    server: { middlewareMode: true, hmr: { server: http }, watch: null },
  });
  http.on('request', server.middlewares);
  await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + http.address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  for (const [width, height, touch] of [[1280, 800, false], [320, 568, true], [844, 390, true]]) {
    const page = await browser.newPage();
    const label = width + 'x' + height;
    page.on('pageerror', err => errors.push(label + ': ' + err.message));
    page.setDefaultTimeout(30000);
    await page.setViewport({ width, height, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, isLandscape: width > height });
    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = new URL(req.url());
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
      } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) void req.continue();
      else void req.abort();
    });
    await page.evaluateOnNewDocument(reducedMotion => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, quality: 'low', reducedMotion, musicVolume: 0, effectsVolume: 0,
      }));
    }, touch);
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.__dg?.state, { timeout: 90000 });
    const press = async selector => {
      await page.waitForSelector(selector, { visible: true });
      if (touch) return page.tap(selector);
      await page.focus(selector);
      await page.keyboard.press('Enter');
    };
    const shot = async name => {
      if (process.argv.includes('--shots')) await page.screenshot({ path: artifactPath('arcade-' + label + '-' + name + '.png') });
    };
    const text = selector => page.$eval(selector, el => el.textContent);
    const score = async () => Number((await text('#hud-score')).match(/\d+/)?.[0]);
    const tile = i => '[data-hk-key="' + i + '"]';
    const turn = i => touch ? press(tile(i)) : page.keyboard.press(String(i));
    await page.type('#player-name', 'DingDing');
    await press('#start-btn');
    await page.waitForFunction(() => window.__dg.state.phase === 'play');
    await press('#minigame-open-btn');
    const before = await score();
    const tram = '[data-game-id="tram"]', tea = '[data-game-id="dimsum"]';
    await press(tram);
    const start = () => page.$eval('.hk-tile', n => n.dataset.hkKey);
    const first = await start();
    if (!touch) {
      await page.keyboard.down(first);
      await page.keyboard.down(first);
      await page.keyboard.up(first);
      assert.match(await text('#minigame-status'), /Turns 1$/);
    }
    for (const stop of ['Sheung Wan', 'Central', 'Admiralty']) {
      assert.ok((await text('.hk-puzzle-title')).includes(stop));
      let steps = 0;
      while (await page.$('[data-tram-action="hint"]')) {
        assert.ok(++steps < 30, 'can reach the stop with visible instructions');
        await press('.hk-action');
        const id = await page.$eval('.hk-suggested', el => el.dataset.hkKey);
        if (steps === 1 && stop === 'Admiralty') await shot('tram');
        if (!touch && steps === 1) await page.click(tile(id));
        else await turn(id);
      }
      assert.ok(await page.$('.hk-journey'));
      if (touch) assert.equal(await page.$('.hk-journey animateMotion'), null, 'reduced motion');
      assert.equal(await score(), before, 'no partial payment');
      await press('.hk-action');
    }
    assert.equal(await score(), before + 120);
    await press('[data-arcade-replay]');
    assert.notEqual(await start(), first);
    await press('.mg-back-btn');
    await page.keyboard.press(first);
    assert.match(await text('#minigame-status'), /Choose an arcade game/);
    assert.equal(await score(), before + 120, 'no post-cancel reward');

    await press(tea);
    const seen = new Map();
    for (let i = 1; i <= 8; i++) {
      assert.equal(await page.$eval(tile(i), b => b.dataset.state), 'closed');
      await turn(i);
      if (i === 1) {
        await turn(i);
        assert.match(await text('#minigame-status'), /Turns 0$/, 'a single basket is never a pair');
      }
      if (i === 2) await shot('dimsum');
      if (await page.$('[data-arcade-result="dimsum"]')) break;
      const dish = await page.$eval(tile(i), b => b.getAttribute('aria-label').split(' · ')[1]);
      if (!seen.has(dish)) seen.set(dish, []);
      seen.get(dish).push(i);
    }
    for (const pair of seen.values()) {
      if (await page.$('[data-arcade-result="dimsum"]')) break;
      if (await page.$eval(tile(pair[0]), b => b.dataset.state === 'matched')) continue;
      assert.equal(pair.length, 2);
      assert.equal(await score(), before + 120);
      for (const i of pair) await turn(i);
    }
    await page.waitForSelector('[data-arcade-result="dimsum"]');
    const pts = Number((await text('#minigame-status')).match(/\+(\d+) points/)?.[1]);
    assert.ok(pts >= 80 && pts <= 100);
    assert.equal(await score(), before + 120 + pts);
    await press('[data-arcade-replay]');
    await turn(3);
    if (touch) await press('#minigame-close-btn');
    else await page.keyboard.press('Escape');
    await page.waitForSelector('#minigame-screen.hidden');
    await page.keyboard.press('4');
    assert.equal(await score(), before + 120 + pts);
    assert.equal(await page.$$eval('[data-state="open"]', cards => cards.length), 1, 'no leaked input');
    await page.close();
    console.log(label + ': solved three tram routes (+120) and all four dim sum pairs (+' + pts + '), replay and exit OK');
  }
  assert.deepEqual(errors, []);
} finally {
  try { await browser?.close(); } finally {
    await server?.close();
    if (http?.listening) await new Promise(resolve => http.close(resolve));
  }
}
