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
  { name: 'shot-h-dgjs-campus', cam: [34, 10, -68], look: [34, 6, -96] },
  { name: 'shot-i-central-skyline', cam: [18, 20, 206], look: [-4, 28, 272] },
  { name: 'shot-j-yau-ma-tei', cam: [-36, 13, -108], look: [-60, 5, -134] },
  { name: 'shot-k-sunset-harbour', cam: [-30, 16, 108], look: [0, 18, 260], mode: 'sunset' },
  { name: 'shot-m-nathan-jordan', cam: [0, 11, 4], look: [0, 6, -85] },
  { name: 'shot-n-mong-kok', cam: [0, 15, -166], look: [-6, 12, -216] },
  { name: 'shot-o-west-kowloon', cam: [-60, 14, -36], look: [-90, 8, -60] },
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
  dg.stars.forEach(s => { s.visible = false; });
  dg.coins.forEach(c => { c.visible = false; });
  const ids = ['classic', 'tall', 'petite', 'curvy', 'slender'];
  ids.forEach((id, i) => {
    const g = createGirl(id);
    g.scale.setScalar(1.45 * (g.userData.baseScale || 1));
    g.position.set(31.2 + i * 1.4, 0, -83.5);
    g.rotation.y = 0; // face +Z toward camera at z = -78.8!
    dg.scene.add(g);
  });
  dg.camera.position.set(34, 1.85, -78.6);
  dg.camera.lookAt(34, 1.32, -83.5);
});
await new Promise(r => setTimeout(r, 600));
await pg.screenshot({ path: artifactPath('shot-l-5-girls-3d.png') });

await b.close();
console.log('done');
