import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { browserExecutable } from './browser-path.mjs';
import { drawingPixelRatio } from './js/app/viewport.js';
import { InputController, INPUT_ACTIONS } from './js/systems/input-controller.js';

const medium = { name: 'medium', pixelRatio: 2 };
const high = { name: 'high', pixelRatio: 2 };
const pixels = (w, h, dpr) => w * h * dpr ** 2;
assert.equal(drawingPixelRatio(390, 844, 3, medium, { touch: true }), 2);
assert.ok(pixels(768, 1024, drawingPixelRatio(768, 1024, 2, medium, { touch: true })) <= 2_000_001);
assert.ok(pixels(3840, 2160, drawingPixelRatio(3840, 2160, 2, high)) <= 5_000_001);
assert.ok(pixels(1920, 1080, drawingPixelRatio(1920, 1080, 2, high, { software: true })) <= 950_001);

// Exercise default-prevention and ownership without relying on browser timing.
const eventWindow = new EventTarget(), eventDocument = new EventTarget();
const actions = [];
const input = new InputController({ eventWindow, eventDocument, canAction: () => true, onAction: action => actions.push(action) });
function key(type, code, extra = {}) {
  const event = Object.assign(new Event(type, { cancelable: true }), { code }, extra);
  eventWindow.dispatchEvent(event);
  return event;
}
assert.equal(key('keydown', 'ArrowUp', { isComposing: true }).defaultPrevented, false);
assert.equal(key('keydown', 'ArrowUp', { ctrlKey: true }).defaultPrevented, false);
assert.equal(key('keydown', 'ArrowUp').defaultPrevented, true);
assert.equal(input.movement().z, 1);
eventWindow.dispatchEvent(new Event('blur'));
assert.equal(input.movement().z, 0);
key('keydown', 'Escape');
key('keydown', 'Escape', { repeat: true });
assert.deepEqual(actions, [INPUT_ACTIONS.pause]);

const tempRoot = await realpath(os.tmpdir());
const dir = await realpath(await mkdtemp(path.join(tempRoot, 'dg-controls-')));
assert.equal(path.dirname(dir), tempRoot);
assert.ok(path.basename(dir).startsWith('dg-controls-'));
let server, browser;
const failures = [];
try {
  server = await createServer({
    root: process.cwd(),
    cacheDir: path.join(dir, 'vite'),
    server: { host: '127.0.0.1', port: Number(process.env.DG_TEST_PORT || 0), hmr: false, strictPort: true },
    logLevel: 'error',
  });
  await server.listen();
  const { port } = server.httpServer.address();
  const base = `http://127.0.0.1:${port}`;
  browser = await puppeteer.launch({
    executablePath: browserExecutable(), headless: true,
    args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--disable-background-networking', '--no-first-run'],
  });

  async function open({ width, height, touch = false, dpr = 1 }) {
    const page = await browser.newPage();
    if (touch) await page.emulate({
      name: 'Synthetic touch device',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      viewport: { width, height, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, isLandscape: width > height },
    });
    else await page.setViewport({ width, height, deviceScaleFactor: dpr });
    page.on('pageerror', error => failures.push(`${width}x${height}: ${error.message}`));
    await page.setRequestInterception(true);
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.origin !== base && !['data:', 'blob:'].includes(url.protocol)) return request.abort();
      if (url.pathname.startsWith('/api/')) {
        return request.respond({ status: 200, contentType: 'application/json', body: '{"scores":[]}' });
      }
      return request.continue();
    });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({ onlineScores: false }));
    });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__dg?.state, { timeout: 60000 });
    await page.waitForFunction(() => document.activeElement !== document.body, { timeout: 8000 }).catch(() => {});
    const focus = await page.evaluate(() => ({
      active: document.activeElement?.id, tag: document.activeElement?.tagName, body: document.body.className,
      maxTouchPoints: navigator.maxTouchPoints, eventBasedTouch: 'ontouchstart' in window,
      dialogInert: document.getElementById('start-screen').inert,
      hasFocus: document.hasFocus(), visibility: document.visibilityState,
    }));
    assert.equal(focus.active, touch ? 'start-screen' : 'player-name', `${width}x${height} initial focus: ${JSON.stringify(focus)}; ${failures.join('; ')}`);
    console.log(`Opened ${width}x${height}`);
    return page;
  }

  async function start(page) {
    await page.type('#player-name', 'PaperKite');
    await page.click('#start-btn');
    await page.waitForFunction(() => window.__dg.state.phase === 'play');
  }

  const desktop = await open({ width: 1366, height: 768 });
  await start(desktop);
  await desktop.waitForFunction(() => document.activeElement?.id === 'game-canvas');
  await desktop.focus('#minimap-btn');
  await desktop.keyboard.press('Space');
  await desktop.waitForFunction(() => document.getElementById('map-screen').contains(document.activeElement));
  assert.ok(await desktop.$eval('#hud', hud => hud.inert), 'map puts gameplay UI out of the tab order');
  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => document.activeElement?.id === 'minimap-btn');
  await desktop.keyboard.down('m');
  await desktop.keyboard.down('m');
  await desktop.keyboard.up('m');
  await desktop.waitForSelector('#map-screen:not(.hidden)');
  await desktop.keyboard.press('Escape');
  await desktop.waitForSelector('#map-screen', { hidden: true });

  await desktop.focus('#game-canvas');
  const startPos = await desktop.evaluate(() => window.__dg.girl.position.toArray());
  await desktop.keyboard.down('w');
  await desktop.waitForFunction(([x, , z]) => Math.hypot(window.__dg.girl.position.x - x, window.__dg.girl.position.z - z) > .15, {}, startPos);
  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => window.__dg.state.phase === 'paused');
  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => window.__dg.state.phase === 'play');
  const resumedPos = await desktop.evaluate(() => window.__dg.girl.position.toArray());
  await desktop.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.deepEqual(await desktop.evaluate(() => window.__dg.girl.position.toArray()), resumedPos, 'held move is cleared across pause');
  await desktop.keyboard.up('w');
  await desktop.mouse.move(650, 415);
  await desktop.mouse.down({ button: 'right' });
  await desktop.mouse.move(790, 448, { steps: 5 });
  await desktop.mouse.up({ button: 'right' });
  assert.ok(await desktop.evaluate(() => Math.abs(window.__dg.cameraOrbit.yaw) > .15 && !window.__dg.cameraOrbit.dragging));
  const initialAspect = await desktop.evaluate(() => window.__dg.camera.aspect);
  await desktop.setViewport({ width: 1024, height: 640, deviceScaleFactor: 2 });
  await desktop.waitForFunction(prev => window.__dg.camera.aspect !== prev, {}, initialAspect);
  assert.ok(await desktop.evaluate(() => document.getElementById('game-canvas').width * document.getElementById('game-canvas').height < 5_000_001));
  await desktop.close();

  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024]]) {
    const page = await open({ width, height, touch: true, dpr: 2 });
    const startLayout = await page.evaluate(() => {
      const card = document.querySelector('.start-card');
      const row = document.getElementById('character-row');
      return {
        zoomable: !/user-scalable|maximum-scale/.test(document.querySelector('meta[name="viewport"]').content),
        panZoom: getComputedStyle(card).touchAction.includes('pan-y') && getComputedStyle(card).touchAction.includes('pinch-zoom'),
        overflow: card.scrollWidth - card.clientWidth,
        rowFits: row.scrollWidth <= row.clientWidth + 1,
      };
    });
    assert.ok(startLayout.zoomable && startLayout.panZoom && startLayout.overflow < 2 && startLayout.rowFits,
      `${width}x${height} start layout: ${JSON.stringify(startLayout)}`);
    await start(page);
    const layout = await page.evaluate(() => {
      const ids = ['hud-top-left', 'quest-banner', 'minimap-btn', 'objective-guide', 'keepsake',
        'cam-controls', 'tutorial-card', 'joystick-base'];
      const rects = ids.map(id => {
        const e = document.getElementById(id);
        const { x, y, width, height, right, bottom } = e.getBoundingClientRect();
        return { id, x, y, width, height, right, bottom };
      }).filter(r => r.width && r.height);
      const outside = rects.filter(r => r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1);
      const overlap = [];
      for (const [i, a] of rects.entries()) for (const b of rects.slice(i + 1)) {
        if (a.x < b.right - 2 && a.right > b.x + 2 && a.y < b.bottom - 2 && a.bottom > b.y + 2) overlap.push([a.id, b.id]);
      }
      return { outside, overlap, joystick: rects.some(r => r.id === 'joystick-base') };
    });
    assert.deepEqual(layout.outside, [], `${width}x${height} bounds`);
    assert.deepEqual(layout.overlap, [], `${width}x${height} HUD overlaps: ${JSON.stringify(layout.overlap)}`);
    assert.ok(layout.joystick, 'touch movement is visibly discoverable before contact');

    if (width === 390) {
      const client = await page.createCDPSession();
      const sendTouch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
      await page.evaluate(() => {
        const system = window.__dg.interactions;
        const activate = system.activate.bind(system);
        window.__dgAuditActivations = 0;
        system.activate = target => { window.__dgAuditActivations++; return activate(target); };
      });
      const thumb = { x: 50, y: height - 50, id: 1 };
      await sendTouch('touchStart', [thumb]);
      await sendTouch('touchCancel', []);
      await page.waitForFunction(() => !document.getElementById('joystick-zone').classList.contains('is-moving'));
      assert.equal(await page.evaluate(() => window.__dgAuditActivations), 0, 'cancelling a thumb tap never activates a world object');
      await sendTouch('touchStart', [thumb]);
      await sendTouch('touchEnd', []);
      assert.equal(await page.evaluate(() => window.__dgAuditActivations), 1, 'deliberate tap retains existing world interaction');

      const before = await page.evaluate(() => window.__dg.girl.position.toArray());
      const movedThumb = { ...thumb, y: thumb.y - 43 };
      await sendTouch('touchStart', [thumb]);
      await sendTouch('touchMove', [movedThumb]);
      await page.waitForFunction(([x, , z]) => Math.hypot(window.__dg.girl.position.x - x, window.__dg.girl.position.z - z) > .15, {}, before);

      const look = { x: 312, y: 475, id: 2 };
      const yaw = await page.evaluate(() => window.__dg.cameraOrbit.yaw);
      await sendTouch('touchStart', [movedThumb, look]);
      await sendTouch('touchMove', [movedThumb, { ...look, x: 239, y: 460 }]);
      await page.waitForFunction(y => Math.abs(window.__dg.cameraOrbit.yaw - y) > .1, { timeout: 6000 }, yaw);
      assert.ok(await page.$eval('#joystick-zone', el => el.classList.contains('is-moving')), 'second thumb does not steal movement ownership');
      await sendTouch('touchCancel', []);
      await page.waitForFunction(() => !document.getElementById('joystick-zone').classList.contains('is-moving'));
      assert.equal(await page.evaluate(() => window.__dgAuditActivations), 1, 'move and orbit do not trigger a tap');
      await client.detach();
    }

    // The joystick hit zone used to intercept the left and centre of the
    // prompt; on short phones the photo toast also covered the action.
    await page.evaluate(() => {
      document.getElementById('tutorial-skip').click();
      window.__dg.girl.position.set(34, 0, -72.2);
    });
    await page.waitForFunction(() => window.__dg.album.some(p => p.name.includes('DGJS')));
    await page.evaluate(() => window.__dg.girl.position.copy(window.__dg.world.dgjsGate.position));
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => window.__dg.state.nearGate);
    const hits = await page.evaluate(() => {
      const hit = (id, fraction) => {
        const target = document.getElementById(id);
        const r = target.getBoundingClientRect();
        return target.contains(document.elementFromPoint(r.left + r.width * fraction, r.top + r.height / 2));
      };
      const prompt = document.getElementById('interact-prompt').getBoundingClientRect();
      const toast = document.getElementById('toast').getBoundingClientRect();
      return {
        action: hit('action-btn', .5),
        prompt: [.15, .5, .85].every(f => hit('interact-prompt', f)),
        clear: toast.bottom <= prompt.top || toast.top >= prompt.bottom,
      };
    });
    assert.deepEqual(hits, { action: true, prompt: true, clear: true }, `${width}x${height} interaction targets`);

    if (width === 844) {
      await page.evaluate(() => window.__dg.openChest(window.__dg.chests[0]));
      await page.waitForSelector('#quiz-screen:not(.hidden)');
      const fits = await page.$eval('.quiz-card', card =>
        card.scrollHeight <= card.clientHeight + 2 && card.getBoundingClientRect().bottom <= innerHeight);
      assert.ok(fits, 'all four standard answers fit in short landscape');
    }
    if (width === 768) {
      await page.tap('#minimap');
      await page.waitForSelector('#map-screen:not(.hidden)');
      await page.tap('#map-close-btn');
      await page.waitForSelector('#map-screen', { hidden: true });
    }
    await page.close();
  }
  assert.deepEqual(failures, []);
  console.log('Controls audit passed: offline desktop plus five touch sizes, prompt hit areas, focus, input cancellation, concurrent thumb input, and draw caps.');
} finally {
  await browser?.close();
  await server?.close();
  await rm(dir, { recursive: true, force: true });
}
