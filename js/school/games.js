import './games.css';
import { createRound, hasPractice, listSchoolActivities } from './games-activities.js';
import { drawCampusGame } from './games-illustrations.js';

export { listSchoolActivities };

// A short-lived synth bus. Only a real player action can create the context,
// never the school menu, a muted launch, or the first animation frame.
function createInstrument(win, volume, enabled) {
  const level = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  const voices = new Set();
  let context, audible = enabled && level > 0;
  function silence() {
    for (const voice of voices) {
      try { voice.stop(); } catch { /* already stopped */ }
      voice.disconnect();
    }
    voices.clear();
  }
  function note(pitch, seconds, wave = 'sine', scale = 1) {
    if (!audible || !context) return;
    const start = context.currentTime;
    const voice = context.createOscillator(), amp = context.createGain();
    voice.type = wave;
    voice.frequency.value = 261.6256 * 2 ** (pitch / 12);
    amp.gain.setValueAtTime(.0001, start);
    amp.gain.linearRampToValueAtTime(.093 * level * scale, start + Math.min(.066, seconds / 4));
    amp.gain.exponentialRampToValueAtTime(.0001, start + seconds);
    voice.connect(amp).connect(context.destination);
    voices.add(voice);
    voice.onended = () => { voices.delete(voice); voice.disconnect(); amp.disconnect(); };
    voice.start(start); voice.stop(start + seconds + .015);
  }
  return {
    note, silence,
    get audible() { return audible; },
    unlock() {
      if (!audible) return;
      try {
        context ||= new (win.AudioContext || win.webkitAudioContext)();
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch { audible = false; }
    },
    toggle() {
      audible = !audible && level > 0;
      if (audible) this.unlock();
      else silence();
    },
    dispose() { silence(); context?.close().catch(() => {}); context = null; },
  };
}

export function mountSchoolGame({
  root, roomId, activityId, lang = 'en', language, volume = 1, soundOn = true,
  reducedMotion = false, onComplete, onExit,
}) {
  const info = listSchoolActivities(roomId, lang).find(({ id }) => id === activityId);
  if (!info) throw new RangeError('Unknown campus activity for this room.');
  const doc = root.ownerDocument, win = doc.defaultView;
  const t = (en, zh) => lang === 'en' ? en : zh;
  const controller = new AbortController(), { signal } = controller;
  const music = createInstrument(win, volume, soundOn);
  const reduced = reducedMotion || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, label) => {
    const node = doc.createElement(tag);
    node.className = 'sg-' + cls;
    if (label) node.textContent = label;
    return node;
  };
  const button = (cls, label, fn) => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  function write(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  const panel = el('section', 'game');
  panel.setAttribute('aria-label', info.label);
  const head = el('div', 'head'), title = el('h2', 'title', info.label);
  const back = button('back', t('‹ Back', '‹ 返回'), exit);
  back.dataset.schoolGameExit = '';
  back.setAttribute('aria-keyshortcuts', 'Escape');
  const mute = button('mute', '', () => { music.toggle(); updateSound(); });
  mute.setAttribute('aria-keyshortcuts', 'm');
  const pause = button('pause', '', () => setPause(!paused));
  pause.setAttribute('aria-keyshortcuts', 'p');
  const board = el('div', 'board'), canvas = el('canvas', 'art');
  canvas.width = 640; canvas.height = 320;
  canvas.setAttribute('role', 'img');
  const context = canvas.getContext('2d');
  const pad = el('div', 'pad');
  const hint = el('p', 'hint'), altHint = el('span', 'translation');
  const infoRow = el('div', 'info'), progress = el('span', 'score');
  const status = el('p', 'status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');
  const controls = el('div', 'controls'), options = el('div', 'options');
  const practice = button('practice', '', () => start(!round.practice));
  const restart = button('restart', t('↻ Again', '↻ 重玩'), () => start(round.practice));
  const sheet = el('div', 'sheet'), resume = button('resume', t('▶ Resume', '▶ 繼續'), () => setPause(false));
  sheet.append(resume);
  sheet.hidden = true;
  head.append(back, title, mute, pause);
  board.append(canvas, sheet);
  infoRow.append(progress, status);
  options.append(restart);
  if (hasPractice(activityId)) options.append(practice);
  pad.append(hint, infoRow, controls, options);
  panel.append(head, board, pad);
  root.replaceChildren(panel);

  let round, buttons, paused = false, completed = false, frame = 0, last = 0;
  function updateSound() {
    write(mute, music.audible ? t('Sound', '有聲') : t('Muted', '靜音'));
    mute.setAttribute('aria-pressed', String(music.audible));
    mute.disabled = volume === 0;
  }
  function updatePause() {
    pause.disabled = round.done;
    write(pause, paused ? t('Resume', '繼續') : t('Pause', '暫停'));
    sheet.hidden = !paused;
    pad.inert = paused;
    controls.hidden = round.done;
    panel.classList.toggle('sg-finished', round.done);
  }
  function refresh() {
    const { score, goal, labels, cue, text, done, id, picked, target } = round;
    write(progress, (done ? '★ ' : '') + score + ' / ' + goal);
    const match = id === 'beanbag' ? labels[round.order.indexOf(target)] : '';
    const next = id === 'garden' ? t('Next: ', '下一格：') + labels[cue]
      : id === 'slide' || id === 'run' || id === 'swim' ? t('Next: ', '下一步：') + labels[cue] : '';
    const message = done || round.flight ? text
      : id === 'concert' && volume === 0 ? t('Sound effects are off in Settings.', '設定中的音效已關閉。')
        : match ? (round.miss ? text + ' ' : t('Aim for ', '瞄準：')) + match
          : next || text || (round.practice ? t('Practice', '練習') : t('Ready!', '準備！'));
    write(status, message);
    const description = info.label + ' · ' + message + ' · ' + score + '/' + goal;
    if (canvas.getAttribute('aria-label') !== description) canvas.setAttribute('aria-label', description);
    for (const [i, b] of buttons.entries()) {
      const checked = (id === 'notices' || id === 'pickup') && picked.includes(i);
      const hot = cue === i;
      const state = hot ? 'ready' : checked ? 'checked' : '';
      if (b.dataset.cue !== state) b.dataset.cue = state;
      write(b.lastChild, (hot || checked ? '✓ ' : '') + labels[i]);
      if (id === 'concert') {
        const pressed = String(i === round.choice);
        if (b.getAttribute('aria-pressed') !== pressed) b.setAttribute('aria-pressed', pressed);
      }
    }
    drawCampusGame(context, round, roomId, reduced, lang !== 'en');
    if (done) {
      updatePause();
      if (!completed) {
        completed = true;
        onComplete?.();
      }
      if (!signal.aborted) restart.focus({ preventScroll: true });
    }
  }
  function play(i) {
    if (paused || doc.hidden || signal.aborted || round.done || round.flight) return;
    music.unlock();
    if (activityId === 'concert') music.silence();
    round.press(i);
    refresh();
    animate();
  }
  function start(practising = false) {
    if (signal.aborted) return;
    stopFrame();
    music.silence();
    round = createRound(activityId, lang, { practice: practising, note: music.note });
    hint.textContent = round.hint;
    if (language === 'bilingual') { altHint.textContent = round.altHint; hint.append(altHint); }
    const regular = activityId === 'swim' || activityId === 'run' ? t('Race', '回到比賽') : t('Normal speed', '正常速度');
    write(practice, practising ? regular : t('Easy practice', '輕鬆練習'));
    buttons = round.labels.map((label, i) => {
      const b = button('action', '', () => play(i));
      const key = String(i + 1);
      b.dataset.schoolGameAction = key;
      b.setAttribute('aria-keyshortcuts', key + (round.labels.length === 2 ? i ? ' ArrowRight' : ' ArrowLeft' : ''));
      const tag = el('span', 'key', round.labels.length === 2 ? (i ? '→' : '←') : round.labels.length === 1 ? '↵' : key);
      tag.setAttribute('aria-hidden', 'true');
      b.append(tag, el('span', 'name', label));
      return b;
    });
    controls.replaceChildren(...buttons);
    paused = doc.hidden;
    updatePause();
    refresh();
    (paused ? resume : buttons[0]).focus({ preventScroll: true });
    animate();
  }
  function animate() {
    if (!frame && !paused && round.motion && !signal.aborted) frame = win.requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (signal.aborted || paused || doc.hidden) return;
    if (!last || now - last >= 1000 / 32) {
      round.step(last ? Math.min((now - last) / 1000, .1) : 0);
      last = now;
      refresh();
    }
    if (!round.motion) last = 0;
    animate();
  }
  function stopFrame() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = last = 0;
  }
  function setPause(value) {
    if (signal.aborted || paused === value || round.done || (!value && doc.hidden)) return;
    paused = value;
    if (paused) { music.silence(); stopFrame(); }
    else { music.unlock(); animate(); }
    updatePause();
    (paused ? resume : buttons[Math.max(0, round.cue)]).focus({ preventScroll: true });
  }
  function cleanup() {
    if (signal.aborted) return;
    controller.abort();
    stopFrame();
    music.dispose();
    panel.remove();
  }
  function exit() {
    if (signal.aborted) return;
    cleanup();
    onExit?.();
  }
  function onKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || doc.hidden) return;
    const key = event.key.toLowerCase();
    if (key === 'tab') return; // Let the existing school dialog handle its tab ring.
    const number = /^[123]$/.test(key) ? Number(key) - 1 : -1;
    let action;
    if (key === 'escape') action = exit;
    else if (key === 'm') action = () => mute.click();
    else if (key === 'p') action = () => setPause(!paused);
    else if (key === 'enter' || key === ' ') {
      const focused = doc.activeElement;
      action = () => (panel.contains(focused) && focused.tagName === 'BUTTON'
        ? focused : paused ? resume : round.done ? restart : buttons[0]).click();
    } else if (!paused && !round.done) {
      const index = buttons.length !== 2 ? number : key === 'arrowleft' ? 0 : key === 'arrowright' ? 1 : number;
      if (buttons[index]) action = () => {
        buttons[index].focus({ preventScroll: true });
        play(index);
      };
    }
    // Do not let game inputs trigger another action on the street or tour.
    if (!action) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) action();
  }
  win.addEventListener('keydown', onKey, { capture: true, signal });
  win.addEventListener('blur', () => setPause(true), { signal });
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) setPause(true); }, { signal });
  updateSound();
  start();
  return cleanup;
}
