// Exercise the actual game entry points. No debug teleports or game-state writes.
// Optional --production serves the last build; --shots saves local review images.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createServer, preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';
import { artifactPath } from './test-artifacts.mjs';

const production = process.argv.includes('--production');
const shots = process.argv.includes('--shots');
const stops = ['courtyard', 'garden', 'tree', 'roof', 'pool', 'court', 'hall'];
const choices = [3, 2, 1, 2, 1, 3, 2];
let vite, server, browser, page;
const errors = [];
try {
  if (production) {
    vite = await preview({ configFile: false, build: { outDir: 'dist' }, logLevel: 'error',
      preview: { host: '127.0.0.1', port: 0, open: false } });
  } else {
    vite = await createServer({ cacheDir: 'node_modules/.cache/vite-school-tour', logLevel: 'error',
      server: { middlewareMode: true, hmr: false, watch: null } });
    server = createHttpServer(vite.middlewares);
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  }
  const base = 'http://127.0.0.1:' + (server || vite.httpServer).address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--enable-unsafe-swiftshader'] });

  for (const touch of (process.argv.includes('--touch-only') ? [true] : [false, true])) {
    page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const resize = (width, height) => page.setViewport({ width, height, hasTouch: touch, isMobile: touch });
    if (touch) await resize(390, 844);
    else await resize(1200, 780);
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
    const schoolRequests = [];
    let holdHub = !touch, intercepted;
    await page.setRequestInterception(true);
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        void request.respond({ status: 200, contentType: 'application/json', body: '[]' });
      } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) {
        if (/\/school\/|\/(hub|view|games)-/.test(url.pathname)) schoolRequests.push(url.pathname);
        if (holdHub && /\/school\/hub\.js|\/hub-[^/]+\.js/.test(url.pathname)) {
          holdHub = false;
          intercepted = request;
          return;
        }
        void request.continue();
      } else { void request.abort(); }
    });
    await page.evaluateOnNewDocument(mobile => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, quality: 'low', reducedMotion: mobile, musicVolume: 0, effectsVolume: 0,
        language: 'bilingual',
      }));
    }, touch);
    const key = code => page.keyboard.press(code);
    const press = selector => touch ? page.tap(selector) : page.click(selector);
    const wait = selector => page.waitForSelector(selector, { visible: true });
    const twoFrames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const take = async label => {
      const width = page.viewport().width;
      if (shots) await page.screenshot({ path: artifactPath('school-' + label + '-' + width + '.png') });
    };
    const audit = async () => {
      const defects = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('#school-screen button:enabled')];
        return controls.filter(b => !b.closest('[inert]') && b.getClientRects().length > 0).filter(b => {
          const r = b.getBoundingClientRect();
          const center = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ||
            r.width < 40 || r.height < 40 || !b.contains(center);
        }).map(b => [b.outerHTML.slice(0, 90), JSON.stringify(b.getBoundingClientRect())]);
      });
      assert.deepEqual(defects, []);
    };
    const snapshot = () => page.evaluate(() => {
      const { girl, state, multiplayer } = window.__dg;
      return { p: girl.position.toArray(), yaw: girl.rotation.y, score: state.score, chests: state.chestsOpened,
        coins: state.coinsCollected, phase: state.phase, mode: state.sessionMode, online: multiplayer.enabled };
    });

    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await wait('#player-name');
    await page.type('#player-name', 'Tour');
    await wait('#start-btn:enabled');
    await press('[data-session="quick"]');
    await press('#start-btn');
    await page.waitForFunction(() => window.__dg?.state.phase === 'play', { timeout: 90000 });
    await wait('#hud:not(.hidden)');
    if (touch) await press('#map-open-btn');
    else await key('KeyM');
    await wait('[data-shuttle="dgjs"]');
    await press('[data-shuttle="dgjs"]');
    await page.waitForFunction(() => window.__dg.girl.position.x === 34);
    if (touch) {
      const { x, y } = await page.$eval('#joystick-base', el => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
      });
      await page.touchscreen.touchStart(x, y);
      await page.touchscreen.touchMove(x, y - 53);
      try { await page.waitForFunction(() => window.__dg.state.nearGate); }
      finally { await page.touchscreen.touchEnd(); }
    } else {
      await page.keyboard.down('ArrowUp');
      try { await page.waitForFunction(() => window.__dg.state.nearGate); }
      finally { await page.keyboard.up('ArrowUp'); }
    }
    await twoFrames();
    assert.deepEqual(schoolRequests, [], 'Campus resources were fetched before reaching the gate');
    if (!touch) {
      // A slow connection must not trap anyone in the loading screen.
      await key('Enter');
      await wait('#school-screen:not(.hidden) .secondary-btn');
      await key('Escape');
      await twoFrames();
      assert.equal(await page.evaluate(() => window.__dg.state.sessionPausedAt), 0);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'game-canvas');
      assert.ok(intercepted, 'expected to hold the lazy campus chunk');
      await intercepted.continue();
    }
    const remaining = await page.evaluate(() => window.__dg.state.sessionDeadline - performance.now());
    const ready = async id => {
      await wait('[data-school-room="' + id + '"]');
      await page.waitForFunction(() => document.querySelector('.school-status')?.hidden === true);
      await twoFrames();
    };
    if (touch) await press('#action-btn');
    else await key('Enter');
    await ready('courtyard');
    const start = await snapshot();
    if (!touch && process.argv.includes('--context-loss')) {
      // Exercise the real lost-context fallback in this isolated test tab.
      // This optional diagnostic needs browser support for WEBGL_lose_context.
      const supported = await page.evaluate(() => {
        const gl = window.__dg.renderer.getContext();
        const extension = gl.getExtension('WEBGL_lose_context');
        if (!extension) return false;
        window.restoreTestContext = () => extension.restoreContext();
        extension.loseContext();
        return true;
      });
      assert.ok(supported, 'Browser does not expose a context-loss test extension');
      await wait('.school-status');
      await press('[data-school-places]');
      await press('[data-stop="garden"]');
      await press('[data-school-activity="garden"]');
      await wait('[data-school-game-action="1"]');
      await key('Escape');
      await page.evaluate(() => window.restoreTestContext());
      await ready('garden');
      assert.deepEqual(await snapshot(), start);
      await key('Escape');
      await twoFrames();
      assert.equal(await page.evaluate(() => window.__dg.state.sessionPausedAt), 0);
      console.log('PASS 3D context loss → itinerary → activity → restore room → exit');
      break;
    }
    const lensState = () => page.$eval('[data-school-zoom]', b => b.getAttribute('aria-pressed'));
    const lensBefore = await lensState();
    await press('[data-school-zoom]');
    await twoFrames();
    assert.notEqual(await lensState(), lensBefore);
    await take('alt-lens');
    await press('[data-school-zoom]');
    await twoFrames();
    assert.equal(await lensState(), lensBefore);
    // Both pointing and steering are in the secondary room scene only.
    const center = await page.$eval('.school-field', el => {
      const r = el.getBoundingClientRect();
      return { x: Math.floor(r.x + r.width / 2), y: Math.floor(r.y + r.height * .69) };
    });
    if (touch) {
      await page.touchscreen.touchStart(center.x, center.y);
      await page.touchscreen.touchMove(center.x + 54, center.y);
      await twoFrames();
      await page.touchscreen.touchEnd();
    } else {
      await page.keyboard.down('ArrowRight');
      await twoFrames();
      await page.keyboard.up('ArrowRight');
      await page.mouse.click(center.x + 60, center.y);
    }
    assert.deepEqual(await snapshot(), start);
    assert.equal(start.mode, 'quick');
    assert.equal(await page.evaluate(() => document.querySelector('#game-canvas').inert), true);
    const pause = await page.evaluate(() => window.__dg.state.sessionPausedAt);
    assert.ok(pause > 0);
    console.log('PASS', touch ? 'touch' : 'desktop', 'menu → quick hunt → shuttle → walk → school gate; no early school modules');
    const testStops = async (all, width) => {
      for (let n = 0; n < stops.length; n++) {
        const id = stops[n];
        if (n > 0) {
          if (touch) await press('[data-school-next]');
          else await key('PageDown');
        }
        await ready(id);
        await take(id);
        await audit();
        assert.equal(await page.$$eval('[data-school-activity]', list => list.length), choices[n]);
        if (all) {
          if (touch) await press('.school-star');
          else await key('KeyG');
          await page.waitForFunction(() => document.querySelector('.school-progress').classList.contains('is-found'));
        }
        for (let choice = 1; choice <= (all ? choices[n] : 1); choice++) {
          if (touch) await press('.school-tray button:nth-child(' + choice + ')');
          else await key('Digit' + choice);
          await wait('[data-school-game-action="1"]');
          await twoFrames();
          if (id === 'tree' && all) {
            for (let note = 0; note < 6; note++) {
              if (touch) await press('[data-school-game-action="1"]');
              else await key('Digit1');
            }
            await wait('.sg-finished');
          }
          if (touch) await press('[data-school-game-exit]');
          else await key('Escape');
          await ready(id);
          assert.equal(await page.evaluate(() => document.activeElement.matches('[data-school-activity]')), true);
          assert.deepEqual(await snapshot(), start);
        }
        console.log('PASS', width, id, all ? choices[n] : 1, 'activities, movement lock and return');
      }
    };
    await testStops(true, page.viewport().width);
    assert.match(await page.$eval('.school-progress', el => el.textContent), /7 \/ 7/);
    await press('[data-school-places]');
    await wait('#school-places');
    await take('places');
    assert.match(await page.$eval('.school-passport', el => el.textContent), /completed: 1/);
    await press('[data-stop="courtyard"]');
    await ready('courtyard');
    if (touch) {
      await resize(844, 390);
      await twoFrames();
      await testStops(false, 844);
      await resize(320, 568);
      await press('[data-school-places]');
      await press('[data-stop="garden"]');
      await ready('garden');
      await audit();
      await take('garden');
    }
    assert.equal(await page.evaluate(() => window.__dg.state.sessionPausedAt), pause);
    assert.deepEqual(await snapshot(), start);
    if (touch) await press('[data-school-exit]');
    else await key('Escape');
    await page.waitForFunction(() => document.querySelector('#school-screen').classList.contains('hidden'));
    await twoFrames();
    const after = await page.evaluate(() => {
      const { state, input } = window.__dg;
      return { remaining: state.sessionDeadline - performance.now(), pause: state.sessionPausedAt,
        active: document.activeElement.id, held: input.keys.size, modalCount: document.querySelectorAll('[role=dialog]:not(.hidden)').length };
    });
    assert.equal(after.pause, 0);
    assert.equal(after.held, 0);
    assert.equal(after.modalCount, 0);
    assert.ok(Math.abs(remaining - after.remaining) < 1500, 'Quick hunt clock leaked: ' + JSON.stringify({ remaining, after }));
    if (!touch) assert.equal(after.active, 'game-canvas');
    const returned = await snapshot();
    assert.deepEqual(returned.p, start.p);
    assert.equal(returned.score, start.score);
    assert.equal(returned.chests, start.chests);
    if (touch) await press('#interact-prompt');
    else await key('KeyE');
    await ready('courtyard');
    assert.match(await page.$eval('.school-progress', el => el.textContent), /7 \/ 7/);
    await press('[data-school-exit]');
    await twoFrames();
    console.log('PASS same position, score, focus, inputs, clock and 7/7 stamps on re-entry');
    await page.close();
  }
  assert.deepEqual(errors, []);
} catch (error) {
  if (page && !page.isClosed()) {
    console.error(await page.evaluate(() => ({
      active: document.activeElement.id || document.activeElement.className,
      visible: [...document.querySelectorAll('[role=dialog]:not(.hidden)')].map(el => el.id),
      text: document.querySelector('#school-screen')?.innerText.slice(0, 300),
      prompt: document.querySelector('#interact-prompt')?.innerText,
      p: window.__dg?.girl.position.toArray(),
      zoomed: document.querySelector('[data-school-zoom]')?.getAttribute('aria-pressed'),
    })).catch(() => null));
    await page.screenshot({ path: artifactPath('school-error.png') }).catch(() => {});
  }
  throw error;
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await vite?.close();
}
