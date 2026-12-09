import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createKowloonMosqueExterior, createStAndrewsExterior, createChungkingMansionsExterior, createHarbourCityExterior,
  createK11MuseaExterior, createRosewoodDocksideExterior, ADDED_KOWLOON_ARCHITECTURE,
} from './js/art/kowloon-architecture.js';

const sites = [
  [createKowloonMosqueExterior, [-19.8, -4], [-2.5, 11, 6], [-19.8, 6.6, -4], 5500],
  [createStAndrewsExterior, [16, -22], [-2.5, 10.5, -15], [16, 5.6, -22], 2500],
  [createChungkingMansionsExterior, [19, 72], [-8, 13, 66.5], [19, 11.75, 72], 4000],
  [createHarbourCityExterior, [-80, 40], [-47, 21, 26], [-80, 8.2, 40], 3000],
  [createK11MuseaExterior, [42, 114.6], [40, 14.5, 92], [42, 9.5, 114], 7000],
  [createRosewoodDocksideExterior, [59.5, 111.6], [113, 39, 166], [59.5, 41, 111.6], 4800],
  [createK11MuseaExterior, [42, 114.6], [38, 16.5, 147], [42, 10.5, 114], 7000, 'waterfront'],
  ...ADDED_KOWLOON_ARCHITECTURE.map((site, i) => [
    site.create, [site.x, site.z], [[2, 6.6, -7.5], [-83.5, 8.8, -207.5], [-71.5, 9.2, -186], [39, 10, 63]][i],
    [site.x, [4, 5.6, 3.8, 6.5][i], site.z], [1100, 4600, 1100, 1500][i],
  ]),
];

const landmarkIds = new Set();
for (const [create, , , , limit, alternate] of sites) {
  if (alternate) continue;
  const m = create();
  assert.ok(!landmarkIds.has(m.name), 'unique scene id');
  landmarkIds.add(m.name);
  assert.equal(m.children.length, 2, m.name + ' solid and glazing batches');
  let triangles = 0;
  m.traverse(mesh => {
    if (!mesh.isMesh) return;
    const { position, color, normal } = mesh.geometry.attributes;
    assert.equal(position.count, color.count);
    assert.equal(position.count, normal.count);
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(!mesh.material.map, m.name + ' texture-free');
    triangles += (mesh.geometry.index?.count ?? position.count) / 3;
    mesh.geometry.dispose(); mesh.material.dispose();
  });
  assert.ok(triangles > 0 && triangles <= limit, m.name + ' triangle count: ' + triangles);
  console.log(m.name + ': ' + triangles + ' triangles, two material batches');
}
const [school, lui, theatre, signal] = ADDED_KOWLOON_ARCHITECTURE;
for (const p of ADDED_KOWLOON_ARCHITECTURE) {
  const mesh = p.create();
  mesh.rotation.y = p.yaw;
  const b = new THREE.Box3().setFromObject(mesh);
  const size = b.getSize(new THREE.Vector3());
  assert.ok(size.x <= p.w && size.z <= p.d && b.min.y > -0.02, mesh.name + ' within its collider');
  mesh.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
}
assert.ok(school.x - school.w / 2 > 8 && school.z > -22 && school.z < 3, '136 Nathan is beside and south of 138 Nathan');
assert.ok(lui.x < -68 && lui.z + lui.d / 2 < -222.5, 'Lui Seng Chun is in north-west Mong Kok');
assert.ok(theatre.x > -82.8 && theatre.z - theatre.d / 2 > -168 && theatre.z < -155 && theatre.yaw === Math.PI, 'theatre fronts Waterloo and is east of the market');
assert.ok(signal.x - signal.w / 2 > 19 && signal.x + signal.w / 2 < 54 && signal.z < 91.5, 'Signal Hill sits inland, east of Chungking and west of Chatham');

if (process.argv.includes('--browser')) {
  const { createServer } = await import('vite');
  const { default: puppeteer } = await import('puppeteer-core');
  const { browserExecutable } = await import('./browser-path.mjs');
  const { artifactPath } = await import('./test-artifacts.mjs');
  const server = await createServer({
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, strictPort: true, open: false, hmr: false, watch: null },
  });
  let browser;
  try {
    await server.listen(0);
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    browser = await puppeteer.launch({
      executablePath: browserExecutable(), headless: true,
      args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--disable-background-networking'],
    });
    const viewports = [
      ['desktop', { width: 1280, height: 760, deviceScaleFactor: 1 }],
      ['mobile', { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
    ];
    const mobileHighlights = new Set(['tsim-sha-tsui-kowloon-masjid', 'tsim-sha-tsui-st-andrews', 'victoria-dockside-k11-musea', 'tsim-sha-tsui-signal-hill']);
    const names = [...landmarkIds];
    for (const [device, viewport] of viewports) {
      const page = await browser.newPage();
      try {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', msg => {
          if (msg.type() === 'error' && /THREE.WebGL|shader|context lost/i.test(msg.text())) errors.push(msg.text());
        });
        await page.setViewport(viewport);
        await page.setRequestInterception(true);
        page.on('request', req => {
          const url = new URL(req.url());
          if (url.origin === origin || url.protocol === 'data:' || url.protocol === 'blob:') void req.continue();
          else void req.abort();
        });
        await page.goto(origin + '/?inspect=dgjs', { waitUntil: 'networkidle0', timeout: 60000 });
        await page.waitForFunction(ids => ids.every(id => window.__dg?.scene.getObjectByName(id)), {}, names);
        const realMap = await page.evaluate(async ids => {
          const { scene, world, renderer } = window.__dg;
          const market = scene.getObjectByName('heritage-ymt-fruit-market');
          const office = scene.getObjectByName('heritage-ymt-red-brick');
          const theatre = scene.getObjectByName('yau-ma-tei-theatre');
          if (!market || !office || !theatre ||
            !(market.position.x < theatre.position.x && theatre.position.x < office.position.x)) {
            throw new Error('Waterloo frontage must order market, theatre, then red-brick office from west to east');
          }
          const { CHEST_SPOTS, ROADS } = await import('/js/world.js');
          return {
            positions: Object.fromEntries(ids.map(id => {
              const object = scene.getObjectByName(id);
              return [id, { p: [object.position.x, object.position.z], yaw: object.rotation.y, visible: object.visible, children: object.children.length }];
            })),
            chests: CHEST_SPOTS.map(({ x, z }) => [x, z]),
            roads: ROADS.filter(r => r.z < 200).map(({ x, z, w, d }) => [x, z, w, d]),
            box: world.colliders.map(({ minX, maxX, minZ, maxZ, lowOnly }) => [minX, maxX, minZ, maxZ, lowOnly]),
            drawCalls: renderer.info.render.calls,
          };
        }, names);
        assert.ok(realMap.drawCalls > 0, 'WebGL rendered the world');
        for (const [create, coord, eye, target, , alternate] of sites) {
          const model = create();
          const id = model.name;
          model.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
          const live = realMap.positions[id];
          assert.deepEqual(live.p, coord);
          assert.ok(live.visible && live.children === 2);
          const [x, z] = coord;
          const box = realMap.box.find(([a, b, c, d, low]) => !low && Math.abs((a + b) / 2 - x) < 0.01 && Math.abs((c + d) / 2 - z) < 0.01);
          assert.ok(box, id + ' has a solid site footprint');
          assert.ok(!realMap.chests.some(([cx, cz]) => cx >= box[0] && cx <= box[1] && cz >= box[2] && cz <= box[3]), id + ' cannot trap an existing chest');
          assert.ok(!realMap.roads.some(([rx, rz, w, d]) => box[0] < rx + w / 2 && box[1] > rx - w / 2 && box[2] < rz + d / 2 && box[3] > rz - d / 2), id + ' must stay off a road');
          if (device === 'mobile' && (!mobileHighlights.has(id) || alternate)) continue;
          await page.evaluate(async ([look, from]) => {
            const dg = window.__dg;
            window.__camLock = true;
            dg.camera.position.set(...from);
            dg.camera.lookAt(...look);
            await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
          }, [target, eye]);
          await page.screenshot({ path: artifactPath('architecture-' + device + '-' + id + (alternate ? '-' + alternate : '') + '.png') });
        }
        const at = id => realMap.positions[id];
        assert.ok(at('tsim-sha-tsui-kowloon-masjid').p[0] < 0 && at('tsim-sha-tsui-kowloon-masjid').yaw > 0, 'mosque fronts Nathan from the west');
        assert.ok(at('tsim-sha-tsui-chungking-mansions').p[0] > 0 && at('tsim-sha-tsui-chungking-mansions').yaw < 0, 'Chungking fronts Nathan from the east');
        assert.ok(at('tsim-sha-tsui-harbour-city').p[0] < -68 && at('tsim-sha-tsui-harbour-city').yaw > 0, 'Harbour City fronts Canton from the harbour side');
        assert.ok(at('victoria-dockside-k11-musea').p[1] > 104.5 && at('victoria-dockside-rosewood').p[0] > at('victoria-dockside-k11-musea').p[0], 'Victoria Dockside pair stays on the seafront');
        assert.deepEqual(errors, []);
        console.log(device + ': all ten buildings render offline; colliders miss existing chests and major roads');
      } finally { await page.close(); }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}
