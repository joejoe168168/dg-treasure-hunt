import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';
import { mtrRoute } from './js/ui/mtr-ride.js';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.DG_MTR_QA_PORT) || 8714;
const origin = 'http://127.0.0.1:' + port;
const artifacts = new URL('./test-artifacts/', import.meta.url);
const ids = route => route.map(stop => stop.id);
assert.deepEqual(ids(mtrRoute(4, 2)), ['mong', 'yau', 'jordan', 'tst', 'admiralty', 'central']);
assert.deepEqual(ids(mtrRoute(2, 0)), ['central', 'admiralty', 'tst', 'jordan']);
assert.deepEqual(mtrRoute(2, 2), []);
assert.deepEqual(mtrRoute(2, -1), []);
assert.deepEqual(mtrRoute('2', 0), []);

const server = await createServer({ root: cwd, logLevel: 'warn', server: {
  host: '127.0.0.1', port, strictPort: true, hmr: false,
} });
let browser;
try {
  await mkdir(artifacts, { recursive: true });
  await server.listen();
  browser = await puppeteer.launch({
    executablePath: browserExecutable(), headless: true,
    args: [
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--disable-background-networking', '--mute-audio', '--autoplay-policy=user-gesture-required',
    ],
  });

  async function startPage(view, settings, reduced = false) {
    const page = await browser.newPage();
    const external = [], errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('requestfailed', req => {
      if (req.url().includes('mtr-ride') || req.url().includes('mtr-audio')) errors.push(req.url());
    });
    await page.setViewport(view);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }]);
    await page.setRequestInterception(true);
    page.on('request', req => {
      if (new URL(req.url()).origin === origin || req.url().startsWith('data:')) void req.continue();
      else { external.push(req.url()); void req.abort(); }
    });
    await page.evaluateOnNewDocument((settings) => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, quality: 'low', musicVolume: 0, ...settings,
      }));
      window.mtrQaAudio = [];
      const Base = window.AudioContext || window.webkitAudioContext;
      if (Base) window.AudioContext = class extends Base {
        constructor() {
          super();
          this.trace = { tones: 0, buffers: 0, done: false };
          window.mtrQaAudio.push(this.trace);
        }
        createOscillator() { this.trace.tones++; return super.createOscillator(); }
        createBuffer(...args) { this.trace.buffers++; return super.createBuffer(...args); }
        close() { this.trace.done = true; return super.close(); }
      };
    }, settings);
    await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => !!window.__dg, { timeout: 90000 });
    await page.type('#player-name', 'MTR QA');
    await page.click('#start-btn');
    await page.waitForFunction(() => window.__dg.state.phase === 'play');
    await page.evaluate(() => {
      const root = document.getElementById('mtr-ride');
      window.mtrQaStages = [];
      new MutationObserver(() => {
        const phase = root.dataset.phase;
        if (!phase || window.mtrQaStages.some(stage => stage.phase === phase)) return;
        window.mtrQaStages.push({
          phase, caption: root.querySelector('[data-mtr-status]').textContent,
          next: root.querySelector('[data-mtr-next]').textContent,
          current: root.querySelector('li[aria-current="step"]')?.dataset.station,
        });
      }).observe(root, { attributeFilter: ['data-phase'] });
    });
    return { page, external, errors };
  }

  async function chooser(page, idx, touch = false) {
    await page.evaluate(i => {
      window.mtrQaStages.length = 0;
      const { girl, MTR_STATIONS } = window.__dg, stop = MTR_STATIONS[i];
      // Central's original arrival spawn is just outside the idle interaction radius.
      girl.position.set(i === 2 ? -11.2 : stop.spawnX, 0, stop.spawnZ);
    }, idx);
    await page.waitForFunction(i => window.__dg.state.nearMtr === i, {}, idx);
    if (touch) await page.tap('#action-btn');
    else await page.keyboard.press('KeyE');
    await page.waitForSelector('#mtr-screen:not(.hidden) #mtr-chooser:not(.hidden)');
    assert.equal(await page.$eval('[data-mtr-dest="' + idx + '"]', b => b.disabled), true);
  }

  async function stage(page, phase) {
    await page.waitForFunction(phase => window.mtrQaStages.some(s => s.phase === phase), { polling: 'mutation', timeout: 12000 }, phase);
    return page.evaluate(phase => window.mtrQaStages.find(s => s.phase === phase), phase);
  }
  const snap = (page, name) => page.screenshot({ path: fileURLToPath(new URL('dg-mtr-' + name + '.png', artifacts)) });
  const position = page => page.evaluate(() => [window.__dg.girl.position.x, window.__dg.girl.position.z]);
  const finish = page => page.waitForFunction(() => !window.__dg.mtrBusy && document.querySelector('#mtr-screen').classList.contains('hidden'));

  const d = await startPage({ width: 1366, height: 840, deviceScaleFactor: 1 }, {
    language: 'bilingual', effectsVolume: 0.55,
  });
  await chooser(d.page, 0);
  const prior = await d.page.evaluate(() => window.mtrQaAudio.length);
  const beginPosition = await position(d.page);
  await d.page.click('[data-mtr-dest="2"]');
  await stage(d.page, 'boarding');
  const first = await d.page.evaluate(() => {
    const a = window.__dg;
    a.rideStarFerry(0); // Concurrent transit attempt must be rejected.
    return {
      ferryBusy: a.ferryBusy,
      locked: a.mtrBusy && !!a.state.sessionPausedAt && document.getElementById('game-canvas').inert,
      labelledBy: document.getElementById('mtr-screen').getAttribute('aria-labelledby'),
      route: [...document.querySelectorAll('[data-mtr-route] li')].map(x => x.textContent),
      focus: document.activeElement.matches('[data-mtr-skip]'),
      motion: getComputedStyle(document.querySelector('.mtr-ride-train')).animationName,
    };
  });
  assert.equal(first.ferryBusy, false);
  assert.equal(first.locked, true);
  assert.equal(first.labelledBy, 'mtr-ride-title');
  assert.equal(first.focus, true);
  assert.deepEqual(first.route, ['佐敦 Jordan', '尖沙咀 Tsim Sha Tsui', '金鐘 Admiralty', '中環 Central']);
  assert.equal(first.motion, 'mtr-train-entry');
  await d.page.keyboard.down('KeyD');
  const closing = await stage(d.page, 'closing');
  assert.match(closing.caption, /Doors closing/);
  await d.page.keyboard.up('KeyD');
  assert.deepEqual(await position(d.page), beginPosition);
  const travelling = await stage(d.page, 'travelling');
  assert.match(travelling.next, /Next stop/);
  await snap(d.page, 'desktop');
  const arrived = await stage(d.page, 'arrived');
  assert.equal(arrived.current, 'central');
  await finish(d.page);
  const end = await d.page.evaluate(i => {
    const { state, girl, MTR_STATIONS } = window.__dg, stop = MTR_STATIONS[2];
    return {
      correct: Math.abs(girl.position.x - stop.spawnX) < 0.2 && Math.abs(girl.position.z - stop.spawnZ) < 0.2,
      awarded: state.stamps.mtr, clockReleased: state.sessionPausedAt === 0,
      audio: window.mtrQaAudio.slice(i),
    };
  }, prior);
  assert.equal(end.correct && end.awarded && end.clockReleased, true);
  assert.equal(end.audio.length, 1, 'Use a dedicated audio context per ride.');
  assert.ok(end.audio[0].tones >= 6 && end.audio[0].buffers === 1 && end.audio[0].done, JSON.stringify(end.audio));
  assert.equal(await d.page.evaluate(() => document.activeElement.id), 'game-canvas');

  // Closing and reopening, then cancelling with Escape, must not leave any queued teleport.
  await chooser(d.page, 2);
  await d.page.click('[data-mtr-dest="0"]');
  await stage(d.page, 'boarding');
  await d.page.click('[data-mtr-sound]');
  assert.equal(await d.page.$eval('[data-mtr-sound]', el => el.getAttribute('aria-pressed')), 'false');
  await d.page.keyboard.press('Escape');
  await finish(d.page);
  assert.deepEqual(await position(d.page), [-11.2, 256.5]);
  await chooser(d.page, 2);
  await d.page.click('[data-mtr-dest="4"]');
  await stage(d.page, 'boarding');
  assert.equal(await d.page.$eval('[data-mtr-sound]', el => el.getAttribute('aria-pressed')), 'false');
  await d.page.click('[data-mtr-skip]');
  await finish(d.page);
  assert.ok((await position(d.page))[1] < -200, 'Skipped ride still lands at the chosen station.');
  assert.deepEqual(d.errors, []);
  assert.deepEqual(d.external, []);
  await d.page.close();
  console.log('PASS desktop: route, captions, focus and clock lock, chime/rumble/arrival nodes, mutual exclusion, mute, cancel, skip, arrival and stamp.');

  const m = await startPage({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, {
    language: 'en', effectsVolume: 0, textSize: 'large',
  }, true);
  await chooser(m.page, 4, true);
  const mobilePrior = await m.page.evaluate(() => window.mtrQaAudio.length);
  await m.page.tap('[data-mtr-dest="2"]');
  await stage(m.page, 'boarding');
  assert.deepEqual(await m.page.$eval('#mtr-ride', root => ({
    mode: root.dataset.motion,
    animation: getComputedStyle(root.querySelector('.mtr-ride-train')).animationName,
    transition: getComputedStyle(root.querySelector('.mtr-ride-door')).transitionDuration,
    soundDisabled: root.querySelector('[data-mtr-sound]').disabled,
    controlsFit: [...root.querySelectorAll('.mtr-ride-controls button')].every(el => {
      const r = el.getBoundingClientRect(); return r.height >= 44 && r.left >= 0 && r.right <= window.innerWidth;
    }),
  })), { mode: 'reduced', animation: 'none', transition: '0s', soundDisabled: true, controlsFit: true });
  assert.match(await m.page.$eval('[data-mtr-title]', el => el.textContent), /^MTR train ride$/);
  await finish(m.page);
  assert.equal(await m.page.evaluate(() => window.mtrQaAudio.length), mobilePrior);
  assert.ok((await position(m.page))[1] > 240);
  await m.page.setViewport({ width: 740, height: 390, deviceScaleFactor: 1, isMobile: true, isLandscape: true, hasTouch: true });
  await chooser(m.page, 2, true);
  await m.page.tap('[data-mtr-dest="1"]');
  await stage(m.page, 'boarding');
  await snap(m.page, 'landscape');
  await m.page.tap('[data-mtr-cancel]');
  await finish(m.page);
  assert.deepEqual(await position(m.page), [-11.2, 256.5]);
  assert.deepEqual(m.errors, []);
  assert.deepEqual(m.external, []);
  // Keep the clock running: Chromium needs a compositor frame to capture the
  // portrait ride. Pausing virtual time can deadlock Page.captureScreenshot.
  await m.page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await chooser(m.page, 2, true);
  await m.page.tap('[data-mtr-dest="4"]');
  await stage(m.page, 'boarding');
  await snap(m.page, 'phone');
  await finish(m.page);
  assert.ok((await position(m.page))[1] < -200, 'Portrait return ride lands in Mong Kok');
  assert.deepEqual(m.errors, []);
  assert.deepEqual(m.external, []);
  await m.page.close();
  console.log('PASS touch portrait and landscape: real station taps, English, system reduced motion, larger text, 44px controls, global mute, arrival and cancel.');
} finally {
  await browser?.close();
  await server.close();
}
