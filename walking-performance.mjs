// Production walking probe. Build first, then node walking-performance.mjs [dist].
// Real menu + keyboard/touch input. Use --software to reproduce the CPU renderer.
// Set WALK_MS / WALK_CPU to adjust run length and CPU throttling (default 8 s / 2x).
// --photos also walks through a real reward circle. --baseline allows the old lighting and album.
// --regions runs the collision grid, 11 walking segments, all photos and 52 prompts.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { browserExecutable } from './browser-path.mjs';
import { walkRegions } from './walking-routes.mjs';

const dist = process.argv.slice(2).find(a => !a.startsWith('--')) || 'dist';
const regions = process.argv.includes('--regions');
const duration = Number(process.env.WALK_MS || 8000);
const throttle = Number(process.env.WALK_CPU || 2);
const server = await preview({ configFile: false, logLevel: 'error',
  build: { outDir: dist }, preview: { host: '127.0.0.1', port: 0 } });
const base = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--disable-background-networking', '--no-first-run', ...(process.argv.includes('--software')
      ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])] });
  for (const [width, height, touch] of [[1280, 720, false], [390, 844, true], [844, 390, true]]) {
    if (process.env.WALK_WIDTH && width !== Number(process.env.WALK_WIDTH)) continue;
    const page = await browser.newPage();
    page.setDefaultTimeout(90000);
    await page.setViewport({ width, height, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error('pageerror', e.message); });
    page.on('console', m => { if (m.type() === 'error') console.error('console', m.text().slice(0, 180)); });
    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = new URL(req.url());
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
      } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) {
        void req.continue();
      } else { void req.abort(); }
    });
    await page.evaluateOnNewDocument(fixedCamera => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, fixedCamera, quality: 'auto', smoothCamera: true, musicVolume: 0, effectsVolume: 0,
      }));
    }, regions);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    console.log('waiting for menu', width);
    await page.waitForFunction(() => window.__dg?.state);
    await page.waitForSelector('#player-name', { visible: true });
    await page.type('#player-name', 'WalkQA');
    await page.click(regions ? '[data-session="grand"]' : '[data-session="explore"]');
    await page.waitForFunction(() => !document.querySelector('#start-btn').disabled);
    await page.click('#start-btn');
    await page.waitForFunction(() => window.__dg?.state?.phase === 'play');
    console.log('playing', width);
    await page.focus('#game-canvas');
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await page.evaluate(() => new Promise(resolve => {
      let frames = 6;
      const warm = () => --frames > 0 ? requestAnimationFrame(warm) : resolve();
      requestAnimationFrame(warm);
    }));
    if (regions) {
      await walkRegions(page, cdp, { touch, height });
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }
    if (touch) {
      const thumb = { x: 56, y: height - 69, id: 1 };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...thumb, y: thumb.y - 57 }] });
    } else {
      await page.keyboard.down('ArrowUp');
    }
    const measure = async ms => page.evaluate(async ms => {
      const { renderer, girl, gpuCapabilities, rendererPreset, state, scene, camera, interactions } = window.__dg;
      const gl = renderer.getContext();
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unknown';
      const start = girl.position.clone();
      const long = [], frame = [], render = [], calls = [], triangles = [];
      const observer = new PerformanceObserver(entries => {
        for (const entry of entries.getEntries()) long.push(entry.duration);
      });
      observer.observe({ type: 'longtask' });
      const before = [renderer.info.memory.geometries, renderer.info.memory.textures, renderer.info.programs.length];
      const draw = renderer.render;
      let previous;
      renderer.render = function (...args) {
        // Ignore the bloom and output passes. Count presentations of the city only.
        if (args[0] !== scene || args[1] !== camera) return draw.apply(this, args);
        const now = performance.now();
        if (previous != null) frame.push(now - previous);
        previous = now;
        const value = draw.apply(this, args);
        render.push(performance.now() - now);
        calls.push(this.info.render.calls);
        triangles.push(this.info.render.triangles);
        return value;
      };
      const began = performance.now();
      await new Promise(done => setTimeout(done, ms));
      const elapsed = performance.now() - began;
      let pointLights = 0;
      scene.traverseVisible(o => { if (o.isPointLight) pointLights++; });
      renderer.render = draw;
      observer.disconnect();
      function stats(list) {
        list.sort((a, b) => a - b);
        return [0.5, .95, 1].map(q => +((list[Math.ceil(list.length * q) - 1] || 0).toFixed(1)));
      }
      return { gpu, pointLights, entries: interactions.entries.length, software: gpuCapabilities.software, quality: rendererPreset.name, phase: state.phase,
        pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight], elapsed: Math.round(elapsed),
        start: start.toArray(), end: girl.position.toArray(), moved: girl.position.distanceTo(start),
        frames: calls.length, fps: +(1000 * calls.length / elapsed).toFixed(1),
        frameMs: stats(frame), renderCpuMs: stats(render), longTasks: long.length, longMs: stats(long),
        calls: stats(calls), triangles: stats(triangles), before,
        after: [renderer.info.memory.geometries, renderer.info.memory.textures, renderer.info.programs.length],
        network: performance.getEntriesByType('resource').filter(e => e.startTime > began).length };
    }, ms);
    const result = await measure(duration);
    console.log('walk', JSON.stringify({ width, height, throttle, ...result, errors }));
    if (process.argv.includes('--photos')) {
      // Start 7 m before Space Museum and walk through the actual reward ring.
      await page.evaluate(() => window.__dg.girl.position.set(-8, 0, 111));
      const photo = await measure(3000);
      const album = await page.evaluate(() => {
        const image = document.querySelector('.polaroid canvas');
        const pixels = image?.getContext('2d').getImageData(0, 0, image.width, image.height).data;
        return { names: window.__dg.album.map(item => item.name),
          thumb: !!document.querySelector('.polaroid-thumb canvas'),
          image: image && [image.width, image.height],
          nonBlank: pixels && pixels.some((value, i) => i % 4 === 0 && value !== pixels[0]) };
      });
      console.log('photo', JSON.stringify({ width, height, throttle, ...photo, album }));
      assert.ok(album.names.some(n => n.includes('Space Museum')));
      if (!process.argv.includes('--baseline')) {
        assert.ok(album.nonBlank && album.thumb && Math.max(...album.image) <= 768);
      }
    }
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.keyboard.up('ArrowUp');
    assert.deepEqual(errors, []);
    if (!process.argv.includes('--baseline')) {
      assert.equal(result.entries, 52, '30 chests, 10 NPCs, 2 pets, 5 MTR, 3 ferries, handbells and school gate');
      assert.ok(result.pointLights <= (touch ? 0 : 6));
    }
    assert.equal(result.phase, 'play');
    assert.ok(result.moved > .15, 'actual walking input should move the avatar');
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
