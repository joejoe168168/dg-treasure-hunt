// Full local player flow (no real profiles, multiplayer, or remote score service).
// npm run test:postcards:browser; the Vite server and browser profile are isolated.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';
import { artifactPath } from './test-artifacts.mjs';

const errors = [];
let server, http, browser;
try {
  http = createHttpServer();
  server = await createServer({ cacheDir: 'node_modules/.cache/vite-postcards', logLevel: 'error',
    server: { middlewareMode: true, hmr: { server: http }, watch: null },
  });
  http.on('request',server.middlewares);
  await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + http.address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const anchors = [
    ['手鈴', 'dgjs'], ['柚子', 'fruit'], ['紅鸛', 'park'],
    ['紅磚塔', 'clock'], ['不用過海隧道', 'ferry'], ['扇子', 'junk'],
    ['叮叮', 'tram'], ['圓圈', 'wheel'], ['三角形', 'bank'],
  ];
  for (const [width,height,touch] of [[1024,768,false],[320,568,true],[844,390,true]]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(25000);
    page.on('pageerror', err => errors.push(err.message));
    await page.setViewport({ width, height, isMobile: touch, hasTouch: touch, isLandscape: width > height, deviceScaleFactor: 1 });
    let artRequested = false;
    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = new URL(req.url());
      if (url.pathname.endsWith('/postcard-art.js')) artRequested = true;
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
      } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) {
        void req.continue();
      } else { void req.abort(); }
    });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, quality: 'low', reducedMotion: true, musicVolume: 0, effectsVolume: 0,
      }));
    });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => Boolean(window.__dg?.state), { timeout: 90000 });
    // Desktop uses native keyboard activation; mobile uses actual CDP touch events.
    const press = async selector => {
      await page.waitForSelector(selector, { visible: true });
      if (touch) { await page.tap(selector); return; }
      await page.focus(selector);
      await page.keyboard.press('Enter');
    };
    const text = selector => page.$eval(selector, node => node.textContent.trim());
    const score = async () => Number((await text('#hud-score')).match(/\d+/)?.[0]);
    const imagesReady = async () => {
      await page.waitForFunction(() => {
        const imgs = [...document.querySelectorAll('.pc-trail img')];
        return imgs.length && imgs.every(img => img.complete && img.naturalWidth > 0 && img.alt);
      });
      assert.ok(await page.$eval('.arcade-content', n => n.scrollWidth <= n.clientWidth + 1));
    };
    const answer = async () => {
      await page.waitForSelector('[data-postcard-choice]');
      const clue = await text('#postcard-description');
      const pair = anchors.find(([snippet]) => clue.includes(snippet));
      assert.ok(pair, 'Unknown postcard: ' + clue);
      return pair[1];
    };
    const action = name => '[data-postcard-action="' + name + '"]';
    const menu = '[data-game-id="postcards"]';
    await page.type('#player-name', 'TrailTest');
    await press('#start-btn');
    await page.waitForSelector('#hud:not(.hidden)');
    const before = await score();
    await press('#minigame-open-btn');
    await press('[data-game-id="bells"]');
    await page.waitForSelector('canvas.rhythm-canvas');
    await press('[data-arcade-start]');
    await press('.mg-back-btn');
    // A previous bug left the rhythm frame loop overwriting the menu status.
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.match(await text('#minigame-status'), /Choose an arcade game/);
    if (!touch) assert.equal(await page.evaluate(() => document.activeElement?.dataset.gameId), 'bells');

    assert.equal(artRequested, false, 'no postcard artwork fetched before the trail');
    await press(menu);
    await page.waitForSelector('[data-postcard-choice]');
    await imagesReady();
    assert.equal(artRequested, true);
    assert.ok(await page.$$eval('[data-postcard-choice]', nodes => nodes.every(n => n.getBoundingClientRect().height >= 44)), 'generous touch targets');
    await press(action('hint'));
    assert.match(await text('#minigame-stage [role="status"]'), /💡/);
    const ids = [];
    for (let round = 0; round < 3; round++) {
      const id = await answer(); ids.push(id);
      const wrong = await page.$$eval('[data-postcard-choice]', (nodes, correct) =>
        nodes.map(n => n.dataset.postcardChoice).find(choice => choice !== correct), id);
      await press('[data-postcard-choice="' + wrong + '"]');
      assert.equal(await page.$eval('[data-postcard-choice="' + wrong + '"]', n => n.disabled), true);
      assert.match(await text('#minigame-stage [role="status"]'), /Try again/);
      await press('[data-postcard-choice="' + id + '"]');
      await imagesReady();
      assert.equal(await page.$$eval('.pc-stamp', nodes => nodes.length), 1);
      assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H3');
      assert.match(await text('#minigame-status'), new RegExp('Stamped: ' + (round + 1) + '/3'));
      assert.equal(await score(), before, 'no partial or duplicate rewards');
      await press(action('next'));
    }
    assert.equal(new Set(ids).size, 3);
    await page.waitForSelector(action('replay'));
    assert.match(await text('#minigame-status'), /\+60/);
    assert.equal(await score(), before + 60, 'completed trail updates the actual HUD once');
    await imagesReady();
    assert.equal(await page.$$eval('.pc-thumb', nodes => nodes.length), 3);
    for (const i of [1, 0, 2]) {
      await press('[data-index="' + i + '"].pc-thumb');
      await imagesReady();
      assert.equal(await page.$eval('.pc-thumb[aria-pressed="true"]', b => b.dataset.index), String(i));
      assert.equal(await page.$eval('.pc-reveal img', img => img.alt), await text('#postcard-description'));
      assert.equal(await score(), before + 60, 'inspecting stamps never repeats the reward');
    }
    if (process.argv.includes('--shots')) await (await page.$('.minigame-card')).screenshot({ path: artifactPath('postcard-album-' + width + '.png') });
    await press(action('replay'));
    assert.notEqual(await answer(), ids[0], 'new trail does not repeat the previous first clue');
    await page.$eval('.pc-detail img', img => img.dispatchEvent(new Event('error')));
    assert.ok(await page.$('.pc-missing'));
    await press(action('hint'));
    await press('.mg-back-btn');
    assert.equal(await score(), before + 60, 'leaving an unfinished trail never pays out');
    await press(menu);
    await press('#minigame-close-btn');
    await page.waitForSelector('#minigame-screen.hidden');
    assert.equal(await score(), before + 60);
    await page.close();
    console.log((width + 'x' + height + (touch ? ' touch' : ' keyboard')) + ': launch, menu teardown, hints/retry, 3 stamps, +60 HUD reward, replay and cancel passed');
  }
  assert.deepEqual(errors, [], 'uncaught page errors');
} finally {
  try { await browser?.close(); } finally {
    await server?.close();
    if (http?.listening) await new Promise(resolve => http.close(resolve));
  }
}
