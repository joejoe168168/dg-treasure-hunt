// Exercise the real activity module, styles, buttons, WebAudio and canvas in
// isolation. The school tour smoke test separately covers street → room entry.
import assert from 'node:assert/strict';
import { createServer as createHTTPServer } from 'node:http';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { browserExecutable } from '../../browser-path.mjs';
import { listSchoolActivities } from './games-activities.js';

const http = createHTTPServer();
const server = await createServer({
  cacheDir: 'node_modules/.cache/school-games', logLevel: 'error',
  server: { middlewareMode: true, hmr: { server: http }, watch: null },
});
http.on('request', (req, res) => {
  if (req.url !== '/__games') return server.middlewares(req, res);
  res.setHeader('Content-Type', 'text/html;charset=utf-8');
  res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="/css/style.css">
    <link rel="stylesheet" href="/js/school/hub.css">
    <div id="school-screen" role="dialog"><div id="school-game"></div></div>`);
});
const selectors = ['tree', 'roof', 'pool', 'court', 'garden', 'hall', 'courtyard']
  .flatMap(roomId => listSchoolActivities(roomId).map(({ id }) => ({ roomId, activityId: id })));
let browser;
try {
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve));
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--mute-audio', '--no-first-run', '--disable-background-networking'] });
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const url = 'http://127.0.0.1:' + http.address().port + '/__games';
  const host = '#school-game';
  for (const [width, height] of [[1280, 720], [320, 568], [568, 320], [390, 844], [844, 390]]) {
    const mobile = width < 1000;
    await page.setViewport({ width, height, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1 });
    await page.goto(url);
    await page.evaluate(async () => {
      const { mountSchoolGame } = await import('/js/school/games.js');
      // Keep time deterministic without patching any game code. Only RAF time
      // is stepped manually; real event dispatch and sound nodes remain in use.
      const frames = new Map();
      let next = 0, now = 1000;
      window.requestAnimationFrame = fn => { frames.set(++next, fn); return next; };
      window.cancelAnimationFrame = id => frames.delete(id);
      window.tick = (seconds = .05) => {
        for (let i = 0; i < Math.round(seconds * 20); i++) {
          const queue = [...frames.values()];
          frames.clear(); now += 50;
          for (const fn of queue) fn(now);
        }
        return frames.size;
      };
      const original = OscillatorNode.prototype.start;
      window.voices = 0;
      OscillatorNode.prototype.start = function (...args) { window.voices++; return original.apply(this, args); };
      window.show = args => {
        window.done = window.exits = 0;
        window.cleanup = mountSchoolGame({ root: document.querySelector('#school-game'),
          onExit: () => window.exits++, onComplete: () => window.done++, ...args });
      };
    });
    const full = width === 1280 || width === 320 || width === 568;
    for (const game of selectors) {
      const { activityId: id } = game;
      const config = { ...game, lang: mobile ? 'zh' : 'en', language: mobile ? 'bilingual' : 'en',
        volume: mobile ? 0 : .2, soundOn: !mobile };
      await page.evaluate(args => window.show(args), config);
      const checkBounds = async () => page.evaluate(() => {
        const visible = [...document.querySelectorAll('.sg-game button, .sg-art')].filter(b => b.offsetWidth);
        return visible.filter(b => {
          const bb = b.getBoundingClientRect();
          return bb.left < 0 || bb.top < 0 || bb.right > innerWidth || bb.bottom > innerHeight
            || bb.width < 44 || bb.height < 44;
        }).map(b => [b.className, b.getBoundingClientRect().toJSON()]);
      });
      const bounds = await checkBounds();
      assert.deepEqual(bounds, [], id + ' ' + width + 'px: ' + JSON.stringify(bounds));
      if (full) {
        const click = async selector => mobile ? page.tap(selector) : page.click(selector);
        if (id === 'concert') {
          await click('[data-school-game-action="1"]');
          await page.evaluate(() => window.tick(.7));
          assert.equal(await page.evaluate(() => window.voices > 0), !mobile);
          if (!mobile) {
            await page.keyboard.press('m');
            const count = await page.evaluate(() => window.voices);
            await page.evaluate(() => window.tick(1.1));
            assert.equal(await page.evaluate(() => window.voices), count);
            await page.keyboard.press('m');
          }
        }
        if (mobile) await click('.sg-pause');
        else await page.keyboard.press('p');
        const frozen = await page.evaluate(() => {
          const score = document.querySelector('.sg-score');
          const start = score.textContent;
          window.tick(4);
          return !document.querySelector('.sg-sheet').hidden && start === score.textContent;
        });
        assert.ok(frozen, id + ' pause');
        await click('.sg-resume');
        if (id === 'swim') {
          await click('.sg-practice');
          await page.evaluate(() => window.dispatchEvent(new Event('blur')));
          await click('.sg-resume');
        }
        if (id === 'concert') {
          await click('[data-school-game-action="2"]');
          await click('[data-school-game-action="3"]');
          await page.evaluate(() => window.tick(12));
        }
        for (let n = 0; n < 16; n++) {
          const action = await page.evaluate(id => {
            for (let j = 0; j < 110; j++) {
              if (window.done) return null;
              const choices = [...document.querySelectorAll('.sg-action')];
              let next = choices.find(el => el.dataset.cue === 'ready');
              if (['tree', 'pickup', 'notices'].includes(id)) next = choices.find(el => !el.dataset.cue);
              if (id === 'beanbag') {
                const status = document.querySelector('.sg-status').textContent;
                next = choices.find(el => status.includes(el.lastChild.textContent));
              }
              if (next) return next.dataset.schoolGameAction;
              window.tick();
            }
            throw Error('No cue: ' + id + ', ' + document.querySelector('.sg-status').textContent);
          }, id);
          if (!action) break;
          if (mobile) await click('[data-school-game-action="' + action + '"]');
          else if (['swim', 'run', 'hoop', 'slide'].includes(id)) await page.keyboard.press(action === '1' ? 'ArrowLeft' : 'ArrowRight');
          else if (['bounce', 'basketball'].includes(id)) await page.keyboard.press('Space');
          else await page.keyboard.press(action);
        }
        assert.equal(await page.evaluate(() => window.done), 1, id + ' complete');
        const finished = await page.evaluate(() => window.tick(2));
        assert.equal(finished, 0, id + ' still animating after finish');
        assert.deepEqual(await checkBounds(), [], id + ' result overflow at ' + width);
        await click('.sg-restart');
      }
      if (mobile) await page.tap('[data-school-game-exit]');
      else await page.keyboard.press('Escape');
      const closed = await page.evaluate(host => {
        window.cleanup();
        return [window.exits, document.querySelector(host).childElementCount, window.tick(.5)];
      }, host);
      assert.deepEqual(closed, [1, 0, 0], id + ' exit and dispose');
      assert.deepEqual(errors, []);
    }
    console.log(width + '×' + height + ' · 14 ' + (full ? 'completed' : 'opened and closed') + ' · no overflow');
  }
} finally {
  await browser?.close();
  await server.close();
  http.closeAllConnections();
  await new Promise(resolve => http.close(resolve));
}
