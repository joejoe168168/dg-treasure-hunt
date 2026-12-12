import test from 'node:test';
import assert from 'node:assert/strict';
import { STREET_TUNES, streetMusic } from './js/systems/street-music.js';

test('original street pieces have complete, bounded scores and distinct rhythms', () => {
  const names = new Set(), rhythms = new Set();
  let lengthMs = 0;
  for (const tune of STREET_TUNES) {
    names.add(tune.name);
    const steps = tune.bars[0].length - 2;
    assert.ok([6, 8].includes(steps));
    for (const bar of tune.bars) {
      assert.match(bar, /^[1-7]:[1-8.]+$/);
      assert.equal(bar.length, 2 + steps, tune.name + ': ' + bar);
    }
    assert.ok(tune.bars.at(-1).endsWith('....'), 'let the last note decay');
    rhythms.add(steps + ':' + tune.stepMs);
    lengthMs += steps * tune.bars.length * tune.stepMs + 520;
  }
  assert.ok(names.size >= 5 && rhythms.size >= 5);
  assert.ok(lengthMs >= 160000, 'more than 160 seconds of distinct music before the next shuffle');
});

test('each shuffle plays all songs once, with no repeat at a boundary', () => {
  for (const random of [() => 0, () => .999, () => .5]) {
    const score = streetMusic(random);
    let previous = null;
    for (let cycle = 0; cycle < 4; cycle++) {
      const played = new Set();
      for (let n = 0; n < STREET_TUNES.length; n++) {
        let beat, steps = 0;
        do {
          beat = score.next().value;
          assert.ok(beat.melody === 0 || beat.melody >= 250 && beat.melody <= 1050);
          assert.ok(beat.bass === 0 || beat.bass >= 125 && beat.bass <= 250);
          assert.ok(beat.delay >= 200 && beat.delay < 900);
          if (!steps++) {
            assert.notEqual(beat.name, previous);
            previous = beat.name;
            played.add(beat.name);
            assert.ok(beat.bass && beat.melody);
          }
          assert.equal(beat.name, previous);
          assert.ok(steps <= 128);
        } while (!beat.end);
        assert.ok(steps >= 96);
      }
      assert.equal(played.size, STREET_TUNES.length);
    }
  }
});
