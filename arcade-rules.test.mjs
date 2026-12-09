import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARCADE_REWARDS, arcadeKey, arcadePoint, arcadeReward, createBellChart,
  expireBellNotes, heldDirections, makeArcadeClock, nearestSnapshot,
  runArcadeFrames, shuffled, snapshotPosition, strikeBell, snackGain, ferryPickup,
} from './js/systems/arcade-rules.js';

test('clock ignores a hidden-tab pause and never leaps further than a simulation step', () => {
  const clock = makeArcadeClock(0);
  assert.equal(clock.tick(16), .016);
  assert.equal(clock.tick(15), 0);
  assert.equal(clock.tick(5016), .08);
  clock.rebase(51000);
  assert.equal(clock.sample(51020), .116);
  assert.equal(clock.elapsed, .096);
  assert.equal(clock.tick(51020), .020);
  assert.equal(clock.elapsed, .116);
});

test('frame lifecycle schedules once, preserves hidden playing time, and stops without stale callbacks', () => {
  const frames = new Map();
  let now = 100, id = 0;
  const window = Object.assign(new EventTarget(), {
    performance: { now: () => now },
    requestAnimationFrame: fn => { frames.set(++id, fn); return id; },
    cancelAnimationFrame: key => frames.delete(key),
  });
  const doc = Object.assign(new EventTarget(), { defaultView: window, hidden: false });
  let suspended = 0;
  const played = [];
  const run = runArcadeFrames(doc, (dt, elapsed) => played.push([dt, elapsed]), () => suspended++);
  const runFrame = t => {
    now = t;
    const [key, cb] = frames.entries().next().value;
    frames.delete(key);
    cb(t);
  };
  assert.equal(frames.size, 1);
  runFrame(120);
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 0);
  assert.equal(run.time(), null);
  now += 120000;
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 1);
  runFrame(now + 20);
  assert.deepEqual(played, [[.02, .02], [.02, .04]]);
  window.dispatchEvent(new Event('blur'));
  assert.equal(suspended, 2);
  run.stop();
  assert.equal(run.time(), null);
  assert.equal(frames.size, 0);
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 0);
});

test('bell rhythm honors held beats, accepts its visible timing window consistently, and cannot score a note twice', () => {
  const chart = createBellChart([0, [3, 2], 6, 6], 120, 1);
  assert.deepEqual(chart.map(n => n.hitAt), [1, 1.5, 2.5, 3]);
  assert.equal(strikeBell(chart, 0, .7), 'great');
  assert.equal(strikeBell(chart, 0, 1.05), null);
  assert.equal(strikeBell(chart, 3, 1.5), 'perfect');
  assert.equal(strikeBell(chart, 6, 2.79), 'great', 'repeated pitch must use oldest hittable note');
  assert.equal(strikeBell(chart, 6, 3.05), 'perfect');
  assert.equal(strikeBell(chart, 6, 3.06), null);
  const edge = createBellChart([3], 120, 1);
  assert.equal(expireBellNotes(edge, 1.35).length, 0);
  assert.equal(strikeBell(edge, 3, 1.35), 'great');
  assert.equal(expireBellNotes(createBellChart([3], 120, 1), 1.37).length, 1);
});

test('timed games retain participation floors and caps but award nothing for inactivity', () => {
  for (const [kind, limits] of Object.entries(ARCADE_REWARDS)) {
    assert.deepEqual(arcadeReward(kind, 999, 0), { points: 0, boostMs: 0 });
    assert.deepEqual(arcadeReward(kind, 0, 1), { points: limits.min, boostMs: limits.boostMs });
    assert.equal(arcadeReward(kind, 999, 1).points, limits.max);
  }
  const streak = [1, 2, 3, 4, 5].reduce((score, combo) => score + 30 + combo * 6, 0);
  assert.equal(arcadeReward('detective', streak, 5).points, 240);
});

test('snack order doubles and streaks compound, while ferry turbo protects against hazards', () => {
  assert.equal(snackGain({ pts: 14, ordered: true }, 1), 28);
  assert.equal(snackGain({ pts: 14, ordered: true }, 8), 42);
  assert.equal(snackGain({ pts: 45 }, 8), 68);
  assert.equal(snackGain({ pts: -12, bad: true }, 8), -12);
  const hazard = { pts: -15, kind: 'bad' };
  assert.deepEqual(ferryPickup(hazard, false), { points: -15, hazard: true, counted: false, startsTurbo: false });
  assert.deepEqual(ferryPickup(hazard, true), { points: 15, hazard: false, counted: false, startsTurbo: false });
  assert.deepEqual(ferryPickup({ pts: 20, kind: 'turbo' }, false), { points: 20, hazard: false, counted: true, startsTurbo: true });
});

test('multiple physical directions, key repeat, and pointer release cannot leave steering stuck', () => {
  const held = heldDirections();
  assert.equal(held.press('ArrowLeft', -1), true);
  assert.equal(held.press('pad-1', 1), true);
  assert.equal(held.press('ArrowLeft', -1), false);
  assert.equal(held.value, 1);
  held.release('pad-1');
  assert.equal(held.value, -1);
  held.clear();
  assert.equal(held.value, 0);
  for (const invalid of [{ repeat: true }, { ctrlKey: true }, { target: { tagName: 'INPUT' } }, { defaultPrevented: true }]) {
    assert.equal(arcadeKey(invalid), false);
  }
  assert.equal(arcadeKey({ target: { tagName: 'BUTTON' } }), true);
});

test('mobile hit-test coordinates account for CSS scale/borders and choose the nearest visible photo badge', () => {
  const canvas = {
    offsetWidth: 230, offsetHeight: 115, clientWidth: 226, clientHeight: 111,
    clientLeft: 2, clientTop: 2, width: 460, height: 230,
    getBoundingClientRect: () => ({ left: 100, top: 20, width: 345, height: 172.5 }),
  };
  assert.deepEqual(arcadePoint(canvas, { clientX: 272.5, clientY: 106.25 }), { x: 230, y: 115 });
  const sp = { homeX: 75, homeY: 100, amplitude: 16, speed: 2, phase: .5 };
  const visible = snapshotPosition(sp, 1);
  const near = { ...visible, id: 'near' };
  const far = { x: visible.x + 28, y: visible.y, id: 'far' };
  assert.equal(nearestSnapshot([far, near], visible), near);
  assert.equal(nearestSnapshot([far, near], { x: 0, y: 0 }), null);
  for (let t = 0; t < 30; t += .1) {
    assert.ok(Math.abs(snapshotPosition(sp, t).x - sp.homeX) <= 16);
  }
  assert.deepEqual(shuffled(['a', 'b', 'c'], () => 0), ['b', 'c', 'a']);
});
