import { MtrAudio } from '../systems/mtr-audio.js';

// This part of the Tsuen Wan line follows geographic order, not the game's
// destination IDs. Admiralty is shown in transit, but is not a game spawn.
const LINE = Object.freeze([
  { id: 'mong', zh: '旺角', en: 'Mong Kok', tile: '#ab526a' },
  { id: 'yau', zh: '油麻地', en: 'Yau Ma Tei', tile: '#51738b' },
  { id: 'jordan', zh: '佐敦', en: 'Jordan', tile: '#527b65' },
  { id: 'tst', zh: '尖沙咀', en: 'Tsim Sha Tsui', tile: '#545d74' },
  { id: 'admiralty', zh: '金鐘', en: 'Admiralty', tile: '#4e72a7' },
  { id: 'central', zh: '中環', en: 'Central', tile: '#a45b62' },
]);
const GAME_STATIONS = ['jordan', 'tst', 'central', 'yau', 'mong'];
const COPY = {
  game: ['香港尋寶專列', 'Treasure Hunt train'],
  line: ['荃灣綫', 'Tsuen Wan Line'],
  route: ['遊戲內列車路線', 'In-game train route'],
  title: ['港鐵列車旅程', 'MTR train ride'],
  skip: ['略過動畫', 'Skip animation'],
  cancel: ['留喺原站', 'Stay here'],
  soundOn: ['音效開', 'Sound on'],
  soundOff: ['音效關', 'Sound off'],
  soundDisabled: ['設定已靜音', 'Muted in Settings'],
  soundUnavailable: ['音效未能播放', 'Sound unavailable'],
  audioGuide: ['列車音效', 'Train sound'],
  here: ['目前所在', 'You are here'],
  ride: ['乘搭列車', 'Ride train'],
  cross: ['過海去中環', 'Cross to Central'],
  choose: ['港鐵荃灣綫：選擇目的地', 'Tsuen Wan Line · Choose your stop'],
  platform: ['月台', 'Platform'],
  train: ['列車行駛中', 'Train in motion'],
  boarding: ['車門已開，請上車。', 'Doors are open. Time to board.'],
  closing: ['車門就快關上，請讓開門口。', 'Doors closing. Keep the doorway clear.'],
  travelling: ['列車已開出。', 'The train is on its way.'],
  arrived: ['到站喇！小心月台空隙。', 'We’re here! Watch the platform gap.'],
};

export function mtrCopy(key, language) {
  const [zh, en] = COPY[key];
  return language === 'zh-HK' ? zh : language === 'en' ? en : zh + ' · ' + en;
}

export function mtrStopName(stop, language) {
  return language === 'zh-HK' ? stop.zh : language === 'en' ? stop.en : stop.zh + ' ' + stop.en;
}

export function mtrStation(gameIndex) {
  if (Number.isInteger(gameIndex)) return LINE.find(stop => stop.id === GAME_STATIONS[gameIndex]);
}

export function mtrRoute(fromIndex, toIndex) {
  const from = LINE.indexOf(mtrStation(fromIndex));
  const to = LINE.indexOf(mtrStation(toIndex));
  if (from < 0 || to < 0 || from === to) return [];
  const route = LINE.slice(Math.min(from, to), Math.max(from, to) + 1);
  return from < to ? route : route.reverse();
}

export class MtrRide {
  constructor(root) {
    this.root = root;
    this.dialog = root.closest('[role="dialog"]');
    this.card = root.closest('.mtr-card');
    this.w = root.ownerDocument.defaultView;
    const find = name => root.querySelector('[data-mtr-' + name + ']');
    this.el = Object.fromEntries([
      'title', 'eyebrow', 'line', 'from', 'to', 'route', 'station',
      'platform', 'next', 'status', 'skip', 'sound', 'cancel',
    ].map(key => [key, find(key)]));
    this.muted = false;
    this.run = null;
    this.el.skip.addEventListener('click', () => this.finish(true));
    this.el.cancel.addEventListener('click', () => this.cancel());
    this.el.sound.addEventListener('click', () => {
      if (!this.run) return;
      this.muted = !this.muted;
      this.run.sound.setMuted(this.muted);
      this.updateSound();
    });
  }

  play({ from, to, language, volume, reducedMotion }) {
    const route = mtrRoute(from, to);
    if (this.run || !route.length) return Promise.resolve(false);
    const quietMotion = reducedMotion || this.w.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const durations = quietMotion ? [300, 500, 770, 510] : [800, 700, 1350 + route.length * 180, 860];
    const sound = new MtrAudio({
      volume, muted: this.muted, AudioContext: this.w.AudioContext || this.w.webkitAudioContext,
    });
    sound.unlock(); // this call stays on the original station-selection click
    let resolve;
    const done = new Promise(finish => { resolve = finish; });
    const run = { sound, resolve, language, route, quietMotion, timers: [] };
    this.run = run;
    const dest = route.at(-1);
    const word = key => mtrCopy(key, language);
    const label = stop => mtrStopName(stop, language);

    this.el.eyebrow.textContent = word('game');
    this.el.line.textContent = word('line');
    this.el.title.textContent = word('title');
    this.el.from.textContent = label(route[0]);
    this.el.to.textContent = label(dest);
    this.el.route.setAttribute('aria-label', word('route'));
    this.el.route.style.setProperty('--stop-count', route.length);
    this.el.route.replaceChildren(...route.map((stop) => {
      const li = this.root.ownerDocument.createElement('li');
      li.dataset.station = stop.id;
      const title = this.root.ownerDocument.createElement('span');
      title.textContent = label(stop);
      li.append(title);
      return li;
    }));
    this.el.platform.textContent = word('platform');
    this.el.skip.textContent = word('skip');
    this.el.cancel.textContent = word('cancel');
    this.el.sound.title = word('audioGuide');
    this.updateSound();
    this.root.dataset.motion = quietMotion ? 'reduced' : 'full';
    this.root.dataset.direction = LINE.indexOf(route[0]) < LINE.indexOf(dest) ? 'south' : 'north';
    this.card.classList.add('mtr-card--riding');
    this.root.classList.remove('hidden');
    this.dialog.setAttribute('aria-labelledby', this.el.title.id);
    this.el.skip.focus({ preventScroll: true });
    this.setStation(route[0], 0);
    this.phase(run, 'boarding', durations[0]);

    const later = (ms, handler) => {
      run.timers.push(this.w.setTimeout(() => { if (this.run === run) handler(); }, ms));
    };
    const startTravel = durations[0] + durations[1];
    const startArrival = startTravel + durations[2];
    later(durations[0], () => this.phase(run, 'closing', durations[1]));
    later(startTravel, () => {
      this.phase(run, 'travelling', durations[2]);
      this.setNext(route[1]);
    });
    for (let i = 1; i < route.length - 1; i++) {
      later(startTravel + durations[2] * i / (route.length - 1), () => {
        this.setStation(route[i], i);
        this.setNext(route[i + 1]);
      });
    }
    later(startArrival, () => {
      this.setStation(dest, route.length - 1);
      this.phase(run, 'arrived', durations[3]);
    });
    later(startArrival + durations[3], () => this.finish(true));
    return done;
  }

  setNext(stop) {
    const label = mtrStopName(stop, this.run.language);
    const { language } = this.run;
    this.el.next.textContent = language === 'zh-HK' ? '下一站：' + label
      : language === 'en' ? 'Next stop: ' + label : '下一站 / Next stop: ' + label;
  }

  setStation(stop, position) {
    const { language } = this.run;
    this.root.style.setProperty('--mtr-tile', stop.tile);
    this.el.station.textContent = mtrStopName(stop, language);
    [...this.el.route.children].forEach((li, i) => {
      li.dataset.passed = String(i < position);
      if (i === position) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
  }

  phase(run, phase, duration) {
    this.root.dataset.phase = phase;
    this.el.platform.textContent = mtrCopy(phase === 'travelling' ? 'train' : 'platform', run.language);
    if (phase !== 'travelling') this.el.next.textContent = '';
    this.el.status.textContent = mtrCopy(phase, run.language);
    run.sound.cue(phase, duration);
  }

  updateSound() {
    const { sound, language } = this.run;
    const available = sound.volume > 0 && Boolean(sound.AudioContext) && !sound.disposed;
    const enabled = available && !this.muted;
    this.el.sound.disabled = !available;
    this.el.sound.setAttribute('aria-label', mtrCopy('audioGuide', language));
    this.el.sound.setAttribute('aria-pressed', String(enabled));
    this.el.sound.textContent = mtrCopy(!available ? (sound.volume === 0 ? 'soundDisabled' : 'soundUnavailable') : enabled ? 'soundOn' : 'soundOff', language);
  }

  cancel() { this.finish(false); }

  finish(arrived) {
    const run = this.run;
    if (!run) return;
    this.run = null;
    run.timers.forEach(id => this.w.clearTimeout(id));
    run.sound.dispose();
    this.root.classList.add('hidden');
    this.card.classList.remove('mtr-card--riding');
    this.dialog.setAttribute('aria-labelledby', 'mtr-modal-title');
    this.el.status.textContent = '';
    delete this.root.dataset.phase;
    run.resolve(arrived);
  }
}
