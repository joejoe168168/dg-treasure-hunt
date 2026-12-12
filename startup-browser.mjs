// Exercise the production entry point, not an isolated menu mock.
// Run after npm run build. --baseline [outDir] measures an old build without requiring the new contract.
// --menu-only: cold name and first paint. --all-places: 18 direct URLs, alternating desktop and touch.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { browserExecutable } from './browser-path.mjs';

const baseline = process.argv.includes('--baseline');
const outDir = process.argv.slice(2).find(arg => !arg.startsWith('--')) || 'dist';
const server = await preview({ configFile: false, build: { outDir }, logLevel: 'error',
  preview: { host: '127.0.0.1', port: 4398, open: false } });
const base = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
const errors = [];
try {
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--enable-unsafe-swiftshader'] });
  async function open(touch, {
    failOnce = false, blocked = false, inspect = '', profile = false, noGPU = false, deferModels = false,
  } = {}) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    await page.setViewport({ width: touch ? 390 : 1280, height: touch ? 844 : 800,
      isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
    if (!failOnce && !noGPU) page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text().slice(0, 160)); });
    await page.setRequestInterception(true);
    let glbRequests = 0, roomRequests = 0, visits = 0;
    const models = [];
    page.on('request', req => {
      const url = new URL(req.url());
      if (req.isNavigationRequest()) visits++;
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        if (url.pathname === '/api/room') roomRequests++;
        void req.respond({ status: 200, contentType: 'application/json', body: url.pathname === '/api/room'
          ? '{"players":[],"events":[]}' : '[]' });
      } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) {
        if (url.pathname.endsWith('.glb')) {
          glbRequests++;
          if (deferModels) { models.push(req); return; }
        }
        // Block both Vite's modulepreload and the import itself on visit 1.
        if (failOnce && visits === 1 && url.pathname.includes('three-core')) {
          void req.abort();
        } else void req.continue();
      } else void req.abort();
    });
    const cdp = await page.createCDPSession();
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    if (profile) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40,
      downloadThroughput: 1_000_000, uploadThroughput: 500_000 });
    if (profile) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 3 });
    await page.evaluateOnNewDocument(({ blocked, profile, noGPU }) => {
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, language: 'en', musicVolume: 0, effectsVolume: 0,
      }));
      if (blocked) {
        Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('Storage unavailable'); };
      }
      const probe = window.bootProbe = { webgl: 0, stages: [], long: [], starts: 0 };
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (type.includes('webgl')) {
          probe.webgl++;
          if (noGPU) return null;
        }
        return getContext.call(this, type, ...args);
      };
      new PerformanceObserver(list => probe.long.push(...list.getEntries()
        .map(e => [Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
      document.addEventListener('DOMContentLoaded', () => {
        const name = document.querySelector('#player-name'), start = document.querySelector('#start-btn');
        // Equivalent to a valid name being typed as soon as the UI is available.
        if (profile) name.value = 'Explorer';
        name.dispatchEvent(new Event('input', { bubbles: true }));
        if (!start.disabled && name.getClientRects().length) probe.nameReady = Math.round(performance.now());
        const progress = document.getElementById('startup-progress');
        if (progress) new MutationObserver(() => {
          probe.stages.push([progress.value, Math.round(performance.now())]);
        }).observe(progress, { attributes: true, attributeFilter: ['value'] });
        start.addEventListener('click', () => {
          probe.clicked = Math.round(performance.now());
          probe.starts++;
        }, true);
      });
    }, { blocked, profile, noGPU });
    await page.goto(base + inspect, { waitUntil: 'domcontentloaded' });
    const releaseModels = async () => {
      deferModels = false;
      assert.ok(models.length > 0);
      await Promise.all(models.map(req => req.continue()));
      await page.waitForNetworkIdle();
    };
    return { context, page, glbs: () => glbRequests, rooms: () => roomRequests, releaseModels };
  }
  async function play(touch) {
    const { context, page, glbs } = await open(touch, { profile: true });
    await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length);
    const info = await page.evaluate(() => ({
      ready: window.bootProbe.nameReady, preStartGL: window.bootProbe.webgl,
      fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
      jsBytes: performance.getEntriesByType('resource').filter(e => e.name.endsWith('.js'))
        .reduce((sum, e) => sum + e.decodedBodySize, 0),
    }));
    assert.ok(info.ready, 'Name input should activate the button by DOM ready');
    if (!baseline) {
      assert.equal(info.preStartGL, 0);
      assert.ok(info.jsBytes < 70_000, 'Menu pulled in gameplay or other large JS');
      assert.equal(glbs(), 0);
    }
    if (process.argv.includes('--menu-only')) {
      console.log(JSON.stringify({ device: touch ? 'touch' : 'desktop', ...info, preStartGlbs: glbs() }));
      await context.close();
      return;
    }
    const press = selector => touch ? page.tap(selector) : page.click(selector);
    await press('[data-char="tall"]');
    await press('[data-time="sunset"]');
    await press('[data-session="explore"]');
    const preStartGlbs = glbs();
    if (touch) await press('#start-btn');
    else {
      await page.focus('#player-name');
      await page.keyboard.press('Enter');
    }
    if (!baseline) {
      const during = await page.evaluate(() => {
        const button = document.querySelector('#start-btn');
        button.click();
        const progress = document.querySelector('#startup-progress');
        return [button.disabled, progress.getAttribute('aria-busy'), progress.getClientRects().length > 0,
          document.querySelector('#startup-status').getAttribute('role'), window.__dg.state.startTime];
      });
      assert.deepEqual(during, [true, 'true', true, 'status', 0]);
    }
    await page.waitForFunction(() => window.__dg?.state?.phase === 'play' && window.__dg.renderer.info.render.frame > 0);
    const result = await page.evaluate(() => {
      const { nameReady, starts, clicked, stages, long } = window.bootProbe;
      const { characterVariant, timeMode, playerName, sessionMode } = window.__dg.state;
      return { starts, software: window.__dg.gpuCapabilities.software,
        longestAfterClick: Math.max(0, ...long.filter(([t]) => t >= clicked).map(([, duration]) => duration)),
        clickToFirstFrame: Math.round(performance.now() - clicked),
        longestBeforeName: Math.max(0, ...long.filter(([t]) => t < nameReady).map(([, duration]) => duration)),
        stages: stages.map(([n, t]) => [n, t - clicked]),
        selected: [characterVariant, timeMode, playerName, sessionMode] };
    });
    console.log(JSON.stringify({ device: touch ? 'touch' : 'desktop', ...info, preStartGlbs, ...result }));
    assert.deepEqual(result.selected, ['tall', 'sunset', 'Explorer', 'explore']);
    assert.equal(result.starts, 1);
    if (!baseline) {
      assert.equal(preStartGlbs, 0);
      assert.ok(result.stages.length >= 4);
      assert.ok(result.stages.every(([step], i) => step === i));
      assert.equal(result.stages.at(-1)[0], await page.$eval('#startup-progress', el => el.max));
    }
    await context.close();
  }
  async function recover() {
    const { context, page, rooms } = await open(false, { failOnce: true });
    await page.type('#player-name', '  River  ');
    await page.click('[data-char="petite"]');
    await page.click('[data-diff="hard"]');
    await page.click('[data-session="quick"]');
    await page.click('[data-time="night"]');
    await page.click('#mp-enable-check');
    await page.click('#mp-bots-check');
    await page.click('#start-btn');
    await page.waitForSelector('#startup-retry:not(.hidden)', { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.activeElement.id), 'startup-retry');
    assert.equal(rooms(), 0, 'Failed launch must not join a multiplayer room');
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.click('#startup-retry')]);
    assert.equal(await page.$eval('#player-name', el => el.value), 'River');
    assert.equal(await page.$eval('#mp-enable-check', el => el.checked), true);
    assert.equal(rooms(), 0, 'Reload must not auto-join a multiplayer room');
    assert.equal(await page.$eval('#start-btn', el => el.textContent), 'START TREASURE HUNT!');
    await page.click('#start-btn');
    await page.waitForFunction(() => window.__dg?.state.phase === 'play');
    const result = await page.evaluate(() => {
      const { state: s, multiplayer: mp, girl } = window.__dg;
      return [s.playerName, girl.userData.variant, s.difficulty, s.timeMode, s.sessionMode, s.chestGoal,
        s.sessionDeadline - s.startTime, mp.enabled, mp.botsEnabled];
    });
    assert.deepEqual(result, ['River', 'petite', 'hard', 'night', 'quick', 3, 600000, true, true]);
    await page.evaluate(() => { window.originalRenderer = window.__dg.renderer; window.__dg.showVictory(); });
    await page.click('#replay-btn');
    await page.click('#mp-enable-check');
    await page.click('[data-char="slender"]');
    await page.click('#start-btn');
    await page.waitForFunction(() => window.__dg.state.phase === 'play');
    assert.deepEqual(await page.evaluate(() => [window.originalRenderer === window.__dg.renderer,
      window.__dg.multiplayer.enabled, window.__dg.girl.userData.variant]), [true, false, 'slender']);
    await context.close();
    console.log('Passed: failed lazy import → reload → explicit room join, timer and soft replay.');
  }
  async function offlineStorage() {
    const { context, page, releaseModels, glbs } = await open(true, { blocked: true, deferModels: true });
    await page.type('#player-name', 'Rain');
    await page.tap('[data-char="curvy"]');
    await page.focus('#player-name');
    await page.keyboard.down('Control');
    await page.keyboard.press('Enter');
    await page.keyboard.up('Control');
    assert.equal(await page.evaluate(() => window.bootProbe.starts), 0);
    await page.tap('#start-btn');
    await page.waitForFunction(() => window.__dg?.state.phase === 'play');
    assert.deepEqual(await page.evaluate(() => [window.__dg.girl.userData.variant, window.__dg.state.playerName]),
      ['curvy', 'Rain']);
    const layout = () => page.evaluate(() => {
      const { world, interactions } = window.__dg;
      return { walls: world.colliders, map: world.minimapItems,
        entries: interactions.entries.map(entry => [entry.kind, entry.root.uuid]) };
    });
    const before = await layout();
    assert.equal(before.entries.length, 52);
    await releaseModels();
    assert.deepEqual(await layout(), before);
    await context.close();
    console.log('Passed: blocked storage, Ctrl+Enter, touch choice and stable map/collisions after', glbs(), 'delayed models.');
  }
  async function unavailableWebGL() {
    const { context, page } = await open(false, { noGPU: true });
    await page.type('#player-name', 'Cloud');
    await page.click('#start-btn');
    await page.waitForSelector('#startup-retry:not(.hidden)', { timeout: 15000 });
    assert.match(await page.$eval('#startup-status', el => el.textContent), /WebGL/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'startup-retry');
    assert.equal(await page.evaluate(() => window.__dg.state.startTime), 0);
    await context.close();
    console.log('Passed: unavailable WebGL still gives an editable menu and a recoverable error, no timer.');
  }
  // Every supported inspection URL starts without asking for a player name.
  const views = {
    dgjs: [34, 11, -86], ymt: [-36, 16, -108], central: [-12, 24, 212],
    clock: [-68, 24, 80], pier: [-86, 14, 90], space: [-16, 16, 84],
    peninsula: [-24, 18, 114], isquare: [10, 28, 6], k11: [90, 28, 68],
    cultural: [-48, 16, 86], heritage: [-24, 16, 110], mosque: [10, 16, 24],
    park: [-18, 12, 6], ocean: [-88, 14, 72], harbour: [-48, 22, 8],
    dog: [-11, 4, -27], chest: [-68, 4, 102], npc: [-38, 4, -15],
  };
  async function directLink(key, touch) {
    const { context, page, rooms } = await open(touch, { inspect: '/?inspect=' + key });
    await page.waitForFunction(() => window.__dg?.renderer && document.getElementById('start-screen').classList.contains('hidden'));
    const result = await page.evaluate(() => {
      const { camera, renderer, chests, world } = window.__dg;
      return [window.__camLock, ...camera.position.toArray(), !document.getElementById('hud').classList.contains('hidden'),
        renderer.info.render.frame > 0, chests.length, world.colliders.length > 0];
    });
    assert.deepEqual(result, [true, ...views[key], ['dog', 'chest', 'npc'].includes(key), true, 30, true], key);
    assert.equal(rooms(), 0);
    await context.close();
    console.log('Passed: direct ' + key + (touch ? ' on touch' : ' on desktop'));
  }
  if (process.argv.includes('--all-places')) {
    for (const [i, key] of Object.keys(views).entries()) await directLink(key, i % 2 === 1);
  } else {
    if (!process.argv.includes('--checks-only')) {
      await play(false);
      await play(true);
    }
    if (!baseline && !process.argv.includes('--profile-only') && !process.argv.includes('--menu-only')) {
      await recover();
      await offlineStorage();
      await unavailableWebGL();
      await directLink('dgjs', false);
      await directLink('chest', true);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
