// Shared rules for the Hong Kong arcade. All times used by gameplay are active
// play time, not wall time (which keeps ticking while a tab is hidden).
export const ARCADE_REWARDS = {
  bells: { min: 60, max: 220, boostMs: 8000 },
  snacks: { min: 40, max: 220, boostMs: 10000 },
  ferry: { min: 45, max: 220, boostMs: 8000 },
  detective: { min: 0, max: 240, boostMs: 0 },
  tram: { min: 0, max: 120, boostMs: 0, required: 3 },
  dimsum: { min: 0, max: 100, boostMs: 0, required: 4 },
};

export function arcadeReward(kind, score, successes) {
  const { min, max, boostMs, required = 1 } = ARCADE_REWARDS[kind];
  // Keep the beginner-friendly participation floor, but never reward inactivity.
  return successes >= required
    ? { points: Math.max(min, Math.min(max, score)), boostMs }
    : { points: 0, boostMs: 0 };
}

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function snackGain(item, combo) {
  if (item.bad) return item.pts;
  return Math.round(item.pts * (item.ordered ? 2 : 1) * (combo >= 8 ? 1.5 : 1));
}

export function ferryPickup(item, turbo) {
  const bad = item.kind === 'bad';
  return {
    points: bad && turbo ? 15 : item.pts,
    hazard: bad && !turbo,
    counted: !bad,
    startsTurbo: item.kind === 'turbo',
  };
}

export function makeArcadeClock(startMs, maxStep = 0.08) {
  let lastMs = startMs, seconds = 0;
  const delta = nowMs => clamp((nowMs - lastMs) / 1000, 0, maxStep);
  return {
    get elapsed() { return seconds; },
    sample(nowMs) { return seconds + delta(nowMs); },
    tick(nowMs) {
      const dt = delta(nowMs);
      lastMs = Math.max(lastMs, nowMs);
      seconds += dt;
      return dt;
    },
    rebase(nowMs) { lastMs = nowMs; },
  };
}

export function runArcadeFrames(doc, step, onSuspend = () => {}) {
  const view = doc.defaultView;
  const clock = makeArcadeClock(view.performance.now());
  let frame = null, stopped = false;
  const schedule = () => {
    if (!stopped && !doc.hidden && frame == null) frame = view.requestAnimationFrame(tick);
  };
  const tick = now => {
    frame = null;
    if (stopped || doc.hidden) return;
    const dt = clock.tick(now);
    if (step(dt, clock.elapsed) !== false) schedule();
  };
  const cancel = () => {
    if (frame != null) view.cancelAnimationFrame(frame);
    frame = null;
  };
  const onVisibility = () => {
    cancel();
    clock.rebase(view.performance.now());
    if (doc.hidden) onSuspend();
    else schedule();
  };
  doc.addEventListener('visibilitychange', onVisibility);
  view.addEventListener('blur', onSuspend);
  schedule();
  return {
    time: () => stopped || doc.hidden ? null : clock.sample(view.performance.now()),
    stop() {
      stopped = true;
      cancel();
      doc.removeEventListener('visibilitychange', onVisibility);
      view.removeEventListener('blur', onSuspend);
    },
  };
}

export const BELL_WINDOW = 0.36;
export const BELL_PERFECT = 0.14;
export function createBellChart(notes, bpm, leadIn) {
  let beat = 0;
  return notes.map((note) => {
    const [lane, duration = 1] = Array.isArray(note) ? note : [note];
    const hitAt = leadIn + beat * 60 / bpm;
    beat += duration;
    return { lane, hitAt, judged: false };
  });
}

export function expireBellNotes(chart, time) {
  const missed = chart.filter(note => !note.judged && time - note.hitAt > BELL_WINDOW);
  for (const note of missed) note.judged = true;
  return missed;
}

export function strikeBell(chart, lane, time) {
  const note = chart.find(note => !note.judged && note.lane === lane && Math.abs(time - note.hitAt) <= BELL_WINDOW);
  if (!note) return null;
  note.judged = true;
  return Math.abs(time - note.hitAt) <= BELL_PERFECT ? 'perfect' : 'great';
}

// Most recent held input wins; releasing it restores an earlier still-held key.
export function heldDirections() {
  const holds = new Map();
  return {
    get value() { return [...holds.values()].at(-1) || 0; },
    press(source, direction) {
      if (holds.has(source)) return false;
      holds.set(source, direction);
      return true;
    },
    release(source) { holds.delete(source); },
    clear() { holds.clear(); },
  };
}

export function arcadePoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  // Bounding rect includes borders; canvas pixels cover only the content box.
  const scaleX = rect.width / Math.max(1, canvas.offsetWidth);
  const scaleY = rect.height / Math.max(1, canvas.offsetHeight);
  return {
    x: (((event.clientX - rect.left) / scaleX) - canvas.clientLeft) * canvas.width / Math.max(1, canvas.clientWidth),
    y: (((event.clientY - rect.top) / scaleY) - canvas.clientTop) * canvas.height / Math.max(1, canvas.clientHeight),
  };
}

export function arcadeKey(event) {
  const target = event.target;
  return !event.defaultPrevented && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey
    && !target?.isContentEditable && !['INPUT', 'SELECT', 'TEXTAREA'].includes(target?.tagName);
}

export function shuffled(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function snapshotPosition(sprite, time) {
  return {
    x: sprite.homeX + Math.sin(sprite.phase + time * sprite.speed) * sprite.amplitude,
    y: sprite.homeY + Math.sin(sprite.phase * 2 + time * 3) * 5,
  };
}

export function nearestSnapshot(sprites, point, radius = 33) {
  let nearest = null, distance = radius;
  for (const sprite of sprites) {
    const d = Math.hypot(sprite.x - point.x, sprite.y - point.y);
    if (d <= distance) { nearest = sprite; distance = d; }
  }
  return nearest;
}
