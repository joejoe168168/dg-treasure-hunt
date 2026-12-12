// node city-architecture.test.mjs [--browser]
// --browser enters Explore offline; --postcards also saves clean WebGL views.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CITY_ARCHITECTURE } from './js/art/city-architecture.js';

// A coarse relative map check independent of rendering and Vite.
const [museum, church, innovation, observatory, parkN, parkS, high, low] = CITY_ARCHITECTURE;
assert(museum.x - museum.w / 2 > 30 && museum.z + museum.d / 2 < -180, 'east of Tung Choi, north of Waterloo');
assert(church.x - church.w / 2 > 8 && church.z > -73.5 && church.yaw === Math.PI, 'Jordan approach');
assert(innovation.x - innovation.w / 2 > 66 && innovation.z < -44, 'PolyU east of Chatham, north of the museums');
assert(observatory.x > 22 && observatory.x < 54 && observatory.z < 3, 'Observatory Hill east of Nathan');
assert(parkN.z < parkS.z && parkS.z + parkS.d / 2 < 3, 'both HDC wings north of Haiphong');
assert(high.x < low.x && low.x + low.w / 2 < 30 && low.z + low.d / 2 < 239.5, 'City Hall west of Garden Road');
const names = [];
let triangles = 0;
for (const p of CITY_ARCHITECTURE) {
  const g = p.create();
  assert(!names.includes(g.name));
  names.push(g.name);
  assert.equal(g.children.length, 2, g.name + ' material budget');
  g.rotation.y = p.yaw;
  const bounds = new THREE.Box3().setFromObject(g);
  assert(bounds.min.y > -0.01 && bounds.max.y > 3, g.name + ' ground level');
  assert(bounds.min.x >= -p.w / 2 && bounds.max.x <= p.w / 2 &&
    bounds.min.z >= -p.d / 2 && bounds.max.z <= p.d / 2, g.name + ' geometry within footprint');
  for (const { geometry, material } of g.children) {
    const { position, normal, color } = geometry.attributes;
    assert.equal(normal.count, position.count);
    assert.equal(color.count, position.count);
    assert(!material.map && [position, normal, color].every(a => a.array.every(Number.isFinite)));
    triangles += position.count / 3;
    geometry.dispose();
    material.dispose();
  }
}
assert.equal(names.length, 8);
assert(triangles < 16000, 'total architecture triangle budget');
console.log(names.length + ' blocks · ' + triangles + ' triangles · two geometry batches per block');

if (process.argv.includes('--browser')) {
  const { createServer } = await import('node:http');
  const { writeFile } = await import('node:fs/promises');
  const { createServer: viteServer } = await import('vite');
  const { default: puppeteer } = await import('puppeteer-core');
  const { artifactPath } = await import('./test-artifacts.mjs');
  const { browserExecutable } = await import('./browser-path.mjs');
  const vite = await viteServer({ cacheDir: 'node_modules/.cache/vite-city-architecture', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null } });
  const http = createServer(vite.middlewares);
  let browser;
  try {
    await new Promise((ok, fail) => http.once('error', fail).listen(0, '127.0.0.1', ok));
    const origin = 'http://127.0.0.1:' + http.address().port;
    browser = await puppeteer.launch({ headless: true, executablePath: browserExecutable(),
      args: ['--no-first-run', '--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const shots = [
      ['innovation', [56, 13, -26], [81.6, 13.3, -58]],
      ['observatory', [30, 7.7, 10], [36.5, 5.7, -9.8]],
      ['church', [-2.8, 9.8, -72.2], [14.1, 6.5, -58.45]],
      ['tung-wah', [36, 6.8, -171], [43, 3.8, -188]],
      ['city-hall', [34, 13.2, 204.2], [16, 9.55, 232]],
      ['heritage', [-54, 8.6, 11], [-47.3, 3.6, -4]],
    ];
    for (const mobile of [false, true]) {
      const mode = mobile ? 'phone' : 'desktop';
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      await page.setViewport({ width: mobile ? 390 : 1024, height: mobile ? 844 : 640,
        isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
      await page.setRequestInterception(true);
      page.on('request', req => {
        const u = new URL(req.url());
        if (u.origin === origin && u.pathname.startsWith('/api/')) void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
        else if (u.origin === origin || ['blob:', 'data:', 'about:'].includes(u.protocol)) void req.continue();
        else void req.abort();
      });
      await page.evaluateOnNewDocument(() => {
        localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
        localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
          quality: 'low', reducedMotion: true, onlineScores: false, effectsVolume: 0, musicVolume: 0,
        }));
      });
      page.setDefaultTimeout(90000);
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__dg?.state);
      await page.type('#player-name', 'CityWalk');
      await page.click('[data-session="explore"]');
      await page.click('#start-btn');
      await page.waitForFunction(() => window.__dg.state.phase === 'play');
      const result = await page.evaluate(async ids => {
        const { world, scene, renderer, PHOTO_SPOTS } = window.__dg;
        const { CHEST_SPOTS, STAR_SPOTS, GIFT_SPOTS, NPC_SPOTS, FOOD_STALLS, FERRY_PIERS, ROADS } = await import('/js/world.js');
        const { CITY_ARCHITECTURE } = await import('/js/art/city-architecture.js');
        const problems = [];
        for (const [name, limit] of [['central-skyline', 2], ['east-kowloon-skyline', 5]]) {
          const g = scene.getObjectByName(name);
          if (!g || !g.children.length || g.children.length > limit) throw Error(name + ' batch count');
          for (const mesh of g.children) {
            const attr = mesh.geometry.attributes;
            if (mesh.castShadow || ![attr.position, attr.normal, attr.uv].every(a => a.array.every(Number.isFinite))) {
              throw Error(name + ' invalid geometry');
            }
            if (name === 'east-kowloon-skyline') {
              mesh.geometry.computeBoundingBox();
              if (mesh.geometry.boundingBox.min.x <= 96) throw Error(name + ' entered playable area');
            }
          }
        }
        const points = [...CHEST_SPOTS, ...NPC_SPOTS, ...FOOD_STALLS, ...FERRY_PIERS, ...PHOTO_SPOTS,
          ...[...STAR_SPOTS, ...GIFT_SPOTS].map(([x, z]) => ({ x, z }))];
        const inside = (x, z, b, margin = 0.53) => x >= b.minX - margin && x <= b.maxX + margin &&
          z >= b.minZ - margin && z <= b.maxZ + margin;
        for (const [i, p] of CITY_ARCHITECTURE.entries()) {
          const id = ids[i], model = scene.getObjectByName(id);
          const footprint = world.colliders.find(b => !b.lowOnly && Math.abs(b.minX - (p.x - p.w / 2)) < 0.01 &&
            Math.abs(b.minZ - (p.z - p.d / 2)) < 0.01 && Math.abs(b.maxX - (p.x + p.w / 2)) < 0.01 &&
            Math.abs(b.maxZ - (p.z + p.d / 2)) < 0.01);
          if (!model || !footprint || !world.occluders.some(o => o.group === model) ||
            model.position.x !== p.x || model.position.z !== p.z || model.rotation.y !== p.yaw ||
            model.children.length !== (p.label ? 3 : 2)) throw Error(id + ' placement');
          for (const { x, z } of points) if (inside(x, z, footprint)) problems.push([id, 'pickup', x, z]);
          for (const r of ROADS) if (Math.abs(p.x - r.x) < (r.w + p.w) / 2 && Math.abs(p.z - r.z) < (r.d + p.d) / 2) {
            problems.push([id, 'road', r.name]);
          }
          for (const c of world.colliders) if (c !== footprint && c.minX < footprint.maxX && c.maxX > footprint.minX &&
            c.minZ < footprint.maxZ && c.maxZ > footprint.minZ) problems.push([id, 'overlap', c]);
        }
        for (const [x, z, dx, dz, count] of [[-54, 8, 0.25, 0, 90], [-54, -6.61, 0.25, 0, 55],
          [16, 225, 0, 0.25, 60], [18, -65, 0, 0.25, 68]]) {
          for (let i = 0; i <= count; i++) {
            const block = world.colliders.find(b => inside(x + dx * i, z + dz * i, b));
            if (block) { problems.push(['passage', x, z, block]); break; }
          }
        }
        return { problems, draws: renderer.info.render.calls, pickups: points.length };
      }, names);
      console.log(mode, JSON.stringify(result));
      assert.deepEqual(result.problems, []);
      assert(result.draws > 0);
      // Lock only the camera after entering the session through the UI.
      for (const [name, from, look] of shots) {
        if (mobile && !['church', 'innovation', 'heritage'].includes(name)) continue;
        await page.evaluate(async (from, look) => {
          window.__camLock = true;
          const { camera } = window.__dg;
          camera.position.set(...from);
          camera.lookAt(...look);
          await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
        }, mobile ? from.map((v, i) => look[i] + (v - look[i]) * 1.18) : from, look);
        await page.screenshot({ path: artifactPath('city-' + mode + '-' + name + '.png') });
        if (!mobile && process.argv.includes('--postcards')) {
          const png = await page.evaluate(() => {
            const { camera, scene, renderer } = window.__dg;
            renderer.render(scene, camera);
            return renderer.domElement.toDataURL('image/png').split(',')[1];
          });
          await writeFile(artifactPath('city-postcard-' + name + '.png'), Buffer.from(png, 'base64'));
        }
      }
      await page.close();
      assert.deepEqual(errors, []);
    }
  } finally {
    await browser?.close();
    http.close();
    await vite.close();
  }
}
