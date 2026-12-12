import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, listSchoolActivities, hasPractice } from './games-activities.js';

const stops = ['courtyard', 'garden', 'tree', 'roof', 'pool', 'court', 'hall'];
const ids = [...new Set(stops.flatMap(room => listSchoolActivities(room, 'en').map(x => x.id)))];
const tick = (round, time) => {
  for (let frame = 0; frame < time * 60; frame++) round.step(1 / 60);
};

test('Seven rooms expose the same 14 choices and 12 activities in both languages', () => {
  let total = 0;
  for (const room of stops) {
    const en = listSchoolActivities(room, 'en'), zh = listSchoolActivities(room, 'zh');
    total += en.length;
    assert.deepEqual(zh.map(a => a.id), en.map(a => a.id));
    assert.ok(zh.every(a => /[\u3400-\u9fff]/u.test(a.label)));
  }
  assert.equal(total, 14);
  assert.equal(ids.length, 12);
});

for (const id of ids) {
  test(id + ': complete the round and freeze its result', () => {
    for (const practice of hasPractice(id) ? [true, false] : [false]) {
      for (const lang of ['en', 'zh']) {
        const round = createRound(id, lang, { practice });
        const next = () => {
          if (id === 'tree' || id === 'pickup' || id === 'notices') return round.score % 3;
          if (id === 'beanbag') return round.order.indexOf(round.target);
          if (id === 'concert' && round.choice < 0) return 1;
          return round.cue;
        };
        for (let frame = 0; frame < 60 * 60 && !round.done; frame++) {
          const i = next();
          if (i >= 0) round.press(i);
          round.step(1 / 60);
        }
        assert.equal(round.done, true, id);
        assert.equal(round.score, round.goal);
        assert.equal(round.motion, false);
        const result = JSON.stringify(round);
        round.press(0);
        tick(round, 2);
        assert.equal(JSON.stringify(round), result);
      }
    }
  });
}

test('Race waits for a genuine first stroke; no penalty for wrong sides', () => {
  for (const id of ['swim', 'run']) {
    const round = createRound(id, 'en');
    round.press(1);
    tick(round, 10);
    assert.equal(round.rival, 0);
    round.press(0);
    round.press(0);
    assert.equal(round.score, 1);
    tick(round, 10);
    assert.equal(round.rival, 1);
    while (!round.done) round.press(round.cue);
    assert.match(round.text, /finished/);
    const practice = createRound(id, 'en', { practice: true });
    practice.press(0);
    tick(practice, 30);
    assert.equal(practice.rival, 0);
  }
});

test('Duplicates and mistimed actions cannot award points', () => {
  for (const id of ['notices', 'pickup', 'hoop']) {
    const r = createRound(id, 'en');
    for (let i = 0; i < 5; i++) r.press(0);
    assert.equal(r.score, 1);
  }
  for (const id of ['bounce', 'basketball', 'beanbag', 'slide', 'garden']) {
    const r = createRound(id, 'en');
    r.press(id === 'beanbag' || id === 'garden' ? 1 : 0);
    tick(r, 1);
    assert.equal(r.score, 0);
  }
});

test('All three synthesized pieces end on their own and switching resets the song', () => {
  const tunes = [];
  for (let piece = 0; piece < 3; piece++) {
    const log = [];
    const r = createRound('concert', 'en', { note: (...args) => log.push(args) });
    assert.equal(log.length, 0);
    r.press(0); tick(r, 2);
    log.length = 0;
    r.press(piece);
    assert.equal(r.score, 1);
    tick(r, 15);
    assert.equal(r.done, true);
    assert.ok(log.length >= 22);
    tunes.push(JSON.stringify(log));
  }
  assert.equal(new Set(tunes).size, 3);
});
