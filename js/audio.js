// ============================================================
// Tiny WebAudio sound engine — no audio files needed.
// ============================================================
import { streetMusic } from './systems/street-music.js';

let ctx = null;
let effectsVolume = 1;
let musicVolume = 1;
const musicVoices = new Set();

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.18, when = 0, slideTo = null, channel = 'effects') {
  const volume = channel === 'music' ? musicVolume : effectsVolume;
  if (volume <= 0) return;
  const a = ac();
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  if (channel === 'music') {
    // Soft attack avoids clicks on sustained bass notes.
    gain.gain.setValueAtTime(.0001, t0);
    gain.gain.linearRampToValueAtTime(vol * volume, t0 + .014);
  } else gain.gain.setValueAtTime(vol * volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  if (channel === 'music') {
    const voice = { osc, gain: gain.gain };
    musicVoices.add(voice);
    osc.onended = () => musicVoices.delete(voice);
  }
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const ferryNoise = new WeakMap();
function harbourFoam(context) {
  if (ferryNoise.has(context)) return ferryNoise.get(context);
  // Keep one small reusable buffer per audio context. Filtered noise sounds like
  // water, without a downloaded recording or a running audio loop.
  const rate = 12000;
  const buffer = context.createBuffer(1, rate * 3, rate);
  const samples = buffer.getChannelData(0);
  let state = 41763;
  for (let i = 0; i < samples.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    samples[i] = state / 2147483648 - 1;
  }
  ferryNoise.set(context, buffer);
  return buffer;
}

// Ferry cues use the same context and effects preference as the rest of the game.
// The caller stops them when a rider skips or when the tab is hidden.
export function playFerrySound(phase) {
  if (!(effectsVolume > 0) || !['short', 'voyage', 'dock'].includes(phase)) return;
  const context = ac(), now = context.currentTime, bus = context.createGain();
  const active = new Map();
  bus.gain.value = effectsVolume;
  bus.connect(context.destination);

  function play(source, tail, start, end) {
    active.set(source, tail);
    source.addEventListener('ended', () => {
      const chain = active.get(source);
      if (!chain) return;
      source.disconnect();
      chain.forEach(node => node.disconnect());
      active.delete(source);
      if (!active.size) bus.disconnect();
    }, { once: true });
    source.start(now + start);
    source.stop(now + end);
  }

  function horn(frequency, start, seconds, level, wave = 'sine') {
    const voice = context.createOscillator(), volume = context.createGain();
    const at = now + start;
    voice.type = wave;
    voice.frequency.setValueAtTime(frequency * .985, at);
    voice.frequency.linearRampToValueAtTime(frequency, at + .12);
    voice.frequency.linearRampToValueAtTime(frequency * .978, at + seconds);
    volume.gain.setValueAtTime(.0001, at);
    volume.gain.linearRampToValueAtTime(level, at + Math.min(.09, seconds * .26));
    volume.gain.setValueAtTime(level * .89, at + seconds * .58);
    volume.gain.exponentialRampToValueAtTime(.0001, at + seconds);
    voice.connect(volume).connect(bus);
    play(voice, [volume], start, start + seconds + .015);
  }

  function wash(seconds, loudness) {
    const noise = context.createBufferSource(), tint = context.createBiquadFilter(), swell = context.createGain();
    noise.buffer = harbourFoam(context);
    tint.type = 'bandpass';
    tint.frequency.setValueAtTime(790, now);
    tint.frequency.exponentialRampToValueAtTime(465, now + seconds);
    tint.Q.value = .48;
    swell.gain.setValueAtTime(0, now);
    swell.gain.linearRampToValueAtTime(loudness, now + seconds * .18);
    swell.gain.linearRampToValueAtTime(loudness * .43, now + seconds * .43);
    swell.gain.linearRampToValueAtTime(loudness * .82, now + seconds * .63);
    swell.gain.linearRampToValueAtTime(0, now + seconds);
    noise.connect(tint).connect(swell).connect(bus);
    play(noise, [tint, swell], 0, seconds + .015);
  }

  if (phase === 'dock') {
    wash(.38, .047);
    horn(440, .085, .21, .045);
    horn(658, .16, .33, .031);
  } else {
    const short = phase === 'short';
    wash(short ? .67 : 2.17, .21);
    const length = short ? .35 : .69;
    horn(147, .12, length, .089, 'triangle');
    horn(294, .13, length * .96, .043);
    horn(439, .14, length * .91, .024);
  }

  let stopped = false;
  return () => {
    if (stopped || context.state === 'closed') return;
    stopped = true;
    const stopAt = context.currentTime;
    bus.gain.setTargetAtTime(0, stopAt, .012);
    for (const source of active.keys()) source.stop(stopAt + .06);
  };
}

export const sfx = {
  unlock() { ac(); },  // call on first user gesture
  setMusicFocus(owner, active) {
    if (active) musicFocus.add(owner);
    else musicFocus.delete(owner);
    syncBgm();
  },

  coin() {
    tone(988, 0.07, 'square', 0.11);
    tone(1319, 0.12, 'square', 0.12, 0.05);
    tone(1568, 0.18, 'triangle', 0.08, 0.1);
  },
  chestFound() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.16, i * 0.09));
  },
  correct() {
    tone(660, 0.1, 'triangle', 0.18);
    tone(880, 0.22, 'triangle', 0.18, 0.1);
  },
  wrong() {
    tone(220, 0.25, 'sawtooth', 0.12, 0, 140);
  },
  timeout() {
    tone(330, 0.15, 'square', 0.1);
    tone(247, 0.3, 'square', 0.1, 0.15);
  },
  tick() {
    tone(1200, 0.04, 'square', 0.05);
  },
  victory() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.14));
  },
  click() {
    tone(700, 0.06, 'sine', 0.1);
  },
  horn() {
    tone(440, 0.18, 'square', 0.14);
    tone(349, 0.28, 'square', 0.14, 0.14);
  },
  bark() {
    tone(520, 0.07, 'square', 0.12, 0, 320);
    tone(560, 0.08, 'square', 0.12, 0.12, 340);
  },
  whoosh() {
    tone(160, 0.5, 'sawtooth', 0.07, 0, 950);
    tone(880, 0.45, 'sine', 0.06, 0.25, 180);
  },
  firework() {
    tone(300, 0.5, 'sine', 0.1, 0, 1200);                       // whistle up
    [880, 1175, 988, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, 0.5 + i * 0.06));
  },
  fanfare() {
    [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) =>
      tone(f, 0.2, 'triangle', 0.15, i * 0.09));
  },
  bell(freq, dur = 0.36, shimmer = false) {
    if (effectsVolume <= 0) return;
    tone(freq, dur, 'triangle', 0.18);
    tone(freq * 2, dur, 'sine', 0.035);
    if (shimmer) tone(freq * 1.5, dur, 'sine', 0.028);
  },
  camera() {
    tone(1480, 0.04, 'square', 0.08);
    tone(880, 0.12, 'sine', 0.06, 0.05);
  },
};

// ------------------------------------------------------------
// Street music: one evolving score and at most one pending step.
// ------------------------------------------------------------
const musicFocus = new Set();
let score = null;
let bgmTimer = null;
let bgmMuted = false;

function playBeat() {
  bgmTimer = null;
  if (!canPlayMusic()) return;
  const { melody, wave, tail, bass, bassTail, delay } = score.next().value;
  if (melody) tone(melody, tail, wave, .045, 0, null, 'music');
  if (bass) tone(bass, bassTail, 'sine', .05, 0, null, 'music');
  bgmTimer = setTimeout(playBeat, delay);
}

function canPlayMusic() {
  return score && !musicFocus.size && !bgmMuted && musicVolume > 0 && !document.hidden;
}

// User mute and volume are independent from temporary arcade/ride silence.
// Fade only active music voices, never suspend the shared effects context.
function syncBgm() {
  if (canPlayMusic()) {
    if (bgmTimer === null) bgmTimer = setTimeout(playBeat, 180);
    return;
  }
  if (bgmTimer !== null) clearTimeout(bgmTimer);
  bgmTimer = null;
  for (const { osc, gain } of musicVoices) {
    const now = osc.context.currentTime;
    const level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    gain.linearRampToValueAtTime(0, now + .01);
    osc.stop(now + .01);
  }
  musicVoices.clear();
}

export function startBgm() {
  if (score) return;
  ac();
  score = streetMusic();
  document.addEventListener('visibilitychange', syncBgm);
  syncBgm();
}

export function toggleBgm() {
  bgmMuted = !bgmMuted;
  syncBgm();
  return bgmMuted;
}

export function setMusicVolume(value) {
  musicVolume = Math.max(0, Math.min(1, Number(value)));
  syncBgm();
}
export function setEffectsVolume(value) { effectsVolume = Math.max(0, Math.min(1, Number(value))); }
export function stopAudio() {
  score = null;
  musicFocus.clear();
  document.removeEventListener('visibilitychange', syncBgm);
  syncBgm();
  ctx?.close();
  ctx = null;
}
