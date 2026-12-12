// Capture scenic screenshots of all 4 HK districts + 5 DGJS character shapes.
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';
import { artifactPath } from './test-artifacts.mjs';

const VIEWS = [
  { name: 'shot-a-start', ui: true },
  { name: 'shot-b-waterfront', cam: [-45, 14, 88], look: [-60, 10, 130] },
  { name: 'shot-c-peninsula', cam: [-24, 12, 108], look: [-24, 14, 80] },
  { name: 'shot-d-k11', cam: [12, 14, 84], look: [44, 14, 114] },
  { name: 'shot-e-mosque-church', cam: [0, 10, -2], look: [-19, 5, 22] },
  { name: 'shot-f-templest', cam: [-28, 8, -25], look: [-28, 3, -60] },
  { name: 'shot-g-isquare-chungking', cam: [0, 10, 40], look: [3, 12, 70] },
  { name: 'shot-h-dgjs-campus', cam: [34, 10, -88], look: [34, 6, -56] },
  { name: 'shot-i-central-skyline', cam: [18, 20, 206], look: [-4, 28, 272] },
  { name: 'shot-j-yau-ma-tei', cam: [-36, 13, -108], look: [-60, 5, -134] },
  { name: 'shot-k-sunset-harbour', cam: [-30, 16, 108], look: [0, 18, 260], mode: 'sunset' },
  { name: 'shot-m-nathan-jordan', cam: [0, 11, 4], look: [0, 6, -85] },
  { name: 'shot-n-mong-kok', cam: [0, 15, -166], look: [-6, 12, -216] },
  { name: 'shot-o-west-kowloon', cam: [-60, 14, -36], look: [-90, 8, -60] },
  { name: 'shot-u-tst-ferry-arrow', cam: [-2, 4.8, 92], look: [-6, 4.5, 108] },
];

const b = await puppeteer.launch({
  executablePath: browserExecutable(),
  headless: 'new',
  args: ['--use-gl=angle', '--enable-unsafe-swiftshader'],
});
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 760 });
await pg.goto('http://localhost:8000', { waitUntil: 'networkidle0' });
await new Promise(r => setTimeout(r, 2500));
await pg.screenshot({ path: artifactPath(VIEWS[0].name + '.png') });

await pg.type('#player-name', 'Hailey');
await pg.click('#start-btn');
await pg.waitForFunction(() => window.__dg?.state.phase === 'play');
await new Promise(r => setTimeout(r, 1200));
await pg.evaluate(() => {
  window.__dg.state.phase = 'paused-debug';
  window.__camLock = true;
  document.getElementById('hud').style.display = 'none';
});
for (const v of VIEWS.slice(1)) {
  await pg.evaluate((c, l, mode) => {
    window.__dg.world.setTimeOfDay(mode || 'morning');
    const cam = window.__dg.camera;
    cam.position.set(...c);
    cam.lookAt(...l);
  }, v.cam, v.look, v.mode || 'morning');
  await new Promise(r => setTimeout(r, 500));
  await pg.screenshot({ path: artifactPath(v.name + '.png') });
}

// Render close-up of all 5 DGJS schoolgirl shapes side-by-side in 3D!
await pg.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js').catch(() => null);
  const { createGirl } = await import('/js/character.js');
  const dg = window.__dg;
  dg.world.setTimeOfDay('morning');
  dg.girl.visible = false;
  dg.chests.forEach(c => { c.visible = false; });
  dg.stars.forEach(s => { s.visible = false; });
  dg.coins.forEach(c => { c.visible = false; });
  const ids = ['classic', 'tall', 'petite', 'curvy', 'slender'];
  window.__lineupGirls = ids.map((id, i) => {
    const g = createGirl(id);
    g.scale.setScalar(1.45 * (g.userData.baseScale || 1));
    g.position.set(31.2 + i * 1.45, 0, -71.5);
    g.rotation.y = Math.PI - 0.25; // slight 3/4 turn facing camera with DGJS Campus in background!
    dg.scene.add(g);
    return g;
  });
  dg.camera.position.set(34, 1.82, -76.4);
  dg.camera.lookAt(34, 1.30, -71.5);
});
await new Promise(r => setTimeout(r, 600));
await pg.screenshot({ path: artifactPath('shot-l-5-girls-3d.png') });

// Rear-3/4 view of all 5 girls to verify gameplay back hairstyles!
await pg.evaluate(() => {
  window.__lineupGirls.forEach(g => { g.rotation.y = 0.35; });
  window.__dg.camera.position.set(34, 1.95, -76.2);
  window.__dg.camera.lookAt(34, 1.32, -71.5);
});
await new Promise(r => setTimeout(r, 500));
await pg.screenshot({ path: artifactPath('shot-p-5-girls-back.png') });

// Lineup of all 7 Blender 4.2 Hong Kong vehicles!
await pg.evaluate(async () => {
  window.__lineupGirls.forEach(g => { g.visible = false; });
  const { loadHeroGlb } = await import('/js/landmarks.js');
  const dg = window.__dg;
  const GroupCtor = dg.girl.constructor;
  const specs = [
    ['assets/vehicles/hk-taxi.glb', -10.5],
    ['assets/vehicles/private-car-white.glb', -7.2],
    ['assets/vehicles/private-car-blue.glb', -3.9],
    ['assets/vehicles/hk-minibus-red.glb', -0.4],
    ['assets/vehicles/hk-minibus-green.glb', 3.2],
    ['assets/vehicles/kmb-bus.glb', 7.2],
    ['assets/vehicles/ding-ding-tram.glb', 11.2],
  ];
  for (const [url, ox] of specs) {
    const grp = new GroupCtor();
    grp.position.set(34 + ox, 0, -77);
    grp.rotation.y = Math.PI - 0.52;
    dg.scene.add(grp);
    loadHeroGlb(url, grp, null);
  }
  dg.camera.position.set(34, 5.2, -88.5);
  dg.camera.lookAt(34, 1.6, -77);
});
await new Promise(r => setTimeout(r, 900));
await pg.screenshot({ path: artifactPath('shot-q-hk-vehicles.png') });

// Interactive MTR Station Chooser screenshot!
await pg.evaluate(() => {
  window.__camLock = false;
  document.getElementById('hud').style.display = '';
  window.__dg.state.phase = 'play';
  window.__dg.openMtrModal(0);
});
await new Promise(r => setTimeout(r, 400));
await pg.screenshot({ path: artifactPath('shot-r-mtr-chooser.png') });

// New 5-Lane DGJS Handbell Rhythm Hero & 4-Game HK Arcade screenshots!
await pg.evaluate(() => {
  document.getElementById('mtr-screen')?.classList.add('hidden');
  window.__dg.miniGames.open('menu');
});
await new Promise(r => setTimeout(r, 350));
await pg.screenshot({ path: artifactPath('shot-t-arcade-menu.png') });

await pg.click('[data-game-id="bells"]');
await new Promise(r => setTimeout(r, 1100));
await pg.screenshot({ path: artifactPath('shot-s-rhythm-arcade.png') });

await b.close();
console.log('done');
