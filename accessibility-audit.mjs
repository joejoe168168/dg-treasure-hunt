import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { browserExecutable } from './browser-path.mjs';

const browser = await puppeteer.launch({
  executablePath: browserExecutable(), headless: 'new',
  args: ['--use-gl=angle', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.evaluateOnNewDocument(() => {
  localStorage.setItem('dg-treasure-hunt-settings-v1', JSON.stringify({
    onlineScores: false, quality: 'low', effectsVolume: 0, musicVolume: 0,
  }));
});
await page.goto(process.env.DG_TEST_URL || 'http://127.0.0.1:8000/', { waitUntil: 'networkidle0', timeout: 60000 });
// The lightweight name screen is intentionally usable before Three.js loads.
await page.waitForFunction(() => document.activeElement?.id === 'player-name');

const structure = await page.evaluate(() => {
  const ids = [...document.querySelectorAll('[id]')].map(element => element.id);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  const dialogs = [...document.querySelectorAll('[role="dialog"]')];
  return {
    duplicates,
    dialogs: dialogs.map(el => el.id).sort(),
    invalidDialogs: dialogs.filter(dialog => {
      const ids = dialog.getAttribute('aria-labelledby')?.trim().split(/\s+/);
      const named = ids ? ids.every(id => Boolean(document.getElementById(id))) : dialog.getAttribute('aria-label')?.trim();
      return dialog.getAttribute('aria-modal') !== 'true' || !named;
    }).map(el => el.id),
    initialFocus: document.activeElement?.id,
  };
});
assert.deepEqual(structure.duplicates, []);
assert.deepEqual(structure.dialogs, [
  'start-screen', 'settings-screen', 'quiz-screen', 'chest-result', 'album-screen', 'stamp-screen',
  'map-screen', 'mtr-screen', 'ferry-screen', 'school-screen', 'minigame-screen', 'victory-screen',
].sort());
assert.deepEqual(structure.invalidDialogs, []);
assert.equal(structure.initialFocus, 'player-name');

await page.type('#player-name', 'A11yAudit');
await page.click('#start-btn');
await page.waitForFunction(() => window.__dg?.state.phase === 'play', { timeout: 90000 });
await page.click('#pause-btn');
await page.waitForFunction(() => document.activeElement?.id === 'reduced-motion-setting');
await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
assert.equal(await page.evaluate(() => document.activeElement?.id), 'resume-btn', 'Shift+Tab should wrap within settings');
await page.click('#resume-btn');

await page.evaluate(() => {
  const chest = window.__dg.chests[0];
  window.__dg.girl.position.set(chest.position.x, 0, chest.position.z - 2);
  window.__dg.openChest(chest);
});
await page.waitForFunction(() => document.activeElement?.classList.contains('answer-btn'));
const answerCount = await page.$$eval('.answer-btn', buttons => buttons.length);
assert.equal(answerCount, 4);
await page.click('.answer-btn');
const symbolicFeedback = await page.evaluate(() => [...document.querySelectorAll('.answer-btn')]
  .some(button => ['correct', 'wrong'].some(kind => button.classList.contains(kind)) &&
    getComputedStyle(button, '::after').content !== 'none'));
assert.equal(symbolicFeedback, true, 'answer feedback should include a symbol/text pseudo-label');

const errors = await page.evaluate(() => window.__accessibilityErrors || []);
assert.deepEqual(errors, []);
await browser.close();
console.log('Accessibility audit passed: dialogs, labels, focus trap, quiz focus and symbolic feedback.');
