import assert from 'node:assert/strict';
import test from 'node:test';
import { createTeaTable, createTramLine, traceRails } from './js/systems/market-games.js';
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

test('arcade games retain floors and caps but award nothing below the completion threshold', () => {
  for (const [kind, limits] of Object.entries(ARCADE_REWARDS)) {
    assert.deepEqual(arcadeReward(kind, 999, 0), { points: 0, boostMs: 0 });
    const needed = limits.required ?? 1;
    assert.deepEqual(arcadeReward(kind, 0, needed), { points: limits.min, boostMs: limits.boostMs });
    assert.equal(arcadeReward(kind, 999, needed).points, limits.max);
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

test('Ding Ding Tracks: varied, solvable layouts with increasing routes and safe stops', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let state = seed * 8093;
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const line = createTramLine({ random });
    assert.equal(line.length, 3);
    assert.notEqual(createTramLine({ random, previousStart: line[0].start })[0].start, line[0].start);
    let lastLength = 0;
    for (const track of line) {
      assert.equal(track.trace.arrived, false);
      assert.equal(track.turn(-1), false);
      assert.equal(track.turn(0.5), false);
      const live = track.tiles.flatMap((tile, i) => tile ? [i] : []);
      assert.ok(live.length > lastLength);
      lastLength = live.length;
      // Include a few arbitrary detours, then solve using the visible hint rule.
      for (let n = 0; n < 4; n++) track.turn(live[Math.floor(random() * live.length)]);
      while (!track.trace.arrived) {
        const { index, count } = track.hint();
        assert.ok(count >= 1 && count <= 3);
        assert.ok(track.moves < 32);
        assert.equal(track.turn(index), true);
      }
      assert.equal(track.hint(), null);
      assert.equal(track.trace.path[0], track.start);
      assert.equal(track.trace.path.at(-1), track.end);
      assert.equal(track.turn(track.end), false);
      assert.deepEqual(track.trace, traceRails(track.tiles, track.start, track.end));
    }
  }
  const straight = { turn: 1, corner: false };
  assert.equal(traceRails(Array(9).fill(straight), 0, 5).arrived, false, 'right border never wraps to the next row');
  assert.equal(arcadeReward('tram', 120, 2).points, 0);
  assert.equal(arcadeReward('tram', 120, 3).points, 120);
});

test('Dim Sum Pairs: hidden faces, stable mismatches, no self-matches or partial points', () => {
  const table = createTeaTable({ random: () => 0 });
  assert.equal(table.size, 8);
  assert.equal(new Set(table.dishes).size, 4);
  assert.notDeepEqual(createTeaTable({ previous: table.dishes, random: () => 0 }).dishes, table.dishes);
  assert.equal(table.pick(8), 'ignored');
  for (let i = 0; i < 8; i++) assert.equal(table.card(i).dish, null);
  assert.equal(table.pick(0), 'reveal');
  assert.equal(table.pick(0), 'ignored');
  assert.equal(table.moves, 0);
  assert.equal(table.pick(1), 'retry');
  assert.ok(table.card(0).dish && table.card(1).dish);
  assert.equal(table.pick(2), 'reveal');
  assert.equal(table.card(0).dish, null);
  assert.equal(table.pick(3), 'retry');
  for (let i = 0; i < 4; i++) {
    assert.equal(table.points, 0);
    assert.equal(table.pick(i), 'reveal');
    assert.equal(table.pick(i + 4), i === 3 ? 'complete' : 'match');
    assert.equal(table.card(i).done, true);
    assert.equal(table.pick(i), 'ignored');
  }
  assert.equal(table.pairs, 4);
  assert.equal(table.moves, 6);
  assert.equal(table.points, 96);
  assert.equal(table.pick(2), 'ignored');
  assert.equal(arcadeReward('dimsum', 100, 3).points, 0);
  assert.equal(arcadeReward('dimsum', table.points, 4).points, 96);
});
