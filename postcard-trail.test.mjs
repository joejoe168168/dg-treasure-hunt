import assert from 'node:assert/strict';
import test from 'node:test';
import { createPostcardTrail, POSTCARD_POINTS } from './js/systems/postcard-trail.js';
import { MiniGameManager } from './js/systems/minigames.js';
import { postcardArt } from './js/systems/postcard-art.js';

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('three distinct landmarks, bilingual clues, three choices and a varied replay', () => {
  const seen = new Set(), answerPositions = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const random = seeded(seed * 997), trail = createPostcardTrail({ random });
    assert.equal(new Set(trail.ids).size, 3);
    const replay = createPostcardTrail({ previous: trail.ids, random });
    assert.ok(replay.ids.every((id, i) => id !== trail.ids[i]));
    for (let i = 0; i < trail.total; i++) {
      const { target, choices } = trail.stop;
      seen.add(target.id);
      assert.equal(trail.round, i + 1);
      assert.equal(new Set(choices.map(c => c.id)).size, 3);
      for (const text of [target.clue, target.hint, target.fact]) {
        assert.match(text, /[\u3400-\u9fff]/u);
        assert.match(text, /[A-Za-z]/u);
      }
      answerPositions.add(choices.findIndex(c => c.id === target.id));
      assert.equal(trail.guess(target.id), 'correct');
      assert.equal(trail.advance(), i === 2 ? 'complete' : 'next');
    }
  }
  assert.equal(seen.size, 9);
  const illustrations = [...seen].map(id => decodeURIComponent(postcardArt(id)));
  assert.equal(new Set(illustrations).size, 9, 'every possible answer has its own illustration');
  for (const svg of illustrations) {
    assert.match(svg, /^data:image\/svg\+xml;charset=utf-8,<svg /);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|undefined|NaN|href=/i);
  }
  assert.deepEqual([...answerPositions].sort(), [0, 1, 2]);
});

test('a wrong or repeated tap never advances; hints and retries do not lower the reward', () => {
  const trail = createPostcardTrail({ random: seeded(42) });
  const stamps = [];
  while (stamps.length < trail.total) {
    const { target, choices } = trail.stop;
    assert.equal(trail.advance(), 'ignored');
    assert.equal(trail.guess('not-in-this-round'), 'ignored');
    for (const wrong of choices.filter(c => c.id !== target.id)) {
      assert.equal(trail.guess(wrong.id), 'retry');
      assert.equal(trail.guess(wrong.id), 'ignored');
    }
    assert.equal(trail.stamps.length, stamps.length);
    assert.ok(target.hint);
    assert.equal(trail.guess(target.id), 'correct');
    assert.equal(trail.guess(target.id), 'ignored');
    stamps.push(target.id);
    assert.deepEqual(trail.stamps.map(c => c.id), stamps);
    assert.equal(trail.advance(), stamps.length === trail.total ? 'complete' : 'next');
  }
  assert.equal(POSTCARD_POINTS, 60);
  assert.equal(trail.advance(), 'ignored', 'a queued second collect cannot award points twice');
  assert.equal(trail.guess(stamps[2]), 'ignored');
});

test('back disposes the old arcade round only once and retains a completed boost until street return', () => {
  let disposed = 0;
  const rewarded = [];
  const grid = { appendChild() {}, querySelector() { return null; } };
  const manager = Object.assign(Object.create(MiniGameManager.prototype), {
    doc: { createElement: tag => tag === 'div' ? grid : { dataset: {}, addEventListener() {} } },
    titleEl: {}, subEl: {}, stageEl: { replaceChildren() {}, appendChild() {} },
    statusEl: { getAttribute() {}, setAttribute() {} },
    activeGame: 'ferry', cleanupFn: () => { disposed++; }, pendingBoostMs: 8000,
    onReward: reward => rewarded.push(reward),
  });
  manager.renderMenu();
  manager.stopCurrent();
  assert.equal(disposed, 1);
  assert.deepEqual(rewarded, []);
  manager.close();
  manager.close();
  assert.deepEqual(rewarded, [{ kind: 'arcade-boost', points: 0, boostMs: 8000 }]);
});
