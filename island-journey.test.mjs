// node island-journey.test.mjs [--browser]
// Check the static contracts; --browser also checks the fully generated city,
// including random lots, existing street stalls, the two transit banks and HUD.
import assert from 'node:assert/strict';
import { WEST_PARK, waterBarriers, nearestChest, nextCrossing } from './js/systems/harbour-route.js';
import { westernHarbour } from './js/art/western-harbour.js';
import { configureSession } from './js/app/session-modes.js';
import { completeChest } from './js/systems/mission-system.js';
import { GAME_CONFIG } from './js/app/config.js';

globalThis.matchMedia = () => ({ matches: true });
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null }, configurable: true });
const { MAP, CHEST_SPOTS, FERRY_PIERS } = await import('./js/world.js');
const original = [
  [-68,110], [28.5,-69.5], [-86,106], [-20,106], [-24,93], [42,98], [-33,-20], [-18,8],
  [-28,-60], [-52,-127], [-72,-115], [-11,-194], [26,-192], [-42,235], [-8,237], [46,256],
  [-48,108], [-60,93], [-20,24], [19,60], [24,122], [-66,40], [22,-6], [18.5,-68],
  [4,108], [14,257], [-73,-54], [70,-15],
];
assert.deepEqual(CHEST_SPOTS.slice(0, 28).map(({ x, z }) => [x,z]), original);
assert.equal(CHEST_SPOTS.length, 30);
assert.equal(CHEST_SPOTS.filter(c => c.z >= WEST_PARK.seaZ).length, 5);
const chests = CHEST_SPOTS.map((position, index) => ({ position, userData: { index } }));
for (const [mode, total] of Object.entries({ quick: 3, practice: 5, full: 16, grand: 30, teacher: 16, explore: 0 })) {
  const state = { chestsOpened: 0 };
  configureSession(state, chests, mode);
  assert.equal(state.chestGoal, total);
  assert.deepEqual(chests.filter(c => c.visible && c.userData.active).map(c => c.userData.index),
    Array.from({ length: total }, (_, i) => i));
  for (let i = 1; i <= total; i++) {
    assert.deepEqual(completeChest(state, total), { complete: i === total, remaining: total - i });
  }
  completeChest(state, total);
  assert.equal(state.chestsOpened, total);
}
configureSession({}, chests, 'grand');
assert.equal(nearestChest({x:-83,z:-225}, chests), chests[28]);
assert.equal(nearestChest({x:-82,z:207}, chests), chests[29]);
assert.equal(nearestChest({x:-82,z:207}, [chests[2],chests[15]]), chests[15], 'do not suggest swimming');
assert.equal(nextCrossing({x:-42,z:230}, chests[2].position, [], FERRY_PIERS).x, -42);
assert.equal(nextCrossing({x:-86,z:109}, chests[29].position, [], FERRY_PIERS).x, -86);

const park = westernHarbour();
let triangles = 0;
for (const g of [park.promenade, park.tower, park.entrance]) {
  assert.equal(g.children.length, 1, 'one batch per occlusion unit');
  const { geometry, material } = g.children[0];
  triangles += geometry.attributes.position.count / 3;
  assert(geometry.attributes.position.array.every(Number.isFinite) && !material.map);
  geometry.dispose();
  material.dispose();
}
assert(triangles < 4000);
const radius = GAME_CONFIG.playerRadius;
const overlaps = (x, z, c) => x > c.minX - radius && x < c.maxX + radius && z > c.minZ - radius && z < c.maxZ + radius;
for (const point of CHEST_SPOTS) assert(![...waterBarriers(), ...park.solids].some(c => overlaps(point.x, point.z, c)));
console.log('30 chests, 5 island, original 28 stable, six session modes; park:', triangles, 'triangles');

// Flood the real collision layout at half-metre resolution, using the same
// expanded rectangles as tryMove. Check off-grid end points exactly too.
function auditMap({ colliders, spawns, stations, points, ferry, spawn }) {
  const step = 0.5;
  const nx = (MAP.maxX - MAP.minX) / step + 1, nz = (MAP.maxZ - MAP.minZ) / step + 1;
  const grid = new Uint8Array(nx * nz);
  const index = (x, z) => Math.round((x - MAP.minX) / step) + nx * Math.round((z - MAP.minZ) / step);
  for (const c of colliders) {
    const x0 = Math.max(0, Math.floor((c.minX - radius - MAP.minX) / step));
    const z0 = Math.max(0, Math.floor((c.minZ - radius - MAP.minZ) / step));
    const x1 = Math.min(nx - 1, Math.ceil((c.maxX + radius - MAP.minX) / step));
    const z1 = Math.min(nz - 1, Math.ceil((c.maxZ + radius - MAP.minZ) / step));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      if (overlaps(i * step + MAP.minX, j * step + MAP.minZ, c)) grid[j * nx + i] = 1;
    }
  }
  const visit = ({x,z}, tag) => {
    const q = new Int32Array(grid.length);
    let read = 0, write = 0;
    const add = id => { if (grid[id] === 0) { grid[id] = tag; q[write++] = id; } };
    add(index(x,z));
    while (read < write) {
      const id = q[read++];
      if (id % nx) add(id - 1);
      if (id % nx < nx - 1) add(id + 1);
      if (id >= nx) add(id - nx);
      if (id < grid.length - nx) add(id + nx);
    }
    return write;
  };
  const kowloon = visit(spawn, 2), island = visit(ferry[0], 3);
  assert(kowloon > 30000 && island > 12000, 'two substantial disconnected shores');
  const check = ({x,z}, label) => {
    const tagged = z >= WEST_PARK.seaZ ? 3 : 2;
    const obstacle = colliders.find(c => overlaps(x,z,c));
    assert(!obstacle, label + ' blocked: ' + JSON.stringify({ x,z,obstacle }));
    assert.equal(grid[index(x,z)], tagged, label + ' disconnected: ' + x + ', ' + z);
  };
  assert.deepEqual(points, CHEST_SPOTS.map(({x,z}) => ({x,z})));
  assert.deepEqual(ferry, FERRY_PIERS.map(p => ({ x:p.destX, z:p.destZ })));
  assert.deepEqual(spawn, { x:0, z:-15 });
  check(spawn, 'actual start');
  points.forEach((p,i) => check(p, 'chest ' + i));
  spawns.forEach((p,i) => check(p, 'MTR spawn ' + i));
  ferry.forEach((p,i) => check(p, 'ferry spawn ' + i));
  FERRY_PIERS.forEach((p,i) => check(p, 'boarding ' + i));
  for (const s of stations) {
    const guide = nextCrossing({x:s.spawnX,z:s.spawnZ}, s.isHarbour ? points[1] : points[29], stations, FERRY_PIERS);
    check(guide, 'approach ' + s.name);
    assert(Math.hypot(guide.x - s.x, guide.z - s.z) < 6, 'inside station prompt');
  }
  // Follow the entire inlaid walk from the pier, through the gate and along
  // the lawn. Four-neighbour connectivity also covers the MTR and other stops.
  for (let x = -42; x >= -82; x -= 0.25) check({ x, z:234.7 }, 'pier walk');
  for (let z = 235; z >= 205; z -= 0.25) check({ x:-82, z }, 'lawn walk');
  for (const [x,z] of [[-82,200],[-105,209],[-57,209],[-42,200],[0,179]]) {
    assert.equal(grid[index(x,z)], 1, 'no walking on the harbour at ' + x + ', ' + z);
  }
  console.log('Reachable grid cells:', { kowloon, island }, 'all chests, 5 MTR arrivals and 3 ferry links');
}

if (process.argv.includes('--browser')) {
  const { createServer } = await import('node:http');
  const { createServer: makeVite } = await import('vite');
  const { default: puppeteer } = await import('puppeteer-core');
  const { browserExecutable } = await import('./browser-path.mjs');
  const { artifactPath } = await import('./test-artifacts.mjs');
  const vite = await makeVite({ cacheDir: 'node_modules/.cache/vite-island', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null } });
  const http = createServer(vite.middlewares);
  let browser;
  try {
    await new Promise((ok, fail) => http.once('error', fail).listen(0, '127.0.0.1', ok));
    const origin = 'http://127.0.0.1:' + http.address().port;
    browser = await puppeteer.launch({ headless: true, executablePath: browserExecutable(),
      args: ['--no-first-run', '--disable-background-networking', '--enable-unsafe-swiftshader'] });
    for (const touch of process.argv.includes('--touch-only') ? [true] : [false, true]) {
      const page = await browser.newPage(), errors = [], requests = [];
      page.setDefaultTimeout(80000);
      page.on('pageerror', e => errors.push(e.message));
      await page.setViewport({width:touch ? 390 : 1080, height:touch ? 844 : 700, isMobile:touch, hasTouch:touch, deviceScaleFactor:1});
      await page.setRequestInterception(true);
      page.on('request', req => {
        const url = new URL(req.url());
        requests.push(url.pathname);
        if (url.origin === origin && url.pathname.startsWith('/api/')) {
          void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
        } else if (url.origin === origin || ['data:', 'about:', 'blob:'].includes(url.protocol)) void req.continue();
        else void req.abort();
      });
      await page.evaluateOnNewDocument(() => {
        localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
        localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
          onlineScores:false, quality:'low', reducedMotion:true, musicVolume:0, effectsVolume:0,
        }));
      });
      await page.goto(origin, { waitUntil:'domcontentloaded' });
      await page.type('#player-name','IslandQA');
      const press = async selector => {
        if (!touch) return page.click(selector);
        // Wait for the mobile quiz sheet to settle before aiming at an answer.
        await page.waitForFunction(selector => {
          const el = document.querySelector(selector);
          if (!el || el.disabled) return false;
          if (el.closest('.quiz-card, .result-card')?.getAnimations().some(a => a.playState === 'running' &&
              a.effect.getTiming().iterations !== Infinity)) return false;
          const r = el.getBoundingClientRect();
          return !!el.closest('.diff-btn') || el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
        }, {}, selector);
        if (!selector.includes('data-choice-index')) return page.tap(selector);
        const [x,y] = await page.$eval(selector, button => {
          const r = button.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        });
        return page.touchscreen.tap(x,y);
      };
      await press('[data-session="grand"]');
      assert(!requests.some(u => /\.glb$|\/(main|world|western-harbour)\.js$/.test(u)), 'no city assets before start');
      if (touch) await page.tap('#start-btn');
      else await press('#start-btn');
      await page.waitForFunction(() => window.__dg?.state.phase === 'play');
      const layout = await page.evaluate(() => {
        const { girl, world, chests, MTR_STATIONS, FERRY_PIERS, state } = window.__dg;
        const point = ({x,z}) => ({x,z});
        if (state.chestGoal !== 30 || chests.some((c,i) => !c.userData.active || c.userData.index !== i)) throw Error('Grand activation');
        return {
          spawn: point(girl.position), points: chests.map(c => point(c.position)),
          stations: MTR_STATIONS, colliders: world.colliders,
          spawns: MTR_STATIONS.map(s => ({x:s.spawnX,z:s.spawnZ})),
          ferry: FERRY_PIERS.map(p => ({x:p.destX,z:p.destZ})),
        };
      });
      auditMap(layout);

      // Real interactions and DOM answers. Fast-forward only the 1.3 s answer
      // feedback during the old route, rather than setting progress or points.
      const prior = await page.evaluate(async () => {
        const dg = window.__dg, { girl, chests, state, quiz } = dg;
        const delay = window.setTimeout;
        const wait = () => new Promise(ok => delay(ok, 0));
        const scores = [];
        try {
          window.setTimeout = (fn, ms, ...args) => delay(fn, ms === 1300 ? 0 : ms, ...args);
          for (let i = 0; i < 28; i++) {
            girl.position.copy(chests[i].position);
            dg.doInteract('KeyE');
            if (state.phase !== 'quiz' || quiz.chest !== chests[i]) throw Error('Cannot open original chest ' + i);
            for (let n = 0; n < 3; n++) {
              document.querySelectorAll('#quiz-answers .answer-btn')[quiz.current.c].click();
              await wait();
            }
            if (state.phase !== 'result' || state.chestsOpened !== i+1 || quiz.correct !== 3) throw Error('Progress ' + i);
            scores.push(state.score);
            document.querySelector('#chest-continue-btn').click();
            if (state.phase !== 'play') throw Error('Early victory ' + i);
          }
        } finally { window.setTimeout = delay; }
        return scores;
      });
      assert(prior.every((s,i) => s > (prior[i-1] ?? 0)), 'all prior chests rewarded');

      for (const i of [28,29]) {
        await page.evaluate(index => {
          const { girl, chests } = window.__dg;
          girl.position.copy(chests[index].position);
        }, i);
        await page.waitForFunction(i => window.__dg.state.nearChest?.userData.index === i, {}, i);
        if (i === 29) {
          await page.evaluate(async () => {
            const dg = window.__dg;
            window.__camLock = true;
            dg.camera.position.set(-91, 11.8, 189);
            dg.camera.lookAt(-79, 3.0, 215);
            await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
          });
          await page.screenshot({ path: artifactPath('island-' + (touch ? 'phone' : 'desktop') + '.png') });
          await page.evaluate(() => { window.__camLock = false; });
        }
        if (touch) await page.tap('#action-btn');
        else await page.keyboard.press('e');
        for (let n = 0; n < 3; n++) {
          await page.waitForFunction(n => window.__dg.state.phase === 'quiz' && window.__dg.quiz.index === n, {}, n);
          const correct = await page.evaluate(() => window.__dg.quiz.current.c);
          await press('#quiz-answers [data-choice-index="' + correct + '"]');
          await page.waitForFunction(n => window.__dg.quiz.correct === n + 1, { timeout: 4000 }, n).catch(async err => {
            const state = await page.evaluate(() => [window.__dg.state.phase, window.__dg.quiz.index,
              window.__dg.quiz.correct, document.getElementById('quiz-feedback').textContent]);
            throw Error('Answer ' + i + '/' + n + ': ' + JSON.stringify(state) + ' ' + err.message);
          });
        }
        await page.waitForFunction(() => window.__dg.state.phase === 'result');
        const result = await page.evaluate(() => ({
          text:document.getElementById('chest-result-text').innerText, hud:document.getElementById('hud-chests').innerText,
          opened:window.__dg.state.chestsOpened, score:window.__dg.state.score,
        }));
        assert.equal(result.opened, i+1);
        assert(result.score > prior.at(-1) && result.hud.includes((i+1)+' / 30') &&
          result.text.includes('Perfect Bonus') && result.text.includes('Chests left: '+(29-i)), JSON.stringify(result));
        prior.push(result.score);
        await press('#chest-continue-btn');
        await page.waitForFunction(phase => window.__dg.state.phase === phase, {}, i === 29 ? 'victory' : 'play');
      }
      const victory = await page.evaluate(() => {
        const { state, chests } = window.__dg;
        return [state.chestsOpened, state.streak, chests.every(c => c.userData.opened), !document.getElementById('victory-screen').classList.contains('hidden')];
      });
      assert.deepEqual(victory, [30,90,true,true]);
      assert.deepEqual(errors, []);
      console.log(touch ? 'phone' : 'desktop', 'Grand 30/30 · 90 answers · no early victory, both new bonuses and victory passed');
      await page.close();
    }
  } finally {
    await browser?.close();
    http.close();
    await vite.close();
  }
}
