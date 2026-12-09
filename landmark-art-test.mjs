import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createDgjsExterior, createStarFerryExterior, createTstFerryTerminal, crossingGeometry, createHongKongRidge, createPeakTowerExterior,
} from './js/art/hk-landmark-models.js';

function triangleCount(group) {
  let triangles = 0;
  group.traverse(part => {
    if (!part.isMesh) return;
    const { geometry } = part;
    const { position, normal, color } = geometry.attributes;
    assert.equal(position.count, color.count);
    assert.equal(position.count, normal.count);
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(!part.material.map, 'architecture must not load a texture');
    triangles += (geometry.index?.count ?? position.count) / 3;
  });
  return triangles;
}

const models = [
  [createDgjsExterior, 'dgjs-jordan-exterior', 8000, 30.5, 15.5],
  [createTstFerryTerminal, 'kowloon-star-ferry-terminal', 2500, 14, 14],
  [createStarFerryExterior, 'victoria-harbour-star-ferry', 3000, 14, 4],
  [createPeakTowerExterior, 'peak-tower-victoria-gap', 900, 17, 7],
];
for (const [create, name, budget, maxWidth, maxDepth] of models) {
  const model = create();
  assert.equal(model.name, name);
  assert.equal(model.children.length, 2, name + ' draw-call budget');
  const triangleTotal = triangleCount(model);
  assert.ok(triangleTotal > 0 && triangleTotal <= budget, name + ' triangle budget: ' + triangleTotal);
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  assert.ok(size.x > 0 && size.x <= maxWidth && size.z > 0 && size.z <= maxDepth, name + ' footprint');
  console.log(name + ': ' + triangleTotal + ' triangles, two material batches');
}

for (const [side, name] of [['island', 'victoria-peak-ridges'], ['kowloon', 'lion-rock-ridge']]) {
  const ridge = createHongKongRidge(side);
  assert.equal(ridge.name, name);
  const n = triangleCount(ridge);
  assert.ok(n > 200 && n < 500, 'one lightweight terrain mesh: ' + n + ' triangles');
}

for (const [x, z, w, d] of [[34, -80, 4, 12.6], [0, -70.5, 15.6, 4]]) {
  const geom = crossingGeometry(x, z, w, d);
  geom.computeBoundingBox();
  const size = geom.boundingBox.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x - w) < 0.001 && Math.abs(size.z - d) < 0.001, 'crossing fills actual road span');
  const { uv, position } = geom.attributes;
  for (let i = 0; i < position.count; i++) {
    const spanCoordinate = d > w ? z - position.getZ(i) : position.getX(i) - x;
    assert.ok(Math.abs(uv.getX(i) - (0.5 + spanCoordinate / Math.max(w, d))) < 0.001,
      'stripe texture orientation follows the direction across the roadway');
  }
  geom.dispose();
}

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
      ['desktop', { width: 1366, height: 820, deviceScaleFactor: 1 }],
      ['mobile', { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
    ];
    for (const [name, viewport] of viewports) {
      const page = await browser.newPage();
      try {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.setViewport(viewport);
        await page.setRequestInterception(true);
        page.on('request', request => {
          const url = new URL(request.url());
          if (url.origin === origin || url.protocol === 'data:' || url.protocol === 'blob:') void request.continue();
          else void request.abort();
        });
        await page.goto(origin + '/?inspect=dgjs', { waitUntil: 'networkidle0', timeout: 60000 });
        await page.waitForFunction(() =>
          window.__dg?.scene.getObjectByName('dgjs-jordan-exterior') &&
          window.__dg.world.dgjsBellStand.children.some(child => !child.isMesh));
        const result = await page.evaluate(() => {
          const dg = window.__dg;
          const coords = name => dg.scene.getObjectByName(name)?.position.toArray();
          return {
            campus: coords('dgjs-jordan-exterior'),
            pier: coords('kowloon-star-ferry-terminal'),
            boat: dg.world.starFerryBoat.name,
            ridge: coords('victoria-peak-ridges'),
            lion: coords('lion-rock-ridge'),
            handbells: dg.world.dgjsBellStand.position.toArray(),
            crossing: dg.scene.getObjectByName('hk-signal-crossings')?.geometry.attributes.position.count,
            pierSpots: dg.FERRY_PIERS.map(p => [p.x, p.z, p.destX, p.destZ]),
            campusChest: dg.chests.some(chest => chest.position.x === 28.5 && chest.position.z === -69.5),
          };
        });
        assert.deepEqual(result.campus, [34, 0, -56]);
        assert.deepEqual(result.pier, [-86, 0, 120]);
        assert.deepEqual(result.handbells, [40.5, 0, -69.5]);
        assert.equal(result.boat, 'victoria-harbour-star-ferry');
        assert.deepEqual(result.ridge, [0, 0, 330]);
        assert.deepEqual(result.lion, [0, 0, -295]);
        assert.ok(result.crossing > 0);
        assert.ok(result.campusChest, 'campus treasure anchor must remain active');
        assert.deepEqual(result.pierSpots, [[-86, 109, -42, 231], [-42, 230, -86, 108], [-34, 122, -42, 231]]);
        const frames = [
          ['dgjs', name === 'mobile' ? [34, 7, -90] : [33.5, 8.4, -83.5], [34, 5.25, -58]],
          ['tsim-sha-tsui', [-87, 11, 96], [-83.6, 4.15, 122]],
          ['star-ferry', [-64, 7.5, 159], [-64, 1.8, 173.5]],
        ];
        if (name === 'desktop') {
          frames.push(['dgjs-night', [33.5, 8.4, -83.5], [34, 5.25, -58], 'night']);
          frames.push(['hong-kong-island', [-16, 24, 119], [-16, 45, 286], 'sunset']);
          frames.push(['lion-rock', [34, 27, -184], [26, 66, -298]]);
        }
        for (const [frame, cam, look, mode = 'morning'] of frames) {
          await page.evaluate((cam, look, mode) => {
            const dg = window.__dg;
            dg.world.setTimeOfDay(mode);
            dg.camera.position.set(...cam);
            dg.camera.lookAt(...look);
          }, cam, look, mode);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          await page.screenshot({ path: artifactPath('landmark-art-' + name + '-' + frame + '.png') });
        }
        assert.deepEqual(errors, []);
        console.log(name + ' rendered and kept campus/ferry anchors');
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}
console.log('Hong Kong landmark art checks passed.');
