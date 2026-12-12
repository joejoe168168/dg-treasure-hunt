// Run against the player's actual HTML/HUD, with an isolated loopback server and
// synthetic profile. Canvas instrumentation only observes rendered coordinates.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';

const options = process.argv.slice(2);
const devices = options[0] === 'desktop' ? [false] : options[0] === 'touch' ? [true] : [false, true];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const errors = [];
let server, http, browser;
try {
  server = await createServer({ cacheDir: 'node_modules/.cache/vite-arcade', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  http = createHttpServer(server.middlewares);
  await new Promise((resolve, reject) => http.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + http.address().port;
  browser = await puppeteer.launch({ executablePath: browserExecutable(), headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  for (const touch of devices) {
    const page = await browser.newPage();
    const device = touch ? '390x844 touch' : '1024x768 keyboard';
    page.on('pageerror', err => { errors.push(device + ': ' + err.message); console.error(device, err.message); });
    page.setDefaultTimeout(25000);
    await page.setViewport({ width: touch ? 390 : 1024, height: touch ? 844 : 768,
      isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = new URL(req.url());
      if (url.origin === base && url.pathname.startsWith('/api/')) {
        void req.respond({ status: 200, contentType: 'application/json', body: '[]' });
      } else if (url.origin === base || ['blob:', 'data:', 'about:'].includes(url.protocol)) {
        void req.continue();
      } else { void req.abort(); }
    });
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('dg-treasure-hunt-tutorial-v1', 'done');
      localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
        onlineScores: false, quality: 'low', reducedMotion: false, musicVolume: 0, effectsVolume: 0,
      }));
      const frames = new WeakMap();
      const proto = CanvasRenderingContext2D.prototype;
      const { fillRect, fillText, translate } = proto;
      proto.fillRect = function(x, y, w, h) {
        if (x === 0 && y === 0 && w === this.canvas.width && this.canvas.classList.contains('snack-canvas')) {
          frames.set(this.canvas, { text: [], translates: [] });
        }
        return fillRect.call(this, x, y, w, h);
      };
      proto.fillText = function(text, x, y, ...args) {
        frames.get(this.canvas)?.text.push({ value: String(text), x, y });
        return fillText.call(this, text, x, y, ...args);
      };
      proto.translate = function(x, y) {
        frames.get(this.canvas)?.translates.push({ x, y });
        return translate.call(this, x, y);
      };
      window.arcadeTestFrame = () => frames.get(document.querySelector('#minigame-stage canvas'));
    });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.__dg?.state, { timeout: 90000 });
    const by = (id, value = '') => value ? '[' + id + '="' + value + '"]' : '[' + id + ']';
    const title = '#minigame-title', status = '#minigame-status';
    const ready = '[data-arcade-start]', replay = '[data-arcade-replay]', menu = '.mg-back-btn';
    const canvas = '#minigame-stage canvas', pads = '.snack-pad-btn';
    const say = text => console.log(device + ' / ' + text);
    const read = selector => page.$eval(selector, n => n.textContent.trim());
    const score = async () => Number((await read('#hud-score')).match(/\d+/)?.[0]);
    const boosts = () => page.evaluate(() => Math.max(0, window.__dg.state.boostUntil - performance.now()));
    const waitText = (selector, pattern) => page.waitForFunction((sel, p) => new RegExp(p).test(document.querySelector(sel)?.textContent || ''), {}, selector, pattern);
    const press = async selector => {
      await page.waitForSelector(selector, { visible: true });
      if (touch) return page.tap(selector);
      await page.focus(selector);
      return page.keyboard.press('Enter');
    };
    const open = async kind => {
      await press(by('data-game-id', kind));
      await page.waitForFunction(() => !document.querySelector('#minigame-screen').classList.contains('hidden'));
    };
    const finish = async (kind, before, min, max) => {
      const result = by('data-arcade-result', kind);
      try { await page.waitForSelector(result, { visible: true, timeout: 40000 }); }
      catch (error) {
        const state = await page.evaluate(() => ({
          title: document.querySelector('#minigame-title')?.textContent,
          status: document.querySelector('#minigame-status')?.textContent,
          cue: document.querySelector('.bell-next-note')?.textContent,
          active: document.activeElement?.outerHTML.slice(0, 150),
          hidden: document.hidden,
        }));
        throw new Error(device + ' ' + kind + ' did not finish: ' + JSON.stringify(state), { cause: error });
      }
      const reward = Number((await read(status)).match(/\+(\d+) points/)?.[1] || 0);
      assert.ok(reward >= min && reward <= max, kind + ' reward ' + reward);
      assert.equal(await score(), before + reward, kind + ' reward matches the HUD exactly');
      return reward;
    };
    const tapCanvas = async (x, y) => {
      const coords = await page.$eval(canvas, (c, x, y) => {
        c.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = c.getBoundingClientRect();
        return {
          x: r.left + (c.clientLeft + x / c.width * c.clientWidth) * r.width / c.offsetWidth,
          y: r.top + (c.clientTop + y / c.height * c.clientHeight) * r.height / c.offsetHeight,
        };
      }, x, y);
      if (touch) return page.touchscreen.tap(coords.x, coords.y);
      return page.mouse.click(coords.x, coords.y);
    };
    const assertMenu = async () => {
      await waitText(status, 'Choose an arcade game');
      await sleep(150);
      assert.match(await read(status), /Choose an arcade game/, 'old frame must not overwrite the menu');
    };

    await page.type('#player-name', 'ArcadeQA');
    await press('#start-btn');
    await page.waitForSelector('#hud:not(.hidden)');
    await press('#minigame-open-btn');
    const initial = await score();

    // Bells: every 1–7 input works in unhurried mode, including two repeated
    // pitches; one held key cannot silently advance multiple notes.
    await open('bells');
    const bell = key => touch ? press(by('data-bell-lane', key)) : page.keyboard.press(String(key));
    const cue = '.bell-next-note';
    const nextBell = () => page.$eval(cue, n => n.dataset.bellNext);
    assert.deepEqual(await page.$$eval('[data-bell-lane]', ns => ns.map(n => n.dataset.bellLane)), ['1', '2', '3', '4', '5', '6', '7']);
    await press('[data-bell-practice]');
    await waitText(cue, 'Next: 1');
    await sleep(150);
    assert.equal(await nextBell(), '1');
    await press(ready);
    await bell(7); // wrong key
    assert.equal(await nextBell(), '1');
    const practice = [1, 2, 3, 4, 5, 6, 7, 3, 3, 4, 5, 5, 4, 3];
    for (let i = 0; i < practice.length; i++) {
      const key = practice[i];
      await page.waitForFunction((i, key, sel) => {
        const n = document.querySelector(sel);
        return n?.dataset.bellNext === String(key) && document.querySelector('#minigame-status')?.textContent.includes('Practice: ' + i + '/14');
      }, {}, i, key, cue);
      if (i > 0 && key === practice[i - 1]) await sleep(100);
      if (i === 0 && !touch) {
        await page.keyboard.down('1');
        await page.keyboard.down('1');
        await page.keyboard.up('1');
      } else await bell(key);
      try {
        await page.waitForFunction(i => document.querySelector('[data-arcade-result="bells"]')
          || document.querySelector('#minigame-status')?.textContent.includes('Practice: ' + (i + 1) + '/14'),
        { timeout: 2500 }, i);
      } catch (error) {
        throw new Error(device + ': practice key ' + key + ' at step ' + (i + 1) + ' did not land; active status: ' + await read(status), { cause: error });
      }
    }
    assert.equal(await finish('bells', initial, 0, 0), 0);
    assert.match(await read('.arcade-result'), /14\/14 notes hit/);
    await press(replay);
    await page.waitForSelector(ready);
    assert.equal(await page.$eval('[data-bell-practice]', n => n.getAttribute('aria-pressed')), 'true');
    await press(menu); await assertMenu();
    say('Untimed handbell practice reached all seven keys and 14/14 notes');
    if (options.includes('practice')) { await page.close(); continue; }

    // A full timed song uses the same seven keys, BPM chart and real HUD award.
    await open('bells');
    await press('.mg-song-pill:nth-child(3)');
    await press(ready);
    for (const key of [1, 2, 3, 5, 6]) {
      await page.waitForFunction(key => window.arcadeTestFrame()?.text.some(n => n.value === String(key) && n.y >= 146 && n.y <= 183), {}, key);
      await bell(key);
      await sleep(100);
    }
    await waitText(status, 'Score \\+[1-9]');
    await finish('bells', initial, 60, 220);
    assert.equal(await page.evaluate(() => window.__dg.state.stamps.bell), true);
    assert.equal(await boosts(), 0, 'reading results must not eat street boost');
    await sleep(1550); // old build auto-closed here
    assert.match(await read(title), /Rhythm Hero/);
    await press(menu); await assertMenu();
    say('Handbells: 1–7, all 14 practice notes, timed results, stamp, replay/menu');

    // Snacks: a real steer then catch the guaranteed first double order.
    let before = await score();
    await open('snacks');
    await waitText(status, 'Catch a snack');
    await press(ready);
    const basket = () => page.evaluate(() => window.arcadeTestFrame()?.translates.find(t => t.y === 241)?.x ?? 230);
    if (touch) {
      const client = await page.createCDPSession();
      const pad = await page.$(pads + ':first-child');
      await pad.scrollIntoView();
      const point = await pad.clickablePoint();
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await page.waitForFunction(() => window.arcadeTestFrame()?.translates.some(t => t.y === 241 && t.x <= 177));
      await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await sleep(100);
      const stopped = await basket();
      await sleep(160);
      assert.equal(await basket(), stopped, 'touch cancellation releases a held pad');
      await client.detach();
      await tapCanvas(144, 180);
    } else {
      await page.focus(pads + ':first-child');
      await page.keyboard.press('Space');
      await page.waitForFunction(() => window.arcadeTestFrame()?.translates.some(t => t.y === 241 && t.x < 215));
      await page.keyboard.down('ArrowLeft');
      await page.waitForFunction(() => window.arcadeTestFrame()?.translates.some(t => t.y === 241 && t.x <= 152));
      await page.keyboard.up('ArrowLeft');
    }
    await waitText(status, 'Caught [1-9]');
    const snackReward = await finish('snacks', before, 40, 220);
    assert.equal(await boosts(), 0);
    await press(replay); await page.waitForSelector(ready);
    assert.equal(await score(), before + snackReward);
    await press(menu); await assertMenu();
    say('Snack Fever: native controls, first double order, reward, ready replay; touch cancel releases movement');

    // Ferry: a discrete input selects lane 3; held/repeated key must not skip.
    before = await score();
    await open('ferry'); await press(ready);
    await waitText(status, 'Lane 2/4');
    if (touch) {
      await press(pads + ':last-child');
      await waitText(status, 'Lane 3/4');
      await tapCanvas(210, 74);
      await waitText(status, 'Lane 1/4');
      await tapCanvas(210, 170);
    } else {
      await page.keyboard.down('ArrowDown');
      await page.keyboard.down('ArrowDown');
      await page.keyboard.up('ArrowDown');
    }
    await waitText(status, 'Lane 3/4');
    await waitText(status, 'Collected [1-9]');
    await finish('ferry', before, 45, 220);
    assert.equal(await page.evaluate(() => window.__dg.state.stamps.ferry), true);
    await press(replay); await page.waitForSelector(ready);
    await press(menu); await assertMenu();
    say('Harbour Dash: lane boundaries, no auto-repeat skip, positive pickup, score/stamp and replay');

    // Skyline: read all clues, deliberately break the combo after photo 2,
    // use keyboard digits or the rendered moving badge positions on touch.
    before = await score();
    const landmarks = [
      ['手鈴', '拔萃女小學', '🏫'], ['前火車', '尖沙咀鐘樓', '🕰️'], ['斜線', '中銀大廈', '🏦'],
      ['大圓圈', '香港摩天輪', '🎡'], ['叮叮', '叮叮雙層電車', '🚋'], ['紅帆', '鴨靈號帆船', '⛵'],
      ['粉紅色', '九龍公園紅鸛', '🦩'], ['帷幕', '西九戲曲中心', '🎭'],
    ];
    const choiceSel = '[data-arcade-target]', clueSel = '#minigame-stage > .detective-clue';
    const getLandmark = async () => {
      const clue = await read(clueSel);
      const landmark = landmarks.find(([token]) => clue.includes(token));
      assert.ok(landmark, 'Unrecognized clue: ' + clue);
      return landmark;
    };
    const snap = async ([,name,emoji]) => {
      const key = await page.$$eval(choiceSel, (nodes, name) => nodes.find(n => n.textContent.includes(name))?.dataset.arcadeTarget, name);
      assert.ok(key, 'missing native target ' + name);
      if (!touch) return page.keyboard.press(key);
      const point = await page.waitForFunction(emoji => window.arcadeTestFrame()?.text.find(t => t.value === emoji), {}, emoji);
      const { x, y } = await point.jsonValue();
      return tapCanvas(x, y);
    };
    await open('detective');
    const visited = [];
    for (let i = 0; i < 5; i++) {
      await page.waitForSelector(choiceSel);
      const right = await getLandmark(); visited.push(right[1]);
      if (i === 2) {
        const options = await page.$$eval(choiceSel, nodes => nodes.map(n => n.textContent));
        const wrong = landmarks.find(l => l !== right && options.some(opt => opt.includes(l[1])));
        assert.ok(wrong);
        await snap(wrong);
        await waitText(status, 'Try again');
      }
      await snap(right);
      if (i < 4) {
        await waitText(status, 'Photos ' + (i + 1) + '/5');
        if (!touch) await page.keyboard.press('1'); // pending explicit Next cannot double-score
        assert.match(await read(status), new RegExp('Photos ' + (i + 1) + '/5'));
        await press('[data-arcade-next]');
      }
    }
    assert.equal(new Set(visited).size, 5);
    assert.equal(await finish('detective', before, 204, 204), 204);
    await press(replay);
    assert.notEqual((await getLandmark())[1], visited[0]);
    await press(menu); await assertMenu();
    say('Skyline: five visible hits, intentional miss reset, exact +204, replay variety and no double shot');

    // Postcards: verify a hint, each correct stop and a single successful payout.
    before = await score();
    await open('postcards');
    const answers = [
      ['手鈴', 'dgjs'], ['柚子', 'fruit'], ['紅鸛', 'park'],
      ['紅磚塔', 'clock'], ['不用過海隧道', 'ferry'], ['扇子', 'junk'],
      ['叮叮', 'tram'], ['圓圈', 'wheel'], ['三角形', 'bank'],
    ];
    const postcard = async () => {
      await page.waitForSelector('[data-postcard-choice]');
      const clue = await read('#postcard-description');
      const answer = answers.find(([text]) => clue.includes(text));
      assert.ok(answer, clue);
      return answer[1];
    };
    const first = await postcard();
    await press(by('data-postcard-action', 'hint'));
    await waitText('#minigame-stage [role="status"]', '💡');
    const other = await page.$$eval('[data-postcard-choice]', (nodes, right) => nodes.find(n => n.dataset.postcardChoice !== right).dataset.postcardChoice, first);
    await press(by('data-postcard-choice', other));
    await waitText('#minigame-stage [role="status"]', 'Try again');
    for (let i = 0; i < 3; i++) {
      await press(by('data-postcard-choice', await postcard()));
      await waitText(status, 'Stamped: ' + (i + 1) + '/3');
      assert.equal(await score(), before);
      await press(by('data-postcard-action', 'next'));
    }
    await page.waitForSelector(by('data-postcard-action', 'replay'));
    assert.equal(await score(), before + 60);
    await press(by('data-postcard-action', 'replay'));
    assert.notEqual(await postcard(), first);
    await press(menu); await assertMenu();
    await press('#minigame-close-btn');
    await page.waitForSelector('#minigame-screen.hidden');
    assert.equal(await score(), before + 60);
    assert.ok(await boosts() > 0, 'earned boosts start only after returning to the street');
    say('Postcards: hint/wrong retry, three stamps, +60 exactly once, replay/quit, queued boost starts on street');
    await page.close();
  }
  assert.deepEqual(errors, [], 'uncaught browser errors');
} finally {
  try { await browser?.close(); } finally {
    if (http?.listening) await new Promise(resolve => http.close(resolve));
    await server?.close();
  }
}
