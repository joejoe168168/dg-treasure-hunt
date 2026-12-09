// Live browser regression for screen-relative walking. Uses synthetic player data
// and blocks all online requests. Run with --baseline to reproduce the old drift.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';

const baseline = process.argv.includes('--baseline');
const margin = .53; // existing 0.52 m player collision radius plus 1 cm tolerance
const angleDifference = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const errors = [];
let vite, http, browser;
try {
  vite = await createServer({ cacheDir: 'node_modules/.cache/vite-movement-browser', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  http = createHttpServer(vite.middlewares);
  await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + http.address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  async function open(touch) {
    const page = await browser.newPage();
    page.setDefaultTimeout(20000);
    await page.setViewport({ width: touch ? 390 : 1024, height: touch ? 844 : 768,
      isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
    page.on('pageerror', error => errors.push((touch ? 'touch: ' : 'keyboard: ') + error.message));
    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = new URL(req.url());
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
      } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) {
        void req.continue();
      } else { void req.abort(); }
    });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, quality: 'low', reducedMotion: true, smoothCamera: true,
        musicVolume: 0, effectsVolume: 0,
      }));
    });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.__dg?.state, { timeout: 90000 });
    await page.type('#player-name', 'MovementQA');
    await page.click('[data-session="explore"]');
    await page.click('#start-btn');
    await page.waitForFunction(() => window.__dg.state.phase === 'play');
    await page.focus('#game-canvas');
    return page;
  }

  const nextFrames = (page, count = 3) => page.evaluate(count => new Promise(resolve => {
    const frame = () => { if (--count > 0) requestAnimationFrame(frame); else resolve(); };
    requestAnimationFrame(frame);
  }), count);
  const sample = page => page.evaluate(() => {
    const { girl, camera, cameraOrbit, input } = window.__dg;
    const f = camera.getWorldDirection(girl.position.clone());
    const h = Math.hypot(f.x, f.z);
    return { x: girl.position.x, z: girl.position.z, fx: f.x / h, fz: f.z / h,
      facing: girl.rotation.y, orbit: cameraOrbit.yaw, held: input.movement() };
  });
  const waitTravel = async (page, from, distance) => {
    await page.waitForFunction(({ x, z }, distance) =>
      Math.hypot(window.__dg.girl.position.x - x, window.__dg.girl.position.z - z) >= distance, {}, from, distance);
    return sample(page);
  };
  function travel(start, end) {
    const dx = end.x - start.x, dz = end.z - start.z;
    const distance = Math.hypot(dx, dz);
    return { distance, right: (-start.fz * dx + start.fx * dz) / distance,
      up: (start.fx * dx + start.fz * dz) / distance, facing: Math.atan2(dx, dz) };
  }
  const locateRoute = page => page.evaluate(margin => {
    const { world } = window.__dg;
    const clear = (x, z) => !world.colliders.some(c =>
      x > c.minX - margin && x < c.maxX + margin && z > c.minZ - margin && z < c.maxZ + margin);
    for (let z = -202; z <= 104; z += 2) for (let x = -74; x <= 73; x += 2) {
      if (x > 13 && x < 55 && z > -110 && z < -52) continue;
      // The open corridor supports 15 m on a diagonal, then >3 m straight up.
      if (Array.from({ length: 23 }, (_, i) => clear(x - Math.min(15, i), z + i)
          && clear(x - Math.min(15, i), z + i + .6)
          && clear(x - Math.min(15, i) - .6, z + i)).every(Boolean)
          && Array.from({ length: 17 }, (_, i) => clear(x - Math.min(11, i), z + i)).every(Boolean)) return { x, z };
    }
    throw new Error('Could not find a clear diagonal course in the current world');
  }, margin);
  const clearPad = page => page.evaluate(margin => {
    const { world } = window.__dg;
    for (let z = -194; z <= 109; z += 2) for (let x = -81; x <= 71; x += 2) {
      if (x > 13 && x < 55 && z > -110 && z < -52) continue;
      if (!world.colliders.some(c => x > c.minX - margin - 5 && x < c.maxX + margin + 5
        && z > c.minZ - margin - 5 && z < c.maxZ + margin + 5)) return { x, z };
    }
    throw new Error('Could not find an open terrain pad');
  }, margin);
  const place = async (page, spot) => {
    await page.evaluate(({ x, z }) => window.__dg.girl.position.set(x, 0, z), spot);
    await page.keyboard.press('r');
    await nextFrames(page);
    return sample(page);
  };
  async function noDrift(page) {
    const from = await sample(page);
    await nextFrames(page, 8);
    const to = await sample(page);
    assert.equal(Math.hypot(to.x - from.x, to.z - from.z), 0, 'no displacement with all controls released');
  }

  const desk = await open(false);
  const route = await locateRoute(desk);
  const start = await place(desk, route);
  await desk.keyboard.down('ArrowUp');
  await desk.keyboard.down('ArrowRight');
  const diagonal = await waitTravel(desk, start, 12);
  const release = await sample(desk);
  await desk.keyboard.up('ArrowRight');
  const after = await waitTravel(desk, release, 3);
  await desk.keyboard.up('ArrowUp');
  const turn = travel(release, after);
  console.log('up+right, then up: screen-right=' + turn.right.toFixed(3) + ', screen-up=' + turn.up.toFixed(3)
    + ', camera yaw rotated ' + (diagonal.orbit - start.orbit).toFixed(3) + ' rad during diagonal');
  if (baseline) {
    assert.ok(turn.right < -.25 && turn.up > .5, 'reproduces a visible up-left drift');
    assert.deepEqual(errors, []);
  } else {
    assert.ok(turn.up > .99 && Math.abs(turn.right) < .06, 'releasing Right leaves straight screen-up');
    assert.ok(Math.abs(diagonal.orbit - start.orbit) < .005, 'avatar facing never turns the camera');
    await noDrift(desk);

    const pad = await clearPad(desk);
    for (const [keys, label, right, up] of [
      [['ArrowUp'], 'up', 0, 1], [['ArrowUp', 'ArrowRight'], 'up-right', 1, 1],
      [['ArrowRight'], 'right', 1, 0], [['ArrowRight', 'ArrowDown'], 'down-right', 1, -1],
      [['ArrowDown'], 'down', 0, -1], [['ArrowDown', 'ArrowLeft'], 'down-left', -1, -1],
      [['ArrowLeft'], 'left', -1, 0], [['ArrowLeft', 'ArrowUp'], 'up-left', -1, 1],
    ]) {
      const before = await place(desk, pad);
      for (const down of keys) await desk.keyboard.down(down);
      const to = await waitTravel(desk, before, 2.7);
      for (const up of keys) await desk.keyboard.up(up);
      const d = travel(before, to);
      const size = Math.hypot(right, up);
      assert.ok(Math.abs(d.right - right / size) < .08 && Math.abs(d.up - up / size) < .08,
        label + ' points in the right screen direction');
      assert.ok(angleDifference(to.facing, d.facing) < .35, label + ' smoothly turns the avatar to face travel');
    }
    await noDrift(desk);

    // Rotate the visible camera, then verify WASD still uses that new view.
    await place(desk, pad);
    await desk.click('#cam-left-btn');
    await desk.waitForFunction(() => {
      const { camera, girl } = window.__dg;
      const f = camera.getWorldDirection(girl.position.clone());
      return Math.abs(Math.atan2(f.x, f.z) - Math.PI / 4) < .035;
    });
    const rotated = await sample(desk);
    await desk.keyboard.down('w');
    const rotatedEnd = await waitTravel(desk, rotated, 3);
    await desk.keyboard.up('w');
    const rotatedMotion = travel(rotated, rotatedEnd);
    assert.ok(rotatedMotion.up > .99 && Math.abs(rotatedMotion.right) < .07, 'W follows the manually rotated visible screen');
    await noDrift(desk);

    // Walk against a real collider and check that the existing radius holds.
    const wall = await desk.evaluate(margin => {
      const { world } = window.__dg;
      const clear = (x, z) => !world.colliders.some(c =>
        x > c.minX - margin && x < c.maxX + margin && z > c.minZ - margin && z < c.maxZ + margin);
      for (const c of world.colliders) {
        const z = (c.minZ + c.maxZ) / 2;
        const x = c.maxX + margin + 2;
        if (c.lowOnly || c.maxZ - c.minZ < 3 || x < -78 || x > 74 || z < -198 || z > 100 ||
          (x > 13 && x < 55 && z > -110 && z < -52)) continue;
        if ([0, .5, 1, 1.5, 1.9].every(step => clear(x - step, z))) return { x, z, face: c.maxX };
      }
      throw new Error('No reachable test wall');
    }, margin);
    await place(desk, wall);
    await desk.keyboard.down('ArrowRight');
    await desk.waitForFunction(({ x }) => window.__dg.girl.position.x < x - 1, {}, wall);
    await nextFrames(desk, 26);
    await desk.keyboard.up('ArrowRight');
    const blocked = await sample(desk);
    assert.ok(blocked.x >= wall.face + .52 - .0001, 'player cannot enter an existing collider');
    assert.ok(blocked.x <= wall.face + 1.1, 'player actually reaches the wall');
    await noDrift(desk);
    await desk.close();
    console.log('desktop: release, eight facings, rotated camera, immediate stop, and real collision passed');

    const phone = await open(true);
    const touchRoute = await locateRoute(phone);
    const touchStart = await place(phone, touchRoute);
    const cdp = await phone.createCDPSession();
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const thumb = { x: 56, y: 775, id: 1 };
    await touch('touchStart', [thumb]);
    await touch('touchMove', [{ ...thumb, x: thumb.x + 45, y: thumb.y - 45 }]);
    const touchDiagonal = await waitTravel(phone, touchStart, 11);
    const touchMotion = travel(touchStart, touchDiagonal);
    assert.ok(touchMotion.up > .65 && touchMotion.right > .65, 'diagonal drag follows the thumb');
    await touch('touchMove', [{ ...thumb, y: thumb.y - 57 }]);
    const touchTurn = await sample(phone);
    const touchEnd = await waitTravel(phone, touchTurn, 3);
    const straight = travel(touchTurn, touchEnd);
    assert.ok(straight.up > .99 && Math.abs(straight.right) < .075, 'touch turns directly up without releasing the thumb');
    assert.ok(angleDifference(touchEnd.facing, straight.facing) < .35);
    await touch('touchCancel', []);
    await noDrift(phone);
    assert.equal(await phone.$eval('#joystick-zone', node => node.classList.contains('is-moving')), false);
    await cdp.detach();
    await phone.close();
    console.log('390×844 emulated phone: diagonal, same thumb straight-up, 360° facing, and cancellation stop passed');
    assert.deepEqual(errors, [], 'uncaught browser errors');
  }
} finally {
  try { await browser?.close(); } finally {
    if (http?.listening) await new Promise(resolve => http.close(resolve));
    await vite?.close();
  }
}
