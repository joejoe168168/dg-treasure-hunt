import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { browserExecutable } from './browser-path.mjs';

const fixtures = [
  { width: 1366, height: 768 },
  { width: 320, height: 568, touch: true },
  { width: 390, height: 844, touch: true },
  { width: 844, height: 390, touch: true },
  { width: 768, height: 1024, touch: true },
];
const games = ['postcards', 'bells', 'snacks', 'ferry', 'detective', 'tram', 'dimsum'];
const tempRoot = await realpath(os.tmpdir());
const temp = await realpath(await mkdtemp(path.join(tempRoot, 'dg-arcade-view-')));
assert.equal(path.dirname(temp), tempRoot);
assert.ok(path.basename(temp).startsWith('dg-arcade-view-'));
let server, http, browser;
const errors = [];

const boxes = [
  '.hk-tile', '.hk-action', '.minigame-choice-card', '.snack-canvas', '.bell-btn', '.mg-song-pill',
  '.snack-pad-btn', '[data-arcade-start]', '[data-arcade-target]', '[data-postcard-choice]',
].join(',');
const within = (a, b) => a?.width > 0 && a.x >= b.x - 2 && a.y >= b.y - 2 &&
  a.right <= b.right + 2 && a.bottom <= b.bottom + 2;

async function appLayout(page) {
  return page.evaluate(boxes => {
    const panel = document.querySelector('.arcade-content');
    const stage = document.getElementById('minigame-stage');
    const card = document.querySelector('.minigame-card');
    const box = e => {
      if (!e || !e.getClientRects().length) return null;
      const { x, y, right, bottom, width, height } = e.getBoundingClientRect();
      return { x, y, right, bottom, width, height };
    };
    const controls = [...stage.querySelectorAll(boxes)].map(e => ({ name: e.className, ...box(e) })).filter(b => b.width);
    const panelBox = box(panel);
    const canvas = stage.querySelector('canvas');
    const largestBell = [...stage.querySelectorAll('.bell-btn')].reduce((smallest, key) => {
      return Math.min(smallest, key.getBoundingClientRect().width);
    }, Infinity);
    return {
      card: box(card), panel: panelBox, close: box(document.getElementById('minigame-close-btn')),
      viewport: { x: 0, y: 0, right: innerWidth, bottom: innerHeight },
      horizontalOverflow: panel.scrollWidth - panel.clientWidth,
      offside: controls.filter(b => b.x < panelBox.x - 2 || b.right > panelBox.right + 2),
      canvas: box(canvas),
      canvasAspectError: canvas ? Math.abs((canvas.clientWidth / canvas.clientHeight) / (canvas.width / canvas.height) - 1) : 0,
      smallestBell: largestBell,
      pads: [...stage.querySelectorAll('.bell-btn, .snack-pad-btn')].map(box).filter(Boolean),
    };
  }, boxes);
}

function verifyLayout(layout, label) {
  assert.ok(within(layout.card, layout.viewport), `${label}: card fits ${JSON.stringify(layout.card)}`);
  assert.ok(within(layout.close, layout.viewport) && layout.close.height >= 43, `${label}: exit stays in view`);
  assert.ok(layout.horizontalOverflow <= 2, `${label}: ${layout.horizontalOverflow}px horizontal overflow`);
  assert.deepEqual(layout.offside, [], `${label}: tools/menu went past scroll panel edge`);
  assert.ok(layout.canvasAspectError < .045, `${label}: camera/pixel art stretches (${layout.canvasAspectError})`);
  if (layout.smallestBell != null) assert.ok(layout.smallestBell >= 37, `${label}: bell pads too narrow`);
}

try {
  // Keep Vite's client socket on this test's ephemeral loopback port, never on shared 24678.
  http = createHttpServer();
  server = await createServer({
    root: process.cwd(), cacheDir: path.join(temp, 'vite'), logLevel: 'error',
    server: { middlewareMode: true, hmr: { server: http }, watch: null },
  });
  http.on('request', server.middlewares);
  await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${http.address().port}`;
  browser = await puppeteer.launch({
    headless: true, executablePath: browserExecutable(),
    args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--disable-background-networking', '--no-first-run'],
  });

  for (const { width, height, touch } of fixtures) {
    const label = `${width}x${height}`;
    const page = await browser.newPage();
    if (touch) await page.emulate({
      name: 'Arcade touch fixture',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      viewport: { width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: width > height },
    });
    else await page.setViewport({ width, height });
    page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
    await page.setRequestInterception(true);
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.origin !== base && !['data:', 'blob:'].includes(url.protocol)) return request.abort();
      if (url.pathname.startsWith('/api/')) return request.respond({ contentType: 'application/json', body: '{"scores":[]}' });
      return request.continue();
    });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, reducedMotion: true, musicVolume: 0, effectsVolume: 0,
      }));
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
    });

    const press = selector => touch ? page.tap(selector) : page.click(selector);
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__dg?.state, { timeout: 60000 });
    await page.type('#player-name', 'PaperKite');
    await press('#start-btn');
    await page.waitForFunction(() => window.__dg.state.phase === 'play');
    await page.evaluate(() => {
      const renderer = window.__dg.renderer;
      const render = renderer.render;
      window.__worldDrawAudit = 0;
      renderer.render = function (...args) {
        window.__worldDrawAudit++;
        return render.apply(this, args);
      };
    });
    await page.waitForFunction(() => window.__worldDrawAudit > 0);
    await press('#minigame-open-btn');
    await page.waitForFunction(() => document.getElementById('minigame-screen').contains(document.activeElement));
    assert.ok(await page.$eval('#hud', e => e.inert), `${label}: modal blocks world controls`);
    assert.equal(await page.$$eval('.minigame-choice-card', cards => cards.length), games.length);
    verifyLayout(await appLayout(page), `${label} lobby`);
    await page.evaluate(() => { window.__worldDrawAudit = 0; });

    for (const game of games) {
      const gameLabel = `${label} ${game}`;
      if (!touch) {
        await page.focus(`[data-game-id="${game}"]`);
        await page.keyboard.press('Enter');
      } else await press(`[data-game-id="${game}"]`);
      await page.waitForFunction(() => document.getElementById('minigame-stage').contains(document.activeElement));
      const initial = await appLayout(page);
      verifyLayout(initial, gameLabel);
      if (game === 'bells') {
        const handbells = await page.$$eval('[data-bell-lane]', keys =>
          keys.map(key => ({ lane: Number(key.dataset.bellLane), width: key.offsetWidth, y: key.offsetTop })));
        assert.deepEqual(handbells.map(key => key.lane), [1, 2, 3, 4, 5, 6, 7]);
        assert.ok(handbells.every(key => key.width >= 44), gameLabel + ': seven comfortable touch targets');
        assert.equal(new Set(handbells.map(key => key.y)).size, 1, 'Seven keys must stay under their lanes');
        const aligned = await page.evaluate(() => {
          const canvas = document.querySelector('.rhythm-canvas').getBoundingClientRect();
          return [...document.querySelectorAll('.bell-btn kbd')].every((key, i) => {
            const rect = key.getBoundingClientRect();
            return key.textContent === String(i + 1) &&
              Math.abs(rect.x + rect.width / 2 - (canvas.x + canvas.width * (i + .5) / 7)) < 1;
          });
        });
        assert.ok(aligned, gameLabel + ': digits are centred beneath the corresponding tubes');
        assert.ok(await page.$eval('.bell-next-note', cue => cue.getClientRects().length > 0 && cue.textContent.trim().length > 0));
      }

      if (game === 'tram' || game === 'dimsum') {
        const targets = await page.$$eval('.hk-tile, .hk-action', buttons => buttons.map(button => {
          const { x, y, width, height, right, bottom } = button.getBoundingClientRect();
          return { x, y, width, height, right, bottom };
        }));
        assert.ok(targets.length >= 4);
        for (const target of targets) {
          assert.ok(target.width >= 44 && target.height >= 44, gameLabel + ': puzzle targets >=44px');
          assert.ok(within(target, initial.panel), gameLabel + ': puzzle buttons are visible ' + JSON.stringify({ target, panel: initial.panel }));
        }
        await press('.hk-tile');
      } else if (game === 'postcards') {
        await page.waitForSelector('[data-postcard-choice]');
        await press('[data-postcard-action="hint"]');
        assert.ok(await page.$eval('#minigame-stage [role="status"]', x => x.textContent.length > 2));
      } else {
        if (await page.$('[data-arcade-start]')) await press('[data-arcade-start]');
        // Check the play surface once the real stage is live, without bypassing the menu entry.
        await page.waitForSelector('#minigame-stage canvas');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        const live = await appLayout(page);
        verifyLayout(live, gameLabel + ' active');
        assert.ok(within(live.canvas, live.panel), `${gameLabel}: active canvas clipped ${JSON.stringify({ canvas: live.canvas, panel: live.panel })}`);
        if (touch) for (const pad of live.pads) {
          assert.ok(within(pad, live.panel) && pad.height >= 43, `${gameLabel}: touch pad clips or is too small ${JSON.stringify({ pad, panel: live.panel })}`);
        }
      }

      await press('.mg-back-btn');
      await page.waitForFunction(game => document.activeElement?.dataset.gameId === game, {}, game);
    }
    assert.equal(await page.evaluate(() => window.__worldDrawAudit), 0, `${label}: no covered WebGL frames`);
    if (touch) {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const exitHit = await page.$eval('#minigame-close-btn', btn => {
        const rect = btn.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return btn.contains(hit) ? null : hit?.outerHTML.slice(0, 180);
      });
      assert.equal(exitHit, null, label + ': exit button must be hit-testable above scrolling content');
      await press('#minigame-close-btn');
    } else await page.keyboard.press('Escape');
    await page.waitForSelector('#minigame-screen', { hidden: true, timeout: 7000 }).catch(error => {
      throw new Error(label + ': actual exit action did not close the arcade', { cause: error });
    });
    await page.waitForFunction(() => window.__worldDrawAudit > 0);
    if (!touch) assert.equal(await page.evaluate(() => document.activeElement.id), 'minigame-open-btn');
    await page.close();
    console.log(`${label}: arcade lobby + all seven games, focus and no background 3D draws`);
  }
  assert.deepEqual(errors, []);
  console.log('Arcade viewport audit passed (35 games across five browser profiles).');
} finally {
  await browser?.close();
  await server?.close();
  if (http?.listening) await new Promise(resolve => http.close(resolve));
  await rm(temp, { recursive: true, force: true });
}
