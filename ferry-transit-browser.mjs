import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { build, preview as serve } from 'vite';
import { browserExecutable } from './browser-path.mjs';

const screenshotDir = process.argv[2];
const screen = '#ferry-screen';
const shown = screen + ':not(.hidden)';
const skip = '[data-ferry-skip]';
const failures = [];
const temp = await mkdtemp(path.join(os.tmpdir(), 'dg-ferry-qa-'));
let http, browser, origin;
async function preview(page, name) {
  if (screenshotDir) {
    await mkdir(screenshotDir, { recursive: true });
    await page.screenshot({ path: path.join(screenshotDir, name + '.png') });
  }
}
async function open(viewport, { language = 'bilingual', reduced = false, quiet = false, osReduced = false } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ deviceScaleFactor: 1, ...viewport });
  if (osReduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument(({ language, reduced, quiet }) => {
    localStorage.setItem('dg-treasure-hunt-tutorial-v1', '1');
    localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
      language, reducedMotion: reduced, onlineScores: false, musicVolume: 0, effectsVolume: quiet ? 0 : .6, quality: 'low',
    }));
    window.testFoamVoices = [];
    const Native = window.AudioContext;
    if (Native) window.AudioContext = class extends Native {
      createBufferSource() {
        const source = super.createBufferSource();
        const data = { starts: 0, stops: 0 };
        const start = source.start.bind(source), stop = source.stop.bind(source);
        source.start = (...args) => { data.starts++; return start(...args); };
        source.stop = (...args) => { data.stops++; return stop(...args); };
        window.testFoamVoices.push(data);
        return source;
      }
    };
  }, { language, reduced, quiet });
  page.on('pageerror', error => failures.push(error.message));
  await page.setRequestInterception(true);
  page.on('request', req => {
    const url = req.url();
    if (url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')) void req.continue();
    else void req.abort();
  });
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await page.waitForFunction(() => window.__dg, { timeout: 45_000, polling: 100 });
  const name = await page.$('#player-name');
  await name.type('Ferry QA');
  await page.click('#start-btn');
  await page.waitForFunction(() => window.__dg.state.phase === 'play', { polling: 80 });
  return page;
}
async function atPier(page, index) {
  await page.evaluate(i => {
    const { FERRY_PIERS, girl, camera } = window.__dg;
    const pier = FERRY_PIERS[i];
    // Preserve normal proximity priorities: stand beside the pier, not on its treasure chest.
    girl.position.set(pier.x + 5, 0, pier.z - 2.5);
    window.__camLock = true;
    camera.position.set(pier.x, 6.2, pier.z - 12);
    camera.lookAt(pier.x, 2.5, pier.z);
    camera.updateMatrixWorld();
  }, index);
  await page.waitForFunction(i => window.__dg.state.nearFerry === i, { polling: 70, timeout: 10_000 }, index);
}
async function arrival(page, index) {
  await page.waitForFunction(i => {
    const { girl, state, FERRY_PIERS, ferryBusy } = window.__dg;
    const pier = FERRY_PIERS[i];
    return !ferryBusy && state.sessionPausedAt === 0 && girl.position.x === pier.destX && girl.position.z === pier.destZ;
  }, { timeout: 10_000, polling: 70 }, index);
  return page.evaluate(() => ({
    phase: window.__dg.state.phase, score: window.__dg.state.score, stamp: window.__dg.state.stamps.ferry,
    toast: document.getElementById('toast').textContent,
    contextVoices: window.testFoamVoices,
  }));
}
async function touchLayout(page) {
  const box = await page.$eval(skip, button => {
    const r = button.getBoundingClientRect(), overlay = button.closest('#ferry-screen');
    return { r: { width: r.width, height: r.height, top: r.top, right: r.right, bottom: r.bottom },
      viewport: [document.documentElement.clientWidth, document.documentElement.clientHeight],
      scroll: [overlay.scrollWidth, overlay.clientWidth] };
  });
  assert(box.r.width >= 44 && box.r.height >= 44, 'skip hit target is at least 44×44');
  assert(box.r.top >= 0 && box.r.right <= box.viewport[0] + 1 && box.r.bottom <= box.viewport[1] + 1, 'skip is visible without scrolling');
  assert(box.scroll[0] <= box.scroll[1] + 1, 'no horizontal clipping');
}
try {
  // A temp production build checks the shipped app without Vite HMR or a shared test port.
  const config = { logLevel: 'error', build: { outDir: path.join(temp, 'dist'), emptyOutDir: false } };
  await build(config);
  const hosted = await serve({ ...config, preview: { host: '127.0.0.1', port: 0, strictPort: true } });
  http = hosted.httpServer;
  origin = 'http://127.0.0.1:' + http.address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true, userDataDir: path.join(temp, 'profile'),
    args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--disable-background-networking', '--no-first-run'] });

  const desktop = await open({ width: 1280, height: 810 });
  try {
    await atPier(desktop, 0);
    const before = await desktop.evaluate(() => window.__dg.state.score);
    await desktop.focus('#game-canvas');
    await desktop.keyboard.press('e');
    await desktop.waitForSelector(shown);
    await desktop.waitForFunction(() => document.activeElement?.matches('[data-ferry-skip]'), { polling: 30 });
    assert(await desktop.$eval(shown, el => el.dataset.direction === 'central'));
    assert.match(await desktop.$eval('[data-ferry-destination]', el => el.textContent), /Central Pier 7/);
    const locked = await desktop.evaluate(() => {
      const game = window.__dg, p = game.girl.position.clone();
      game.rideStarFerry(1); // additional boarding intent must not restart or flip the current trip
      game.rideMtrTo(2, 1); // even a valid train route cannot start during a ferry crossing
      return { sameSpot: p.equals(game.girl.position), canvasInert: document.getElementById('game-canvas').inert,
        pausedClock: !!game.state.sessionPausedAt, train: game.mtrBusy, direction: document.getElementById('ferry-screen').dataset.direction };
    });
    assert.deepEqual(locked, { sameSpot: true, canvasInert: true, pausedClock: true, train: false, direction: 'central' });
    await desktop.waitForFunction(() => document.querySelector('#ferry-screen').dataset.ferryPhase === 'sailing', { polling: 40 });
    assert.equal(await desktop.$eval('.sf-vessel-track', svg => getComputedStyle(svg).animationName), 'sf-crossing');
    await preview(desktop, 'ferry-voyage-desktop');
    const there = await arrival(desktop, 0);
    assert.equal(there.score - before, 30);
    assert.equal(there.stamp, true);
    assert.match(there.toast, /Central Pier 7/);
    assert.deepEqual(there.contextVoices.map(v => v.starts), [1, 1], 'water source for departure and dock stages');
    await desktop.waitForFunction(() => document.activeElement?.id === 'game-canvas', { polling: 40 });
    await atPier(desktop, 1);
    // The camera now aims at the actual invisible Central pier interaction collider.
    await desktop.mouse.click(640, 405);
    await desktop.waitForSelector(shown);
    assert.equal(await desktop.$eval(shown, el => el.dataset.direction), 'kowloon');
    assert.equal(await desktop.$eval('.sf-vessel-track', svg => getComputedStyle(svg).animationDirection), 'reverse');
    await desktop.waitForFunction(() => document.activeElement?.matches('[data-ferry-skip]'), { polling: 40 });
    await desktop.keyboard.press('Escape');
    const back = await arrival(desktop, 1);
    assert.equal(back.phase, 'play', 'Escape skips, it does not open pause');
    assert.equal(back.score, there.score, 'same stamp not awarded twice');
    assert.match(back.toast, /Tsim Sha Tsui Pier/);
    assert.equal(back.contextVoices.at(-1).stops, 2, 'skip cancels the scheduled wave source');
    const overlap = await desktop.evaluate(() => {
      const game = window.__dg;
      game.rideMtrTo(2, 1);
      game.rideStarFerry(0);
      return { train: game.mtrBusy, ferry: game.ferryBusy };
    });
    assert.deepEqual(overlap, { train: true, ferry: false });
    await desktop.waitForFunction(() => !window.__dg.mtrBusy, { timeout: 10_000, polling: 70 });
    console.log('PASS: keyboard boarding, animated voyage, dock audio, precise landings, actual pointer return, no double boarding/reward, Escape skip, both directions of transit lock.');
  } finally { await desktop.close(); }

  const phone = await open({ width: 320, height: 568, isMobile: true, hasTouch: true }, { quiet: true, osReduced: true });
  try {
    await atPier(phone, 2);
    await phone.tap('#action-btn');
    await phone.waitForSelector(shown);
    assert.match(await phone.$eval('[data-ferry-note]', el => el.textContent), /Game shortcut, not a real pier/);
    assert.equal(await phone.$eval('.sf-vessel-track', svg => getComputedStyle(svg).animationName), 'none');
    await touchLayout(phone);
    // Tap the visible skip button with the emulated touchscreen.
    await phone.tap(skip);
    const result = await arrival(phone, 2);
    assert.equal(result.stamp, true);
    assert.deepEqual(result.contextVoices, [], 'muted effects do not create even a quiet ferry sample');
    console.log('PASS: 320px touch boarding, promenade clearly fictional, reduced motion via OS, silent effects, 44px skip.');
  } finally { await phone.close(); }

  const landscape = await open({ width: 568, height: 320, isMobile: true, hasTouch: true }, { language: 'en', reduced: true, quiet: true });
  try {
    await landscape.tap('#map-open-btn');
    await landscape.waitForSelector('#map-screen:not(.hidden)');
    await landscape.tap('#map-ferry-btn');
    await landscape.waitForSelector(shown);
    assert.equal(await landscape.$eval('[data-ferry-title]', el => el.textContent), 'Star Ferry');
    assert.equal(await landscape.$eval('[data-ferry-note]', el => el.textContent), 'Map shortcut to the departure pier');
    assert.equal(await landscape.$eval('.sf-vessel-track', svg => getComputedStyle(svg).animationName), 'none');
    await touchLayout(landscape);
    await preview(landscape, 'ferry-reduced-landscape');
    await arrival(landscape, 0);
    console.log('PASS: 568×320 map and touch shortcut, English labels, static in-game reduced motion, automatic arrival without clipping.');
  } finally { await landscape.close(); }
  assert.deepEqual(failures, []);
} finally {
  if (browser) await browser.close();
  if (http?.listening) await new Promise(resolve => http.close(resolve));
}
