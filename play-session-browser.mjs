// npm run test:session. Local HTTP only; no real player data or leaderboard writes.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';

const errs = [], failures = [];
const check = (ok, msg) => {
  if (!ok) failures.push(msg);
  console.log((ok ? 'ok: ' : 'FAIL: ') + msg);
};
let browser, http, vite;
try {
  http = createHttpServer();
  vite = await createServer({ logLevel: 'error', cacheDir: 'node_modules/.cache/vite-session-browser',
    server: { middlewareMode: true, watch: null, hmr: { server: http } } });
  http.on('request', vite.middlewares);
  await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + http.address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  const frames = (page, n) => page.evaluate(n => new Promise(resolve => {
    function next() { if (--n > 0) requestAnimationFrame(next); else resolve(); }
    requestAnimationFrame(next);
  }), n);

  async function open(touch, reserve = false) {
    const page = await browser.newPage();
    const room = [];
    page.on('pageerror', e => errs.push(e.message));
    page.setDefaultTimeout(45000);
    await page.setViewport(touch ?
      { width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true, isLandscape: true } :
      { width: 1024, height: 768, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = new URL(req.url());
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        if (url.pathname === '/api/room') room.push(req.method());
        return void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
      }
      if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) return void req.continue();
      void req.abort();
    });
    await page.evaluateOnNewDocument(reserve => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        reducedMotion: true, musicVolume: 0, effectsVolume: 0, onlineScores: false,
      }));
      if (reserve) Storage.prototype.setItem = () => { throw new DOMException('Test storage full', 'QuotaExceededError'); };
    }, reserve);
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.__dg?.state, { timeout: 90000 });
    return { page, room };
  }
  async function start(page, touch) {
    const press = selector => touch ? page.tap(selector) : page.click(selector);
    await page.type('#player-name','Sunny');
    await press('[data-session="quick"]');
    await press('#mp-bots-check');
    await press('#start-btn');
    await page.waitForFunction(() => window.__dg?.state.phase === 'play', { timeout: 30000 });
    await frames(page, 5);
  }
  const { page, room } = await open(false);
  await start(page, false);
  const profile = await page.evaluate(() => {
    const { scene, renderer, gpuCapabilities, multiplayer } = window.__dg;
    let lights = 0;
    scene.traverseVisible(o => { if (o.isPointLight) lights++; });
    return { software: gpuCapabilities.software, preset: document.documentElement.dataset.qualityRuntime,
      lights, calls: renderer.info.render.calls, room: multiplayer.roomCode, peers: multiplayer.peers.size };
  });
  console.log('Profile', JSON.stringify(profile));
  check(profile.preset !== 'low' || profile.lights === 0, 'auto Low uses no decorative point lights');
  check(!room.length && !profile.room && profile.peers === 2, 'AI classmates without Join Room do not send positions');
  await page.keyboard.press('m');
  await page.waitForSelector('#map-screen:not(.hidden)');
  const markers = await page.waitForFunction(() => {
    return ['minimap', 'full-map-canvas'].every(id => {
      const c = document.getElementById(id);
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 255 && data[i+1] === 143 && data[i+2] === 182) return true;
      }
      return false;
    });
  });
  await page.click('#map-close-btn');
  await page.waitForSelector('#map-screen.hidden');
  check(await markers.jsonValue(), 'live player marker appears on the minimap and the full map');
  await markers.dispose();

  const arrow = async () => {
    await page.waitForFunction(() => !document.getElementById('objective-guide').classList.contains('hidden'));
    const current = await page.evaluate(() => {
      const { camera, girl, state } = window.__dg;
      const v = camera.getWorldDirection(girl.position.clone());
      const dx = state.waypoint.x - girl.position.x, dz = state.waypoint.z - girl.position.z;
      const expected = Math.atan2(v.x * dz - v.z * dx, v.x * dx + v.z * dz);
      const actual = parseFloat(document.getElementById('objective-arrow').style.transform.slice(7));
      return { expected, actual, error: Math.abs(Math.atan2(Math.sin(expected - actual), Math.cos(expected - actual))) };
    });
    console.log('Objective', JSON.stringify(current));
    check(current.error < .08, 'objective arrow agrees with screen-space direction');
  };
  await page.evaluate(() => {
    const { state, girl } = window.__dg;
    state.trafficEnabled = false;
    state.waypoint = { x: girl.position.x + 30, z: girl.position.z, hint: 'QA' };
  });
  await wait(300); await frames(page, 3);
  await arrow();
  await page.click('#cam-left-btn');
  await page.waitForFunction(() => {
    const { camera, girl } = window.__dg;
    const v = camera.getWorldDirection(girl.position.clone());
    return Math.abs(Math.atan2(v.x, v.z) - Math.PI / 4) < .02;
  });
  await wait(300); await frames(page, 3); await arrow();

  await page.keyboard.down('w');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__dg.state.phase === 'paused');
  const pause = await page.evaluate(() => {
    const { renderer, input, girl, state } = window.__dg;
    return { frame: renderer.info.render.frame, held: input.keys.size, pos: girl.position.toArray(), paused: !!state.sessionPausedAt };
  });
  await frames(page, 10);
  const after = await page.evaluate(() => ({
    frames: window.__dg.renderer.info.render.frame, pos: window.__dg.girl.position.toArray()
  }));
  console.log('WebGL renders over ten paused frames:', after.frames - pause.frame);
  check(after.frames - pause.frame <= 1, 'no continuous WebGL loop behind pause');
  check(!pause.held && pause.paused && pause.pos.join() === after.pos.join(), 'pause clears movement and freezes play');
  await page.keyboard.up('w'); await page.click('#resume-btn');
  await page.waitForFunction(() => window.__dg.state.phase === 'play');
  await page.evaluate(() => {
    const { state, girl, chests } = window.__dg;
    girl.position.set(chests[0].position.x, 0, chests[0].position.z);
    state.hitInvulnUntil = performance.now() + 20000;
  });
  await page.waitForFunction(() => window.__dg.state.nearChest != null);
  await page.keyboard.press('e');
  await page.waitForSelector('#quiz-screen:not(.hidden)');
  await page.evaluate(() => {
    document.getElementById('quiz-answers').children[0].click();
    window.__dg.state.sessionDeadline = performance.now() - 1;
  });
  await page.waitForSelector('#victory-screen:not(.hidden)');
  await wait(1600);
  const status = await page.evaluate(() => ({
    phase: window.__dg.state.phase, quizOpen: !document.getElementById('quiz-screen').classList.contains('hidden'),
    timer: window.__dg.quiz.timeoutId, index: window.__dg.quiz.index,
  }));
  console.log('After timeout during feedback', JSON.stringify(status));
  check(status.phase === 'victory' && !status.quizOpen && status.timer == null && status.index === 0,
    'delayed quiz feedback cannot reopen a finished hunt');
  await page.click('#replay-btn');
  await page.waitForSelector('#start-screen:not(.hidden)');
  check(await page.evaluate(() => !window.__dg.multiplayer.enabled && window.__dg.multiplayer.peers.size === 0),
    'replay leaves the room and releases previous runners');
  const stale = await page.evaluate(async () => {
    const mp = window.__dg.multiplayer;
    const oldFetch = window.fetch;
    let resolveRoom;
    const response = new Promise(resolve => { resolveRoom = resolve; });
    window.fetch = () => response;
    try {
      mp.joinRoom('TEST');
      mp.leaveRoom();
      resolveRoom({ ok: true, json: async () => ({ players: [
        { id: 'late', variant: 'classic', name: 'Offline', score: 0, x: 1, z: 0, ry: 0 },
      ] }) });
      await new Promise(resolve => setTimeout(resolve, 0));
      return mp.peers.size;
    } finally { window.fetch = oldFetch; }
  });
  check(stale === 0, 'a late response cannot restore a departed room');
  await page.close();

  const { page: phone } = await open(true, true);
  check(await phone.evaluate(() => !!window.__dg?.state), 'touch game boots despite full local storage');
  await start(phone, true);
  const client = await phone.createCDPSession();
  const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', {type, touchPoints});
  const thumb = { x: 45, y: 332, id: 1 };
  await touch('touchStart', [thumb]);
  await touch('touchMove', [{...thumb, y: thumb.y - 55}]);
  await frames(phone, 5);
  check(await phone.evaluate(() => window.__dg.input.movement().z > .8), 'landscape thumb moves up');
  await touch('touchCancel', []);
  await phone.tap('#pause-btn');
  await phone.waitForFunction(() => window.__dg.state.phase === 'paused');
  await phone.tap('#resume-btn');
  await frames(phone, 3);
  check(await phone.evaluate(() => window.__dg.state.phase === 'play' && window.__dg.input.joy.id === null &&
    window.__dg.input.movement().z === 0), 'cancel and pause never coast on resume');
  await phone.evaluate(() => { window.__dg.state.sessionDeadline = performance.now() - 1; });
  await phone.waitForSelector('#victory-screen:not(.hidden)');
  check(await phone.$eval('#victory-lb-list', el => el.textContent.includes('Sunny')),
    'show the current result even if the local leaderboard is full');
  await phone.tap('#replay-btn');
  await phone.waitForSelector('#start-screen:not(.hidden)');
  await client.detach();
  await phone.close();
  console.log('Browser errors', errs);
  assert.deepEqual(errs, []);
  assert.deepEqual(failures, []);
} finally {
  try { await browser?.close(); } finally {
    await vite?.close();
    if (http?.listening) await new Promise(resolve => http.close(resolve));
  }
}
