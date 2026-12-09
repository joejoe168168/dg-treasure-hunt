import assert from 'node:assert/strict';
import * as THREE from 'three';

const baseline = process.argv.includes('--baseline');
const browserMode = baseline || process.argv.includes('--browser');
const caseViews = [
  { key: 'ymt-police', model: 'heritage-ymt-police', origin: [-51, 0, -137], camera: [-40, 5.8, -121], look: [-51, 4.6, -135], mobileCamera: [-38, 7, -115], mobileLook: [-51, 4.8, -135] },
  { key: 'fruit-market', model: 'heritage-ymt-fruit-market', origin: [-94.3, 0, -160.4], camera: [-85, 6.2, -144], look: [-94.3, 3.1, -157.9], mobileCamera: [-85.5, 7.4, -140.2], mobileLook: [-94.3, 3.1, -157.9] },
  { key: 'red-brick-building', model: 'heritage-ymt-red-brick', origin: [-48.6, 0, -161.3], camera: [-38, 6.5, -169], look: [-48.6, 3.65, -161.3], mobileCamera: [-35.5, 7.0, -168], mobileLook: [-48.6, 4.1, -161.3] },
  { key: 'clock-tower', model: 'heritage-tst-clock-tower', origin: [-68, 0, 118], camera: [-56, 17.6, 86], look: [-68, 16.0, 118], mobileCamera: [-53, 16.5, 83], mobileLook: [-69, 16.3, 117] },
  { key: 'temple-street', model: 'heritage-temple-gateway', origin: [-28, 0, -44], camera: [-28, 4.6, -27], look: [-28, 3.65, -56], mobileCamera: [-28, 4.9, -26], mobileLook: [-28, 3.68, -54], mode: 'night' },
  { key: 'ladies-market', model: 'heritage-ladies-market', origin: [26, 0, 0], camera: [26, 3.0, -181], look: [26, 2.2, -199], mobileCamera: [26, 3.15, -179], mobileLook: [26, 2.25, -198], mode: 'sunset' },
];

function measureGeometry(root) {
  let triangles = 0;
  let calls = 0;
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    calls++;
    assert.ok(!mesh.material.map, 'market art remains texture-free');
    const { attributes, index } = mesh.geometry;
    assert.ok(attributes.position.array.every(Number.isFinite));
    triangles += (index?.count ?? attributes.position.count) / 3;
  });
  return { triangles, calls };
}

if (!baseline) {
  const {
    createYauMaTeiPoliceExterior, createFruitMarketExterior, createYauMaTeiRedBrickExterior, createHeritageClockTower, createTempleStreetGate,
    createStreetMarket, MARKET_PITCHES,
  } = await import('./js/art/heritage-streets.js');
  for (const [model, limit, maxCalls, bounds] of [
    [createYauMaTeiPoliceExterior(), 6000, 2, { min: [-9.5, -0.1, -5.25], max: [9.5, 10.5, 5.25] }],
    [createFruitMarketExterior(), 7000, 2, { min: [-10, -0.1, -6.5], max: [10, 8, 6.5] }],
    [createYauMaTeiRedBrickExterior(), 4500, 2, { min: [-4.6, -0.1, -4], max: [4.6, 8, 4] }],
    [createHeritageClockTower(), 8000, 2, { min: [-3.25, -0.1, -3.25], max: [3.25, 40, 3.25] }],
    [createTempleStreetGate(), 4800, 2, { min: [-5.7, -0.1, -2.1], max: [5.7, 9.2, 2.1] }],
    [createStreetMarket('temple'), 8000, 3],
    [createStreetMarket('ladies'), 8000, 3],
  ]) {
    const detail = measureGeometry(model);
    assert.ok(detail.triangles > 0 && detail.triangles <= limit, model.name + ' triangle budget: ' + detail.triangles);
    assert.ok(detail.calls <= maxCalls, model.name + ' draw calls: ' + detail.calls);
    if (bounds) {
      const box = new THREE.Box3().setFromObject(model);
      assert.ok(box.min.toArray().every((n, i) => n >= bounds.min[i] - 1e-4), model.name + ' bounds ' + box.min.toArray());
      assert.ok(box.max.toArray().every((n, i) => n <= bounds.max[i] + 1e-4), model.name + ' bounds ' + box.max.toArray());
    }
    console.log(model.name + ' ' + JSON.stringify(detail));
  }
  assert.deepEqual(MARKET_PITCHES.temple.map(p => [p.x, p.z]), Array.from({ length: 10 }, (_, i) =>
    [i % 2 === 0 ? -33.2 : -22.8, -104 + i * 6]));
  assert.deepEqual(MARKET_PITCHES.ladies.map(p => [p.x, p.z]), Array.from({ length: 8 }, (_, i) =>
    [26 + (i % 2 === 0 ? -4.2 : 4.2), -205 + (i >> 1) * 6.2]));
}

if (browserMode) {
  const { createServer } = await import('vite');
  const { default: puppeteer } = await import('puppeteer-core');
  const { browserExecutable } = await import('./browser-path.mjs');
  const { artifactPath } = await import('./test-artifacts.mjs');
  const server = await createServer({
    logLevel: 'error', server: { host: '127.0.0.1', port: 0, strictPort: true, hmr: false, watch: null },
  });
  let browser;
  try {
    await server.listen(0);
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    browser = await puppeteer.launch({
      executablePath: browserExecutable(), headless: true,
      args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--disable-background-networking'],
    });
    for (const [name, viewport] of [
      ['desktop', { width: 1366, height: 820, deviceScaleFactor: 1 }],
      ['touch', { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
    ]) {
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
        await page.goto(origin + '/?inspect=ymt', { waitUntil: 'networkidle0', timeout: 60000 });
        await page.waitForFunction(() => window.__dg?.renderer.info.render.calls > 0);
        const expected = await page.evaluate(views => {
          const dg = window.__dg;
          document.activeElement?.blur();
          dg.girl.visible = false;
          return {
            software: dg.gpuCapabilities.software,
            worlds: views.map(v => dg.scene.getObjectByName(v.model)?.position.toArray() ?? null),
            chests: [[-52, -127], [-72, -115], [26, -192], [-28, -60]]
              .every(([x, z]) => dg.chests.some(chest => chest.position.x === x && chest.position.z === z)),
            colliders: [[-51, -137, 19, 10.5, false], [-94.3, -160.4, 20, 13, false], [-48.6, -161.3, 8, 8.6, false],
              [-68, 118, 6.5, 6.5, false], [-32.5, -44, 1.2, 1.2, false], [-23.5, -44, 1.2, 1.2, false],
              [-33.2, -104, 3.4, 2.4, true], [21.8, -205, 2.5, 4.2, true]].every(([x,z,w,d,low]) =>
              dg.world.colliders.some(c => c.minX === x - w / 2 && c.maxX === x + w / 2 &&
                c.minZ === z - d / 2 && c.maxZ === z + d / 2 && c.lowOnly === low)),
          };
        }, caseViews);
        assert.ok(expected.chests, 'all route-linked chest anchors remain');
        if (!baseline) assert.ok(expected.colliders, 'retained landmarks and market collisions');
        if (!baseline) assert.deepEqual(expected.worlds, caseViews.map(v => v.origin), 'all new art is placed at actual game anchors');

        const metric = [];
        for (const view of caseViews) {
          const sample = await page.evaluate(async (v, phone) => {
            const dg = window.__dg;
            dg.world.setTimeOfDay(v.mode || 'morning');
            dg.camera.position.set(...(phone ? v.mobileCamera : v.camera));
            dg.camera.lookAt(...(phone ? v.mobileLook : v.look));
            // Let the new camera render several frames, then sample only visible scene work.
            for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
            const first = performance.now();
            for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
            const info = dg.renderer.info;
            return {
              calls: info.render.calls, triangles: info.render.triangles,
              geometries: info.memory.geometries, textures: info.memory.textures,
              fps: Math.round(100000 / (performance.now() - first)) / 10,
            };
          }, view, name === 'touch');
          assert.ok(sample.calls > 0, view.key + ' render has a scene');
          if (!baseline) {
            assert.ok(sample.calls <= 1100, view.key + ' scene draw-call budget');
            assert.ok(sample.geometries <= 1000 && sample.textures <= 100, view.key + ' scene memory budget');
          }
          metric.push([view.key, sample]);
          await page.screenshot({ path: artifactPath('heritage-' + (baseline ? 'before' : 'after') + '-' + name + '-' + view.key + '.png') });
        }
        if (!baseline && name === 'desktop') {
          await page.evaluate(() => {
            const { camera, world } = window.__dg;
            world.setTimeOfDay('morning');
            camera.position.set(-61, 20, 80);
            camera.lookAt(-68, 18.94, 117);
          });
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          await page.screenshot({ path: artifactPath('heritage-feature-clock-tower.png') });
        }
        assert.deepEqual(errors, []);
        console.log(name + ' ' + (expected.software ? 'software WebGL' : 'hardware WebGL') + ' ' + JSON.stringify(metric));
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}
console.log('Kowloon heritage art verification passed.');
