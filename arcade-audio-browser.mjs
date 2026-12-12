// Observe (don't stub) WebAudio in the real HUD and every arcade game.
// Chromium's output is muted, not the game's mixer or the computer's volume.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { browserExecutable } from './browser-path.mjs';

function observeSound() {
  localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
  localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
    onlineScores: false, quality: 'low', reducedMotion: true, musicVolume: 1, effectsVolume: 1,
  }));
  const musicTimers = new Set();
  let playingBeat = false;
  const { setTimeout, clearTimeout } = window;
  window.setTimeout = (fn, ...args) => {
    if (fn?.name !== 'playBeat') return setTimeout(fn, ...args);
    const id = setTimeout(() => {
      musicTimers.delete(id);
      playingBeat = true;
      try { fn(); } finally { playingBeat = false; }
    }, ...args);
    musicTimers.add(id);
    return id;
  };
  window.clearTimeout = id => { musicTimers.delete(id); clearTimeout(id); };
  const voices = [];
  window.soundAudit = { voices, musicTimers };
  const synth = OscillatorNode.prototype;
  const { start, stop, connect } = synth;
  const gains = new WeakMap(), records = new WeakMap(), params = new WeakMap();
  const { setValueAtTime, linearRampToValueAtTime } = AudioParam.prototype;
  AudioParam.prototype.linearRampToValueAtTime = function (v, t) {
    if (playingBeat) params.set(this, v);
    return linearRampToValueAtTime.call(this, v, t);
  };
  AudioParam.prototype.setValueAtTime = function (v, t) {
    if (!params.has(this)) params.set(this, v);
    return setValueAtTime.call(this, v, t);
  };
  synth.connect = function (dest, ...rest) {
    gains.set(this, dest.gain);
    return connect.call(this, dest, ...rest);
  };
  synth.start = function (t) {
    const gain = params.get(gains.get(this));
    const voice = {
      type: this.type, hz: params.get(this.frequency), gain, t,
      music: playingBeat, game: window.__dg?.miniGames?.activeGame, stops: [], ended: false,
    };
    records.set(this, voice);
    voices.push(voice);
    this.addEventListener('ended', () => { voice.ended = true; }, { once: true });
    return start.call(this, t);
  };
  synth.stop = function (t) {
    const voice = records.get(this);
    if (voice) voice.stops.push(t - this.context.currentTime);
    return stop.call(this, t);
  };
}

const http = createHttpServer();
const server = await createServer({ cacheDir: 'node_modules/.cache/vite-arcade-sound', logLevel: 'error',
  server: { middlewareMode: true, hmr: { server: http }, watch: null },
});
http.on('request', server.middlewares);
let browser;
const errors = [];
try {
  await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + http.address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--mute-audio', '--no-first-run', '--disable-background-networking', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request', req => {
    const url = new URL(req.url());
    if (url.origin !== base && !['data:', 'blob:'].includes(url.protocol)) return req.abort();
    if (url.pathname.startsWith('/api/')) return req.respond({ contentType: 'application/json', body: '[]' });
    return req.continue();
  });
  await page.setViewport({ width: 1180, height: 780 });
  await page.evaluateOnNewDocument(observeSound);
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const press = async sel => { await page.waitForSelector(sel, { visible: true }); await page.click(sel); };
  const open = () => press('#minigame-open-btn');
  const close = () => press('#minigame-close-btn');
  const choose = game => press('[data-game-id="' + game + '"]');
  const start = () => press('[data-arcade-start]');
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const tracks = async n => assert.equal(await page.evaluate(() => soundAudit.musicTimers.size), n, 'active music clocks');
  const count = () => page.evaluate(() => soundAudit.voices.filter(v => v.music).length);
  const resumeMusic = async prev => {
    await tracks(1);
    await page.waitForFunction(prev => soundAudit.voices.filter(v => v.music).length > prev, { timeout: 8000 }, prev);
  };
  const verifyHidden = async active => {
    const other = await browser.newPage();
    await other.bringToFront();
    await page.waitForFunction(() => document.hidden && !soundAudit.musicTimers.size, { polling: 80, timeout: 5000 });
    await page.bringToFront();
    await other.close();
    await page.waitForFunction(() => !document.hidden);
    await tracks(active);
  };

  await page.waitForFunction(() => window.__dg?.state, { timeout: 90000 });
  await page.type('#player-name', 'SoundQA');
  await press('#start-btn');
  await page.waitForFunction(() => window.__dg.state.phase === 'play', { timeout: 90000 });
  await page.waitForFunction(() => soundAudit.voices.some(v => v.music && v.gain === .05 && !v.ended));
  await open();
  await tracks(0);
  const mark = await count();
  assert.ok(mark > 0);
  await page.waitForFunction(() => soundAudit.voices.every(v => !v.music || v.ended), { timeout: 2500 });
  assert.ok(await page.evaluate(() => soundAudit.voices.some(v =>
    v.music && v.gain === .05 && v.stops.length === 2 && v.stops[1] <= .011)), 'cut off active bass tail');
  await choose('bells');
  await press('[data-bell-practice]');
  await start();
  await verifyHidden(0);
  const tune = [1, 2, 3, 4, 5, 6, 7, 3, 3, 4, 5, 5, 4, 3];
  for (const [i, n] of tune.entries()) {
    if (n === tune[i - 1]) await pause(125);
    await page.waitForFunction(i => document.querySelector('#minigame-status').textContent.includes('Practice: ' + i + '/14'), {}, i);
    await page.keyboard.press(String(n));
  }
  await page.waitForSelector('[data-arcade-result="bells"]');
  const notes = await page.evaluate(() => soundAudit.voices.filter(v => v.game === 'bells' && v.type === 'triangle' && v.gain === .18).map(v => v.hz));
  assert.deepEqual(notes, tune.map(n => [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77][n - 1]));
  await press('[data-arcade-replay]');
  await press('.mg-song-pill:nth-child(2)');
  await start();
  await press('.mg-back-btn');
  await tracks(0);
  console.log('Handbells: 14/14 pitches, bass fade, hidden tab, practice, replay and song switch.');

  for (const game of ['snacks', 'ferry', 'detective', 'tram', 'dimsum', 'postcards']) {
    await choose(game);
    if (await page.$('[data-arcade-start]')) await start();
    if (game === 'snacks') {
      const r = await (await page.$('#minigame-stage canvas')).boundingBox();
      await page.mouse.click(r.x + r.width * 144 / 460, r.y + r.height * .65);
    } else if (game === 'ferry') await page.keyboard.press('ArrowDown');
    else if (game === 'detective') await press('[data-arcade-target]');
    else if (game === 'postcards') {
      // The album UI and illustrations are imported on first visit only.
      await page.waitForSelector('[data-postcard-choice]', { visible: true });
      for (const choice of await page.$$('[data-postcard-choice]')) {
        await choice.click();
        if (await page.$('[data-postcard-action="next"]')) break;
      }
    } else await press('.hk-tile');
    await page.waitForFunction(game => soundAudit.voices.some(v => v.game === game && !v.music && v.gain > 0), { timeout: 9000 }, game)
      .catch(error => { throw new Error(game + ': expected an audible game cue', { cause: error }); });
    await pause(550);
    await tracks(0);
    assert.equal(await count(), mark, game + ': no street music in arcade');
    await press('.mg-back-btn');
    console.log(game + ': WebAudio cue scheduled, no street music');
  }
  await close();
  await resumeMusic(mark);
  await verifyHidden(1);

  for (let i = 0; i < 3; i++) {
    await open(); await choose('bells'); await start(); await tracks(0);
    if (i % 2 === 0) await page.keyboard.press('Escape');
    else await close();
    await page.waitForSelector('#minigame-screen.hidden');
    await tracks(1);
  }
  await press('#mute-btn');
  await tracks(0);
  const muted = await count();
  await open(); await choose('bells'); await start(); await page.keyboard.press('2'); await close();
  await pause(700);
  await tracks(0);
  assert.equal(await count(), muted);
  assert.match(await page.$eval('#mute-btn', b => b.textContent), /🔇/);
  await press('#mute-btn');
  await resumeMusic(muted);
  for (const value of [0, .4]) {
    await press('#pause-btn');
    await page.$eval('#music-volume-setting', (input, value) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    await press('#resume-btn');
    await open(); await tracks(0);
    const before = await count();
    await close();
    if (!value) { await pause(700); await tracks(0); assert.equal(await count(), before); }
    else {
      await resumeMusic(before);
      assert.ok(await page.evaluate(() => soundAudit.voices.filter(v => v.music).at(-1).gain <= .020001));
    }
  }
  for (const ride of ['mtr', 'ferry']) {
    const before = await page.evaluate(ride => {
      const game = window.__dg;
      if (ride === 'mtr') game.rideMtrTo(2, 1);
      else game.rideStarFerry(0);
      return { busy: game[ride + 'Busy'], clocks: soundAudit.musicTimers.size,
        music: soundAudit.voices.filter(v => v.music).length };
    }, ride);
    assert.ok(before.busy && before.clocks === 0, ride + ' has focus');
    await pause(650);
    assert.equal(await count(), before.music, ride + ' has no soundtrack bleed');
    const expected = ride === 'mtr' ? 456 : 147 * .985;
    assert.ok(await page.evaluate(expected => soundAudit.voices.some(v => !v.music && v.hz === expected), expected),
      ride + ' keeps its own cue');
    await page.waitForFunction(ride => !window.__dg[ride + 'Busy'], {}, ride);
    await resumeMusic(before.music);
  }
  assert.deepEqual(errors, []);
  console.log('Audio passed: seven games, rapid exit/re-entry, mute/unmute, pause, zero and 40% volume, tab switches, train and ferry.');
} finally {
  await browser?.close();
  if (http.listening) await new Promise(resolve => http.close(resolve));
  await server.close();
}
