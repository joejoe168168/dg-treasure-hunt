// Geometry audit uses the actual production collision boxes, not a second map.
// Cells are 25 cm apart; each obstacle is expanded by the game's player radius
// exactly as in tryMove. Only cardinal links are connected (no corner cutting).
import { GAME_CONFIG } from './js/app/config.js';

export function readPlaces() {
  const { MAP, world, interactions, MTR_STATIONS, FERRY_PIERS, PHOTO_SPOTS, girl, stars, coins, gifts, foodStalls } = window.__dg;
  const xy = ({ x, z }) => ({ x, z });
  return { map: MAP, spawn: xy(girl.position),
    colliders: world.colliders.map(({ minX, minZ, maxX, maxZ }) => ({ minX, minZ, maxX, maxZ })),
    targets: interactions.entries.map(({ kind, root, distance }, i) => ({
      kind, i, ...xy(root.position), name: root.userData.hint || kind + ':' + i, distance,
    })),
    photos: PHOTO_SPOTS.map(({ x, z, name }) => ({ x, z, name })),
    arrivals: [
      ...MTR_STATIONS.map(({ spawnX: x, spawnZ: z, name }) => ({ x, z, name, kind: 'mtr' })),
      ...FERRY_PIERS.map(({ destX: x, destZ: z, id }) => ({ x, z, name: id, kind: 'ferry' })),
    ],
    collectables: [
      ...stars.map(({ position }) => ({ ...xy(position), kind: 'star', radius: 2.8 })),
      ...coins.map(({ position }) => ({ ...xy(position), kind: 'coin', radius: 2.6 })),
      ...gifts.map(({ position }, index) => ({ ...xy(position), kind: 'gift', radius: 2.8, index })),
      ...foodStalls.map((s, index) => ({ ...xy(s), kind: 'food', radius: 2.6, index, name: s.name })),
    ],
  };
}

const stride = 4;
const directions = [
  { dx: 0, dz: 1, key: 'ArrowUp' }, { dx: 1, dz: 0, key: 'ArrowLeft' },
  { dx: -1, dz: 0, key: 'ArrowRight' }, { dx: 0, dz: -1, key: 'ArrowDown' },
];
const ranges = { chest: 3.3, npc: 2.8, dog: 2.5, cat: 2.7, bell: 4.5, gate: 2.1, mtr: 6, ferry: 7.8 };
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function auditRoutes(data) {
  const { map, colliders, spawn, targets, photos, arrivals, collectables } = data;
  const width = (map.maxX - map.minX) * stride + 1;
  const height = (map.maxZ - map.minZ) * stride + 1;
  const cells = new Uint8Array(width * height);
  const gridX = x => (x - map.minX) * stride;
  const gridZ = z => (z - map.minZ) * stride;
  const cell = ({ x, z }) => Math.round(gridZ(z)) * width + Math.round(gridX(x));
  const inside = (x, z) => x >= map.minX && x <= map.maxX && z >= map.minZ && z <= map.maxZ;
  const r = GAME_CONFIG.playerRadius;
  for (const c of colliders) {
    const x1 = Math.max(0, Math.floor(gridX(c.minX - r)) + 1);
    const x2 = Math.min(width - 1, Math.ceil(gridX(c.maxX + r)) - 1);
    if (x2 < x1) continue;
    const z1 = Math.max(0, Math.floor(gridZ(c.minZ - r)) + 1);
    const z2 = Math.min(height - 1, Math.ceil(gridZ(c.maxZ + r)) - 1);
    for (let iz = z1; iz <= z2; iz++) cells.fill(1, iz * width + x1, iz * width + x2 + 1);
  }

  const queue = new Int32Array(cells.length);
  function flood(point, label) {
    let tail = 0;
    function visit(i) {
      if (!cells[i]) { cells[i] = label; queue[tail++] = i; }
    }
    visit(cell(point));
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      if (i % width) visit(i - 1);
      if (i % width < width - 1) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i < cells.length - width) visit(i + width);
    }
    return tail;
  }

  function reach(spot, radius, usable = () => true) {
    let best = null;
    const cx = gridX(spot.x), cz = gridZ(spot.z), span = radius * stride;
    for (let iz = Math.max(0, Math.floor(cz - span)); iz <= Math.min(height - 1, cz + span); iz++) {
      for (let ix = Math.max(0, Math.floor(cx - span)); ix <= Math.min(width - 1, cx + span); ix++) {
        const region = cells[iz * width + ix];
        if (region < 2) continue;
        const position = { x: map.minX + ix / stride, z: map.minZ + iz / stride };
        const d = distance(position, spot);
        if (d < radius && (!best || d < best.d) && usable(position)) best = { ...position, d, region };
      }
    }
    return best;
  }

  const mainlandCells = flood(spawn, 2);
  // Only seed Central after finding a reachable mainland entrance. Use each
  // actual landing, not an arbitrary free tile in the middle of the island.
  const badLandings = arrivals.filter(a => !inside(a.x, a.z) || colliders.some(c =>
    a.x > c.minX - r && a.x < c.maxX + r && a.z > c.minZ - r && a.z < c.maxZ + r));
  const mainlandMtr = targets.some(t => t.kind === 'mtr' && reach(t, ranges.mtr));
  const mainlandFerry = targets.some(t => t.kind === 'ferry' && reach(t, ranges.ferry));
  let islandCells = 0;
  for (const arrival of arrivals) {
    if (badLandings.includes(arrival)) continue;
    if ((arrival.kind === 'mtr' ? mainlandMtr : mainlandFerry) && !cells[cell(arrival)]) {
      islandCells += flood(arrival, 3);
    }
  }
  const locations = [
    ...targets.map(t => ({ ...t, radius: ranges[t.kind] })),
    ...photos.map((p, i) => ({ ...p, kind: 'photo', i, radius: 1.5 })),
    ...collectables.map((p, i) => ({ ...p, i, name: p.name || p.kind + ':' + (p.index ?? i) })),
  ];
  const counts = {};
  const blocked = [];
  for (const t of locations) {
    const count = counts[t.kind] ??= { reachable: 0, total: 0 };
    count.total++;
    t.reach = reach(t, t.radius);
    if (t.reach) count.reachable++;
    else blocked.push(t);
  }

  // Seek an approach that also clears higher-priority proximity prompts.
  const order = ['chest', 'bell', 'ferry', 'gate', 'npc', 'dog', 'cat', 'mtr'];
  const registered = locations.filter(t => t.kind in ranges);
  for (const t of registered) {
    const conflicts = registered.filter(p => p !== t &&
      order.indexOf(p.kind) <= order.indexOf(t.kind) && distance(p, t) < p.radius + t.radius + .7);
    t.prompt = reach(t, t.radius, pos => conflicts.every(p => distance(pos, p) >= p.radius + .7));
  }

  // Each measured segment starts on dry, reachable ground. Stand outside the
  // trigger, then use ordinary arrow or touchscreen input for the approach.
  const routes = [];
  for (const t of locations.filter(t => t.kind === 'photo' ||
      (t.kind === 'chest' && t.i === 9) || (t.kind === 'gift' && (t.index === 8 || t.index === 9)) ||
      (t.kind === 'food' && t.index === 6))) {
    if (!t.reach) continue;
    let route = null;
    // Approach the bank from along the pavement instead of through the tram line.
    const choices = t.kind === 'photo' && t.name.includes('Bank of China')
      ? [...directions].sort((a, b) => Math.abs(a.dz) - Math.abs(b.dz)) : directions;
    for (const { dx, dz, key } of choices) {
      for (let step = 1; step <= 12 * stride; step++) {
        const length = step / stride;
        const start = { x: t.reach.x - dx * length, z: t.reach.z - dz * length };
        if (!inside(start.x, start.z) || cells[cell(start)] !== t.reach.region) break;
        if (photos.some(p => p.name !== t.name && distance(p, start) < 1.8)) break;
        if (distance(start, t) > t.radius + 1 && (!route || length > route.length)) {
          route = { ...t, start, length, key, dx, dz };
        }
      }
    }
    if (route) routes.push(route);
  }
  return { counts, blocked, badLandings, mainlandCells, islandCells, mainlandMtr, mainlandFerry, routes,
    targets: registered };
}
// Diagnostic start points are set per segment; the approach is driven by real
// keyboard/joystick events. No changes to collision, camera, score or rewards.
export async function walkRegions(page, cdp, { touch, height }) {
  const data = await page.evaluate(readPlaces);
  const { targets, routes, ...summary } = auditRoutes(data);
  console.log('reachability', JSON.stringify(summary));
  if (summary.blocked.length || summary.badLandings.length || !summary.mainlandMtr ||
      !summary.mainlandFerry || !summary.islandCells) throw new Error('Unreachable map target');
  if (routes.length !== data.photos.length + 4) throw new Error('Missing an approach to a route');
  const results = [];
  const thumb = { x: 74, y: height - 80, id: 1 };
  const joystick = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  for (const route of routes) {
    await page.evaluate(p => window.__dg.girl.position.set(p.x, 0, p.z), route.start);
    await page.keyboard.press('r');
    await page.evaluate(() => new Promise(done => {
      let n = 5;
      const warm = () => --n ? requestAnimationFrame(warm) : done();
      requestAnimationFrame(warm);
    }));
    if (touch) {
      await joystick('touchStart', [thumb]);
      await joystick('touchMove', [{ ...thumb, x: thumb.x - route.dx * 57, y: thumb.y - route.dz * 57 }]);
    } else await page.keyboard.down(route.key);
    const result = await page.evaluate(route => new Promise(resolve => {
      const { girl, state, chests, gifts, foodStalls, album, renderer } = window.__dg;
      const programs = renderer.info.programs.length;
      const frames = [], tasks = [];
      const observer = new PerformanceObserver(list => {
        for (const e of list.getEntries()) tasks.push(e.duration);
      });
      observer.observe({ type: 'longtask' });
      const began = performance.now();
      let last, earned = false, tail = 3;
      function sample() {
        const t = performance.now();
        if (last != null) frames.push(t - last);
        last = t;
        if (route.kind === 'photo') earned ||= album.some(s => s.name === route.name && s.image);
        if (route.kind === 'chest') earned ||= state.nearChest === chests[route.i];
        if (route.kind === 'gift') earned ||= gifts[route.index].userData.taken;
        if (route.kind === 'food') earned ||= foodStalls[route.index].eaten;
        if ((!earned || --tail > 0) && t - began < 5000) return requestAnimationFrame(sample);
        observer.disconnect();
        const moved = Math.hypot(girl.position.x - route.start.x, girl.position.z - route.start.z);
        frames.sort((a, b) => a - b);
        resolve({ name: route.name, earned, meters: +moved.toFixed(1), frames: frames.length,
          p95: +(frames[Math.ceil(frames.length * .95) - 1] || 0).toFixed(1),
          max: +(frames.at(-1) || 0).toFixed(1), longTasks: tasks.length,
          newShaders: renderer.info.programs.length - programs });
      }
      requestAnimationFrame(sample);
    }), route);
    if (touch) await joystick('touchEnd', []);
    else await page.keyboard.up(route.key);
    console.log('region', JSON.stringify(result));
    results.push(result);
  }
  const photos = await page.evaluate(() => window.__dg.album.map(s => {
    if (!s.image || !s.thumbnail) return false;
    // Only read pixels after the performance measurement, never in gameplay.
    const { width, height } = s.thumbnail;
    const pixels = s.thumbnail.getContext('2d').getImageData(0, 0, width, height).data;
    return pixels.some((v, i) => i % 4 === 0 && v !== pixels[0]);
  }));
  const misses = await page.evaluate(async targets => {
    const { state, girl, interactions, chests, npcs } = window.__dg;
    const misses = [];
    const wait = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (const t of targets) {
      const p = t.prompt || t.reach;
      const { ref } = interactions.entries[t.i];
      const matched = () => {
        const prompt = document.querySelector('#interact-prompt:not(.hidden)');
        const keys = t.kind === 'npc' ? 'T Enter' : 'E Enter';
        if (prompt?.getAttribute('aria-keyshortcuts') !== keys) return false;
        if (t.kind === 'chest') return state.nearChest === ref && chests.includes(ref);
        if (t.kind === 'npc') return state.nearNpc === ref && npcs.includes(ref) && ref.model.userData.parts.body.visible;
        if (t.kind === 'mtr') return state.nearMtr === ref;
        if (t.kind === 'ferry') return state.nearFerry === ref;
        return state['near' + t.kind[0].toUpperCase() + t.kind.slice(1)];
      };
      for (let attempt = 0; attempt < 2; attempt++) {
        girl.position.set(p.x, 0, p.z);
        await wait();
        if (matched()) break;
      }
      if (!matched()) misses.push({ name: t.name, approach: p, hadClearApproach: !!t.prompt });
    }
    return misses;
  }, targets);
  console.log('region summary', JSON.stringify({ approaches: results.filter(r => r.earned).length,
    images: photos.filter(Boolean).length, prompts: targets.length - misses.length, misses }));
  if (results.some(r => !r.earned || r.meters < 1) || photos.length !== data.photos.length ||
      !photos.every(Boolean) || misses.length) throw new Error('Region walk or prompt failed');
}
