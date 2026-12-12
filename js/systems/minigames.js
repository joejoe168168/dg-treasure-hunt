import { mountMarketArcade } from './market-arcade.js';
import { createPostcardTrail, mountPostcardTrail } from './postcard-trail.js';
import {
  ARCADE_REWARDS, arcadeReward, arcadePoint, arcadeKey, clamp, createBellChart,
  expireBellNotes, strikeBell, heldDirections, nearestSnapshot, runArcadeFrames,
  shuffled, snapshotPosition, snackGain, ferryPickup,
} from './arcade-rules.js';

// ============================================================
// DGJS & Hong Kong Cultural Arcade Mini-Games Suite:
//   1. 'bells'    — 🎵 女拔手鈴節奏大合奏 (Rhythm Hero + 3 Songs)
//   2. 'snacks'   — 🧋 旺角街頭小食狂熱 (Order Cravings, Magnet & Combos!)
//   3. 'ferry'    — ⛴️ 天星小輪維港衝浪 (4-Lane Victoria Harbour Dash!)
//   4. 'detective'— 📸 香江霓虹快拍神探 (Moving Skyline Viewfinder Shutter!)
//   5. 'postcards'— 📮 香港明信片尋寶 (Untimed, bilingual three-stop clue trail)
//   6. 'tram'     — Ding Ding Tracks: join three runs on Hong Kong Island
//   7. 'dimsum'   — Dim Sum Pairs: lift the bamboo lids to find matching dishes
// ============================================================

const BELL_NOTES = [
  { note: 'Do',  freq: 523.25, color: '#ff6b9a', glow: '#ff9ec2' },
  { note: 'Re',  freq: 587.33, color: '#ffb347', glow: '#ffd68a' },
  { note: 'Mi',  freq: 659.25, color: '#ffd84d', glow: '#fff09e' },
  { note: 'Fa',  freq: 698.46, color: '#bf90ff', glow: '#dcc0ff' },
  { note: 'Sol', freq: 783.99, color: '#4cd98c', glow: '#9ef6c4' },
  { note: 'La',  freq: 880.00, color: '#5cb8ff', glow: '#a8dcff' },
  { note: 'Ti',  freq: 987.77, color: '#ffa876', glow: '#ffd5a9' },
];

// Note numbers are physical lanes within each song; tuples hold longer beats.
const HANDBELL_SONGS = [
  {
    id: 'joy',
    name: '🎶 歡樂頌 Ode to Joy',
    bpm: 112,
    notes: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, [2, 1.5], [1, .5], [1, 2],
      2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, [1, 1.5], [0, .5], [0, 2]],
  },
  {
    id: 'twinkle',
    name: '✨ 小星星進行曲 Twinkle',
    bpm: 124,
    notes: [0, 0, 4, 4, 5, 5, [4, 2], 3, 3, 2, 2, 1, 1, [0, 2],
      4, 4, 3, 3, 2, 2, [1, 2], 4, 4, 3, 3, 2, 2, [1, 2],
      0, 0, 4, 4, 5, 5, [4, 2], 3, 3, 2, 2, 1, 1, [0, 2]],
  },
  {
    id: 'orient',
    name: '🏮 香江維港協奏曲 HK Finale',
    bpm: 136,
    notes: [0, 1, 2, 4, 5, 4, 2, 4, 5, 2, 1, 0, 1, 2, 5, 4, 1, 2, 0, 2, 4, 5, 2, 4, 5, 0],
  },
];

const SNAPSHOT_TARGETS = [
  { emoji: '🏫', name: '拔萃女小學 DGJS',       clue: '佐敦道一號的女校，學生練習手鈴。 · Handbells ring at the school for girls on Jordan Road.', zone: 'street' },
  { emoji: '🕰️', name: '尖沙咀鐘樓 Clock Tower', clue: '前火車總站留下的紅磚報時地標。 · A red-brick timekeeper from the old railway station.', zone: 'sky' },
  { emoji: '🏦', name: '中銀大廈 BOC Tower',     clue: '外牆斜線砌出大三角形的摩天大樓。 · Look for the skyscraper with diagonal lines forming big triangles.', zone: 'sky' },
  { emoji: '🎡', name: '香港摩天輪 Wheel',       clue: '中環海濱有一個可以載人升高的大圓圈。 · Cabins go up and around on the Central waterfront.', zone: 'sky' },
  { emoji: '🚋', name: '叮叮雙層電車 Tram',      clue: '沿港島街道走的雙層車，按鈴會叮叮響。 · Listen for the bell on this double-decker running on rails.', zone: 'street' },
  { emoji: '⛵', name: '鴨靈號帆船 Dukling',     clue: '維港上張開紅帆的傳統中式木船。 · A traditional wooden boat with red sails in Victoria Harbour.', zone: 'sea' },
  { emoji: '🦩', name: '九龍公園紅鸛 Flamingo',  clue: '九龍公園鳥湖入面的粉紅色水鳥。 · A pink bird that lives by the lake in Kowloon Park.', zone: 'street' },
  { emoji: '🎭', name: '西九戲曲中心 Xiqu',      clue: '銀色大門像拉開的舞台帷幕。 · Look for the arts venue with a silver entrance like opening stage curtains.', zone: 'sky' },
];

export class MiniGameManager {
  constructor({ document, sfx, onReward, onClose }) {
    this.doc = document;
    this.sfx = sfx;
    this.onReward = onReward;
    this.onClose = onClose;
    this.modal = document.getElementById('minigame-screen');
    this.titleEl = document.getElementById('minigame-title');
    this.subEl = document.getElementById('minigame-sub');
    this.stageEl = document.getElementById('minigame-stage');
    this.statusEl = document.getElementById('minigame-status');
    this.closeBtn = document.getElementById('minigame-close-btn');

    this.activeGame = null;
    this.cleanupFn = null;
    this.pendingBoostMs = 0;
    this.lastPostcards = [];
    this.lastMarketGames = {};

    this.closeBtn?.addEventListener('click', () => this.close());
    document.querySelectorAll('[data-open-minigame]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kind = btn.getAttribute('data-open-minigame');
        this.open(kind);
      });
    });
  }

  get isOpen() {
    return Boolean(this.modal && !this.modal.classList.contains('hidden'));
  }

  setStatus(text, live = false) {
    const setting = live ? 'polite' : 'off';
    if (this.statusEl.getAttribute('aria-live') !== setting) this.statusEl.setAttribute('aria-live', setting);
    if (this.statusEl.textContent !== text) this.statusEl.textContent = text;
  }

  makeRound() {
    const events = new AbortController();
    let frames = null;
    this.stageEl.addEventListener('keydown', e => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    }, { signal: events.signal });
    this.cleanupFn = () => { events.abort(); frames?.stop(); };
    return {
      signal: events.signal,
      time: () => frames?.time() ?? null,
      play: (step, onSuspend) => { frames = runArcadeFrames(this.doc, step, onSuspend); },
    };
  }

  readyRound(round, step, focus, ready, onSuspend) {
    // Render a preview; the timer waits while a new player reads the rules.
    step(0, 0);
    this.setStatus(ready, true);
    const start = this.doc.createElement('button');
    start.type = 'button';
    start.className = 'big-btn arcade-start';
    start.dataset.arcadeStart = '';
    start.textContent = '準備好就開始 · Start round';
    start.addEventListener('click', () => {
      start.remove();
      round.play(step, onSuspend);
      this.setStatus('開始！ · Go!');
      const scrollPanel = this.stageEl.closest('[data-dialog-scroll]');
      if (scrollPanel) scrollPanel.scrollTop = 0;
      focus?.focus({ preventScroll: true });
    }, { once: true, signal: round.signal });
    this.stageEl.insertBefore(start, this.stageEl.querySelector('.mg-back-btn'));
    start.focus();
    return start;
  }

  finishRound({ kind, heading, detail, score, successes, replay, neutral = false }) {
    const { points, boostMs } = arcadeReward(kind, score, successes);
    this.stopCurrent();
    this.activeGame = kind;
    const result = this.doc.createElement('div');
    result.className = 'arcade-result detective-clue';
    result.dataset.arcadeResult = kind;
    const title = this.doc.createElement('h3');
    title.tabIndex = -1;
    title.textContent = heading;
    const explanation = this.doc.createElement('p');
    explanation.textContent = detail;
    const again = this.doc.createElement('button');
    again.type = 'button';
    again.className = 'big-btn';
    again.dataset.arcadeReplay = '';
    again.textContent = '再玩一次 · Play again';
    again.addEventListener('click', replay, { once: true });
    result.append(title, explanation, again);
    this.stageEl.replaceChildren(result, this.makeBackMenuButton());
    this.setStatus(points
      ? '旅程加分 · +' + points + ' points' + (boostMs ? ' · 回街頭加速 / Boost on return' : '')
      : neutral ? '無計時練習完成！ · Untimed practice complete!' : '這回沒有加分，試多次啦！ · No points this time. Try again!', true);
    title.focus();
    if (points) {
      this.pendingBoostMs = Math.max(this.pendingBoostMs, boostMs);
      this.sfx?.fanfare?.();
      this.onReward?.({ kind, points, boostMs: 0 });
    }
    return false;
  }

  open(kind = 'menu') {
    if (!this.modal) return;
    this.stopCurrent();
    // Gate street music for the whole overlay. Switching songs, replaying or
    // returning to the picker must not restart it between games.
    this.sfx?.setMusicFocus?.('arcade', true);
    this.modal.classList.remove('hidden');
    if (kind === 'bells') this.startBells();
    else if (kind === 'snacks') this.startSnacks();
    else if (kind === 'ferry') this.startFerryDash();
    else if (kind === 'detective') this.startDetective();
    else if (kind === 'postcards') this.startPostcards();
    else if (kind === 'tram' || kind === 'dimsum') this.startMarketGame(kind);
    else this.renderMenu();
  }

  close() {
    const boostMs = this.pendingBoostMs;
    this.pendingBoostMs = 0;
    this.stopCurrent();
    this.modal?.classList.add('hidden');
    this.sfx?.setMusicFocus?.('arcade', false);
    // Reading results or starting a replay must not waste the street boost.
    if (boostMs) this.onReward?.({ kind: 'arcade-boost', points: 0, boostMs });
    this.onClose?.();
  }

  stopCurrent() {
    const cleanup = this.cleanupFn;
    this.cleanupFn = null;
    cleanup?.();
    this.activeGame = null;
  }

  makeBackMenuButton() {
    const btn = this.doc.createElement('button');
    btn.type = 'button';
    btn.className = 'secondary-btn mg-back-btn';
    btn.textContent = '← 返回小遊戲選單 All Mini-Games';
    btn.addEventListener('click', () => this.renderMenu());
    return btn;
  }

  renderMenu() {
    const returningFrom = this.activeGame;
    this.stopCurrent();
    this.activeGame = 'menu';
    this.titleEl.textContent = '🎮 香港尋寶街機中心 · HK Arcade';
    this.subEl.textContent = '想慢慢解謎，還是挑戰反應？ · Pick an untimed clue trail or an arcade challenge.';
    this.setStatus('揀一款小遊戲即刻開局 Choose an arcade game!', true);
    this.stageEl.replaceChildren();

    const cards = [
      {
        id: 'tram', icon: '🚋', title: '叮叮駁路軌', en: 'Ding Ding Tracks',
        desc: '轉動路軌，接通港島三站。 · Connect the rails to all three stops. +120',
      },
      {
        id: 'dimsum', icon: '🫖', title: '茶樓點心配對', en: 'Dim Sum Pairs',
        desc: '揭開蒸籠，找出四對點心。 · Lift the lids to match four pairs. +80–100',
      },
      {
        id: 'postcards', icon: '📮', title: '香港明信片尋寶', en: 'Hong Kong Postcard Trail',
        desc: '讀線索，走遍三站集齊郵印。不限時，可看提示。 · Solve three clues at your own pace. +60',
      },
      {
        id: 'bells',
        icon: '🎵',
        title: '女拔手鈴節奏大合奏',
        en: 'DGJS Handbell Rhythm Hero · 3 首名曲',
        desc: '跟住落下的音符踏準拍子，敲響手鈴累積連擊 · 贏校鈴印章 · 最高 +220 分',
      },
      {
        id: 'snacks',
        icon: '🧋',
        title: '旺角街頭小食狂熱',
        en: 'Mong Kok Street Snack Fever · 雙倍訂單 + 磁石',
        desc: '接住客人指定雙倍小食、金菠蘿油同磁石吸星，閃避地獄辣椒 · 最高 +220 分 + 加速',
      },
      {
        id: 'ferry',
        icon: '⛴️',
        title: '天星小輪維港衝浪',
        en: 'Star Ferry Harbour Dash · 橫渡維港',
        desc: '駕駛天星小輪穿梭四條海浪航道，收集巨型黃鴨與利是、避開紅帆船 · 最高 +220 分',
      },
      {
        id: 'detective',
        icon: '📸',
        title: '香江霓虹快拍神探',
        en: 'HK Skyline Paparazzi · 動態取景快門',
        desc: '移動相機鏡頭鎖定閃現嘅香港地標、電車同紅鸛，一擊快門影靚相 · 最高 +240 分',
      },
    ];
    const grid = this.doc.createElement('div');
    grid.className = 'minigame-menu-grid';
    for (const c of cards) {
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = 'minigame-choice-card';
      btn.dataset.gameId = c.id;
      btn.innerHTML = `<span class="mg-icon">${c.icon}</span><b>${c.title}</b><small>${c.en}</small><p>${c.desc}</p>`;
      btn.addEventListener('click', () => this.open(c.id));
      grid.appendChild(btn);
    }
    this.stageEl.appendChild(grid);
    if (returningFrom) grid.querySelector('[data-game-id="' + returningFrom + '"]')?.focus();
  }

  startMarketGame(kind) {
    this.stopCurrent();
    this.activeGame = kind;
    const tram = kind === 'tram';
    this.titleEl.textContent = tram ? '🚋 叮叮駁路軌 · Ding Ding Tracks' : '🫖 茶樓點心配對 · Dim Sum Pairs';
    this.subEl.textContent = tram
      ? '點按路軌或按格上數字，駁通電車和車站。 · Tap a rail or press its number to reach the stop.'
      : '點按或按 1–8，找出四對相同點心。 · Tap or press 1–8 to match four pairs.';
    const { signal } = this.makeRound();
    mountMarketArcade({
      kind, stage: this.stageEl, back: this.makeBackMenuButton(), signal, sfx: this.sfx,
      previous: this.lastMarketGames,
      setStatus: text => this.setStatus(text, true),
      finish: result => {
        if (!signal.aborted) this.finishRound({ kind, ...result, replay: () => this.startMarketGame(kind) });
      },
    });
  }

  startPostcards() {
    this.stopCurrent();
    this.activeGame = 'postcards';
    this.setStatus('', true);
    this.titleEl.textContent = '📮 香港明信片尋寶 · Postcard Trail';
    this.subEl.textContent = '讀線索，揀地點，為三張明信片蓋印。不用鬥快！ · Match each clue to a place. Take your time!';
    const trail = createPostcardTrail({ previous: this.lastPostcards });
    this.lastPostcards = trail.ids;
    this.cleanupFn = mountPostcardTrail({
      doc: this.doc, stage: this.stageEl, status: this.statusEl, trail,
      back: this.makeBackMenuButton(), onReplay: () => this.startPostcards(),
      onCorrect: () => this.sfx?.correct?.(),
      onReward: points => {
        this.sfx?.fanfare?.();
        this.onReward?.({ kind: 'postcards', points, boostMs: 0,
          message: '📮 香港明信片集齊！ · Postcards complete! +' + points });
      },
    });
  }

  // ==========================================================
  // 1. DGJS Handbell Rhythm Hero
  // ==========================================================
  startBells(songIdx = 0, practice = false) {
    this.stopCurrent();
    this.activeGame = 'bells';
    this.titleEl.textContent = '🎵 女拔手鈴節奏大合奏 · Rhythm Hero';
    const song = HANDBELL_SONGS[songIdx] || HANDBELL_SONGS[0];
    const lanes = BELL_NOTES.map((pitch, i) => ({
      ...pitch, key: String(i + 1), label: (i + 1) + ' · ' + pitch.note,
    }));
    const round = this.makeRound();
    this.subEl.textContent = practice
      ? '不用鬥快！等你敲中亮起的手鈴才到下一音。 · No timer. Press the highlighted key (1–7) or tap its bell when ready.'
      : '看下一音提示，音符到金線時按 1–7 或點按手鈴。 · Watch the next note. Press 1–7 or tap its bell at the gold line.';
    this.stageEl.replaceChildren();

    // Song switcher pills
    const songBar = this.doc.createElement('div');
    songBar.className = 'mg-song-bar';
    HANDBELL_SONGS.forEach((s, idx) => {
      const sb = this.doc.createElement('button');
      sb.type = 'button';
      sb.className = 'mg-song-pill' + (idx === songIdx ? ' active' : '');
      sb.textContent = s.name;
      sb.setAttribute('aria-pressed', String(idx === songIdx));
      sb.addEventListener('click', () => this.startBells(idx, practice), { signal: round.signal });
      songBar.appendChild(sb);
    });
    const practiceButton = this.doc.createElement('button');
    practiceButton.type = 'button';
    practiceButton.className = 'mg-song-pill' + (practice ? ' active' : '');
    practiceButton.dataset.bellPractice = '';
    practiceButton.setAttribute('aria-pressed', String(practice));
    practiceButton.textContent = '慢慢練習 · Untimed practice';
    practiceButton.addEventListener('click', () => this.startBells(songIdx, !practice), { signal: round.signal });
    songBar.appendChild(practiceButton);
    const cue = this.doc.createElement('p');
    cue.className = 'bell-next-note';
    if (practice) cue.setAttribute('role', 'status');
    this.stageEl.append(songBar, cue);

    const canvas = this.doc.createElement('canvas');
    canvas.width = 460;
    canvas.height = 205;
    canvas.className = 'snack-canvas rhythm-canvas';
    const instrument = this.doc.createElement('div');
    instrument.className = 'bell-instrument';
    instrument.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const row = this.doc.createElement('div');
    row.className = 'bell-row';
    const buttons = lanes.map((n, idx) => {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = 'bell-btn';
      b.style.setProperty('--bell-color', n.color);
      b.dataset.bellLane = n.key;
      b.setAttribute('aria-label', n.label);
      b.setAttribute('aria-keyshortcuts', n.key);
      b.innerHTML = `<kbd>${n.key}</kbd><b>${n.note}</b>`;
      // Finish on native click, not pointerdown: replacing the last bell mid-tap
      // can retarget touch-up to the newly mounted Back button.
      b.addEventListener('click', () => hitLane(idx), { signal: round.signal });
      row.appendChild(b);
      return b;
    });
    instrument.appendChild(row);
    this.stageEl.append(instrument, this.makeBackMenuButton());

    const fallTime = 1.55; // seconds from top of highway to hitY
    const hitY = 172;
    const laneW = canvas.width / lanes.length;
    // Untimed warm-up: the whole keyboard scale, then the chosen tune's first phrase.
    const notes = practice ? [0, 1, 2, 3, 4, 5, 6, ...song.notes.slice(0, 7)] : song.notes;
    const chart = createBellChart(notes, song.bpm, 2.65);
    const endTime = chart[chart.length - 1].hitAt + 1.25;

    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let perfects = 0;
    let greats = 0;
    const ripples = [];
    const sparks = [];
    const popups = [];
    const laneFlash = lanes.map(() => 0);
    const lastPresses = lanes.map(() => -Infinity);
    const nextNote = () => chart.find(note => !note.judged);
    let previousCue = null;
    let practiceHint = '';
    const updateCue = note => {
      if (previousCue === note) return;
      previousCue = note;
      const label = note ? lanes[note.lane].label : '';
      cue.textContent = label ? '下一音 · Next: ' + label : '全部音符已奏完 · End of tune';
      cue.dataset.bellNext = note ? lanes[note.lane].key : '';
      for (const [i, button] of buttons.entries()) button.classList.toggle('bell-next', i === note?.lane);
    };
    const updateMisses = elapsed => {
      if (practice) return;
      for (const note of expireBellNotes(chart, elapsed)) {
        combo = 0;
        popups.push({ x: (note.lane + .5) * laneW, y: hitY - 10, text: 'MISS', color: '#ff8a9e', life: .45 });
      }
    };

    const addBurst = (x, y, color, text, subColor = '#fff') => {
      ripples.push({ x, y, r: 10, alpha: 1, color });
      popups.push({ x, y: y - 14, text, color: subColor, life: 0.72 });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
        const sp = 55 + Math.random() * 95;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 25, color, life: 0.55 });
      }
    };

    const hitLane = (lane) => {
      const elapsed = round.time();
      if (elapsed == null || elapsed - lastPresses[lane] < .085) return;
      lastPresses[lane] = elapsed;
      laneFlash[lane] = 1;
      updateMisses(elapsed);
      const next = nextNote();
      let judgment = null;
      if (practice) {
        if (next?.lane === lane) { next.judged = true; judgment = 'perfect'; }
      } else {
        judgment = strikeBell(chart, lane, elapsed);
      }
      const cx = (lane + 0.5) * laneW;
      if (judgment) {
        practiceHint = '';
        combo++;
        maxCombo = Math.max(maxCombo, combo);
        const feverMult = combo >= 8 ? 2 : combo >= 4 ? 1.5 : 1;
        if (judgment === 'perfect') {
          perfects++;
          const pts = Math.round(12 * feverMult);
          score += pts;
          this.sfx.bell?.(lanes[lane].freq, 0.42, combo >= 5);
          addBurst(cx, hitY, lanes[lane].color, `PERFECT! +${pts}`, '#ffe66d');
        } else {
          greats++;
          const pts = Math.round(8 * feverMult);
          score += pts;
          this.sfx.bell?.(lanes[lane].freq, 0.32);
          addBurst(cx, hitY, lanes[lane].glow, `GREAT! +${pts}`, '#9ef6c4');
        }
      } else {
        // Free-play chime even when tapping between beats!
        if (practice && next) practiceHint = ' · 試按 / Try ' + lanes[next.lane].label;
        combo = 0;
        this.sfx.bell?.(lanes[lane].freq, 0.22);
        ripples.push({ x: cx, y: hitY, r: 8, alpha: 0.65, color: lanes[lane].color });
      }
    };

    const onCanvasStrike = e => {
      if (e.button !== 0) return;
      const { x } = arcadePoint(canvas, e);
      hitLane(clamp(Math.floor(x / laneW), 0, lanes.length - 1));
    };
    const onKey = (e) => {
      if (round.time() == null || !arcadeKey(e)) return;
      const pick = /^(?:Digit|Numpad)?([1-7])$/.exec(e.code || e.key)?.[1];
      const alternate = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'].indexOf(e.code);
      const lane = pick ? Number(pick) - 1 : alternate;
      if (lane < 0 || lane >= lanes.length) return;
      e.preventDefault();
      hitLane(lane);
    };
    canvas.addEventListener('click', onCanvasStrike, { signal: round.signal });
    window.addEventListener('keydown', onKey, { signal: round.signal });

    const render = (dt, elapsed) => {
      updateMisses(elapsed);
      const next = nextNote();
      updateCue(next);

      // Royal DGJS velvet concert hall stage background
      const fever = combo >= 6;
      const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      bgGrad.addColorStop(0, fever ? '#2d1854' : '#121b46');
      bgGrad.addColorStop(1, fever ? '#4a1d5e' : '#1f2f72');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Diatonic seven-note lanes and beat indicators
      for (let i = 0; i < lanes.length; i++) {
        const x0 = i * laneW;
        ctx.fillStyle = next?.lane === i ? 'rgba(255,219,123,0.17)' : (i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)');
        ctx.fillRect(x0, 0, laneW, canvas.height);
        if (laneFlash[i] > 0.01) {
          ctx.fillStyle = lanes[i].color + Math.round(laneFlash[i] * 95).toString(16).padStart(2, '0');
          ctx.fillRect(x0 + 3, 0, laneW - 6, canvas.height);
          laneFlash[i] = Math.max(0, laneFlash[i] - dt * 5.5);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, canvas.height); ctx.stroke();
      }

      // Golden Hit Bar & Target Receptor Circles
      ctx.fillStyle = fever ? 'rgba(255, 216, 77, 0.34)' : 'rgba(255, 211, 92, 0.22)';
      ctx.fillRect(0, hitY - 12, canvas.width, 24);
      for (let i = 0; i < lanes.length; i++) {
        const cx = (i + 0.5) * laneW;
        ctx.strokeStyle = lanes[i].color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, hitY, 16, 0, Math.PI * 2); ctx.stroke();
      }

      // Falling Musical Handbell Orbs!
      for (const n of chart) {
        if (n.judged || (practice && n !== next)) continue;
        const dtHit = practice ? 0 : n.hitAt - elapsed;
        if (dtHit > fallTime) continue;
        const progress = 1 - (dtHit / fallTime);
        const ny = 14 + progress * (hitY - 14);
        const nx = (n.lane + 0.5) * laneW;
        const spec = lanes[n.lane];

        // Glowing trail + orb + bell icon
        ctx.fillStyle = spec.glow + '44';
        ctx.beginPath(); ctx.roundRect(nx - 11, ny - 26, 22, 26, 8); ctx.fill();
        ctx.fillStyle = spec.color;
        ctx.beginPath(); ctx.arc(nx, ny, 15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#141a3a';
        ctx.font = 'bold 17px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spec.key, nx, ny + 1);
      }

      // Shockwave ripples, sparks & floating judgements
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * 135;
        rp.alpha -= dt * 2.8;
        if (rp.alpha <= 0) { ripples.splice(i, 1); continue; }
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 220 * dt; sp.life -= dt;
        if (sp.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0, sp.life / 0.55);
        ctx.beginPath(); ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= dt * 36; p.life -= dt;
        if (p.life <= 0) { popups.splice(i, 1); continue; }
        ctx.font = 'bold 14px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }

      // Top HUD inside rhythm canvas (Progress bar + Combo badge!)
      const songProg = practice ? perfects / chart.length : Math.min(1, elapsed / endTime);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(10, 8, canvas.width - 20, 6);
      ctx.fillStyle = fever ? '#ff85c2' : '#ffd84d';
      ctx.fillRect(10, 8, (canvas.width - 20) * songProg, 6);

      if (combo >= 2) {
        ctx.font = 'bold 16px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = fever ? '#ff9ee2' : '#ffe066';
        ctx.fillText(`${fever ? '🔥 FEVER ' : ''}COMBO ×${combo}`, canvas.width - 14, 28);
      }

      this.setStatus(practice
        ? '練習進度 · Practice: ' + perfects + '/' + chart.length + practiceHint
        : '🎼 ' + song.name + ' · 得分 Score +' + score + ' · 最佳連擊 / Best combo ×' + maxCombo);
      if (practice ? !next : elapsed >= endTime) {
        const hits = perfects + greats;
        const heading = practice || !hits ? '🎵 練習完畢 · Practice complete'
          : perfects / chart.length >= .55 ? '🏆 S 級首席金鈴手 · S rank'
            : hits / chart.length >= .48 ? '🌟 A 級合奏達人 · A rank' : '🎵 B 級手鈴新星 · B rank';
        return this.finishRound({
          kind: 'bells', heading,
          detail: '敲中 ' + hits + '/' + chart.length + ' 個音符 · ' + hits + '/' + chart.length + ' notes hit'
            + (practice ? ' · 練習不計分 / Practice is not scored' : ' · Best combo ×' + maxCombo + (hits ? ' · 校鈴印章 / Handbell stamp' : '')),
          score, successes: practice ? 0 : hits, replay: () => this.startBells(songIdx, practice), neutral: practice,
        });
      }
    };
    const start = this.readyRound(round, render, buttons[0], practice
      ? '由音階開始，再練習選定的旋律。 · Warm up with the scale, then try the selected tune. No points or timer.'
      : '先選歌曲，準備好才開始。也可先慢慢練習。 · Start when ready, or practise with no timer first.');
    // Keep all seven keys in view on short screens. Song changes still work below
    // the instrument, with tab order matching the new layout during playback.
    start.addEventListener('click', () => instrument.after(songBar), { once: true, signal: round.signal });
  }

  // ==========================================================
  // 2. Mong Kok Street Snack Fever (Cravings, Magnet, Golden Bun & Combos!)
  // ==========================================================
  startSnacks() {
    this.stopCurrent();
    this.activeGame = 'snacks';
    this.titleEl.textContent = '🧋 旺角街頭小食狂熱 · Snack Fever';
    this.subEl.textContent = '拖動籃子或按 ←/→。綠圈小食雙倍，避開辣椒！ · Move or drag the basket. Green-ring snacks are double points; avoid chillies!';
    const round = this.makeRound();
    this.stageEl.replaceChildren();

    const canvas = this.doc.createElement('canvas');
    canvas.width = 460;
    canvas.height = 265;
    canvas.className = 'snack-canvas';
    this.stageEl.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    // Exact 2-button mobile thumb bar checked by mobile-audit.mjs!
    const touchPad = this.doc.createElement('div');
    touchPad.className = 'snack-touch-controls';
    const leftPad = this.doc.createElement('button');
    leftPad.type = 'button'; leftPad.className = 'snack-pad-btn'; leftPad.textContent = '◀ 左移 Left';
    const rightPad = this.doc.createElement('button');
    rightPad.type = 'button'; rightPad.className = 'snack-pad-btn'; rightPad.textContent = '右移 Right ▶';
    touchPad.append(leftPad, rightPad);
    this.stageEl.append(touchPad, this.makeBackMenuButton());

    const SNACK_POOL = [
      { id: 'waffle', emoji: '🧇', name: '雞蛋仔', pts: 14, speed: 132 },
      { id: 'tart',   emoji: '🥧', name: '酥皮蛋撻', pts: 14, speed: 140 },
      { id: 'skew',   emoji: '🍢', name: '咖喱魚蛋', pts: 18, speed: 152 },
      { id: 'tea',    emoji: '🧋', name: '絲襪奶茶', pts: 22, speed: 162 },
    ];
    const SPECIALS = [
      { id: 'gold',   emoji: '🍍', name: '金菠蘿油', pts: 45, speed: 185, gold: true },
      { id: 'magnet', emoji: '🧲', name: '吸星磁石', pts: 15, speed: 155, magnet: true },
      { id: 'clock',  emoji: '⏰', name: '+3秒凍檸茶', pts: 10, speed: 155, extraTime: 3 },
      { id: 'chili',  emoji: '🌶️', name: '地獄辣椒', pts: -12, speed: 175, bad: true },
    ];

    let basketX = 230;
    let basketTilt = 0;
    let earned = 0;
    let combo = 0;
    const ROUND_SECONDS = 22;
    const MAX_SECONDS = 34;
    let deadline = ROUND_SECONDS;
    let magnetUntil = 0;
    let shakeUntil = 0;
    let craving = SNACK_POOL[0];
    let nextCravingAt = 5.5;
    let spawnAcc = 0;
    let spawned = 0;
    let caught = 0;
    let steered = false;
    let dragId = null;
    const held = heldDirections();
    const items = [];
    const pops = [];

    const listen = { signal: round.signal };
    const moveBasket = x => {
      const nextX = clamp(x, 40, canvas.width - 40);
      const delta = nextX - basketX;
      if (Math.abs(delta) > .03) steered = true;
      basketTilt = clamp(delta * .015, -.25, .25);
      basketX = nextX;
    };
    const onPointer = e => {
      if (round.time() == null || (e.pointerType !== 'mouse' && e.pointerId !== dragId)) return;
      moveBasket(arcadePoint(canvas, e).x);
    };
    canvas.addEventListener('pointermove', onPointer, listen);
    canvas.addEventListener('pointerdown', e => {
      if (round.time() == null || !e.isPrimary || e.button !== 0) return;
      dragId = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
      onPointer(e);
    }, listen);
    const releaseDrag = e => { if (e.pointerId === dragId) dragId = null; };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, releaseDrag, listen);
    }
    const bindPad = (pad, direction) => {
      pad.addEventListener('pointerdown', e => {
        if (round.time() == null || e.button !== 0) return;
        e.preventDefault();
        if (held.press('pointer-' + e.pointerId, direction)) moveBasket(basketX + direction * 24);
        pad.setPointerCapture?.(e.pointerId);
      }, listen);
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        pad.addEventListener(type, e => held.release('pointer-' + e.pointerId), listen);
      }
      pad.addEventListener('click', e => {
        if (e.detail === 0 && round.time() != null) moveBasket(basketX + direction * 24);
      }, listen);
    };
    bindPad(leftPad, -1); bindPad(rightPad, 1);
    const keys = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
    window.addEventListener('keydown', e => {
      const direction = keys[e.code];
      if (!direction || round.time() == null) return;
      if (!arcadeKey(e)) { if (e.repeat) e.preventDefault(); return; }
      e.preventDefault();
      if (held.press('key-' + e.code, direction)) moveBasket(basketX + direction * 16);
    }, listen);
    window.addEventListener('keyup', e => held.release('key-' + e.code), listen);

    const step = (dt, elapsed) => {

      if (elapsed > nextCravingAt) {
        nextCravingAt = elapsed + 5.5;
        craving = SNACK_POOL[Math.floor(Math.random() * SNACK_POOL.length)];
      }
      const moveDir = held.value;
      if (moveDir) {
        moveBasket(basketX + moveDir * 320 * dt);
        basketTilt = moveDir * 0.18;
      } else {
        basketTilt *= 0.85;
      }

      spawnAcc += dt;
      if (spawnAcc >= .34) {
        spawnAcc -= .34;
        const first = spawned++ === 0;
        const roll = Math.random();
        const spec = first ? craving : roll < .68
          ? SNACK_POOL[Math.floor(Math.random() * SNACK_POOL.length)]
          : SPECIALS[Math.floor(Math.random() * SPECIALS.length)];
        items.push({
          ...spec,
          ordered: spec.id === craving.id,
          x: first ? 144 : 32 + Math.random() * (canvas.width - 64),
          y: 28,
          vx: (Math.random() - 0.5) * 28,
          rot: (Math.random() - 0.5) * 0.4,
        });
      }

      const magnetOn = elapsed < magnetUntil;
      ctx.save();
      if (elapsed < shakeUntil) {
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
      }

      // Mong Kok Neon Night Market Backdrop!
      const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
      bg.addColorStop(0, '#14193d');
      bg.addColorStop(1, '#261d4a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Background glowing neon signboards
      const neons = [
        [18, 42, 92, 26, '#ff5c98', '肥姐小食'],
        [128, 36, 96, 26, '#ffd24c', '正宗雞蛋仔'],
        [244, 44, 92, 26, '#4ce8ff', '絲襪奶茶'],
        [352, 38, 90, 26, '#7dffb2', '咖喱魚蛋'],
      ];
      ctx.font = 'bold 12px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      for (const [nx, ny, nw, nh, col, txt] of neons) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.8;
        ctx.fillStyle = 'rgba(10,12,30,0.65)';
        ctx.beginPath(); ctx.roundRect(nx, ny, nw, nh, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillText(txt, nx + nw / 2, ny + 17);
      }

      // Red-white-blue market awning + Live Order Craving Banner at top!
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = ['#c8222c', '#f5f6fa', '#1d4c9e'][i % 3];
        ctx.fillRect(i * 39, 0, 39, 12);
      }
      ctx.fillStyle = 'rgba(255, 224, 102, 0.95)';
      ctx.beginPath(); ctx.roundRect(115, 14, 230, 22, 11); ctx.fill();
      ctx.fillStyle = '#4a2800';
      ctx.font = 'bold 12.5px "Microsoft JhengHei", sans-serif';
      ctx.fillText(`🎯 雙倍訂單：${craving.emoji} ${craving.name} (×2 分!)`, 230, 29);

      // Update & draw falling snacks
      ctx.font = '27px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textBaseline = 'middle';
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (magnetOn && !it.bad) {
          const dx = basketX - it.x, dy = (canvas.height - 34) - it.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 175) {
            it.x += (dx / d) * 260 * dt;
            it.y += (dy / d) * 220 * dt;
          }
        }
        it.x = Math.max(24, Math.min(canvas.width - 24, it.x + it.vx * dt));
        it.y += it.speed * dt;

        if (it.ordered || it.gold) {
          ctx.fillStyle = it.gold ? 'rgba(255,215,64,0.32)' : 'rgba(125,255,178,0.26)';
          ctx.beginPath(); ctx.arc(it.x, it.y, 18, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillText(it.emoji, it.x, it.y);

        if (it.y > canvas.height - 48 && it.y < canvas.height - 8 && Math.abs(it.x - basketX) < 46) {
          if (it.bad) {
            combo = 0;
            earned = Math.max(0, earned + snackGain(it, combo));
            if (!this.doc.body.classList.contains('reduced-motion')) shakeUntil = elapsed + .26;
            this.sfx.wrong();
            pops.push({ x: it.x, y: it.y - 10, text: '🌶️ 好辣呀! 連擊歸零', color: '#ff7b7b', life: 0.7 });
          } else {
            caught++;
            combo++;
            if (it.magnet) {
              magnetUntil = elapsed + 5;
              this.sfx.chestFound();
              pops.push({ x: it.x, y: it.y - 12, text: '🧲 吸星大法 5s!', color: '#7df0ff', life: 0.85 });
            } else if (it.extraTime) {
              const extra = Math.min(it.extraTime, MAX_SECONDS - deadline);
              deadline += extra;
              if (extra > 0) {
                this.sfx.correct();
                pops.push({ x: it.x, y: it.y - 12, text: '⏰ +' + extra + 's', color: '#9ef6c4', life: .85 });
              }
            }
            const pts = snackGain(it, combo);
            earned = Math.min(ARCADE_REWARDS.snacks.max, earned + pts);
            this.sfx.coin();
            pops.push({
              x: it.x,
              y: it.y - 10,
              text: `${it.ordered ? '🔥雙倍 ' : ''}+${pts}`,
              color: it.gold || it.ordered ? '#ffe066' : '#ffffff',
              life: 0.65,
            });
          }
          items.splice(i, 1);
        } else if (it.y > canvas.height + 22) {
          items.splice(i, 1);
        }
      }

      // Draw Bamboo Catcher + Magnet Aura
      ctx.save();
      ctx.translate(basketX, canvas.height - 24);
      ctx.rotate(basketTilt);
      if (magnetOn) {
        ctx.strokeStyle = '#6be8ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 48, Math.PI, 0); ctx.stroke();
      }
      ctx.fillStyle = '#e5ae5c';
      ctx.beginPath(); ctx.roundRect(-42, -10, 84, 20, 10); ctx.fill();
      ctx.strokeStyle = '#8c581c';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Floating score popups
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.y -= dt * 38; p.life -= dt;
        if (p.life <= 0) { pops.splice(i, 1); continue; }
        ctx.font = 'bold 13.5px "Microsoft JhengHei", sans-serif';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.restore();

      const seconds = Math.max(0, Math.ceil(deadline - elapsed));
      this.setStatus('⏱ ' + seconds + 's · 接住 Caught ' + caught + ' · 得分 Score +' + earned + ' · 連擊 Combo ×' + combo
        + (magnetOn ? ' · 🧲 磁石 / Magnet' : ''));

      if (elapsed >= deadline) {
        return this.finishRound({
          kind: 'snacks', heading: '🧋 街頭小食大豐收 · Snack round complete',
          detail: '接住小食：' + caught + ' · Snacks caught: ' + caught
            + ' · 要移動籃子接小食才有旅程加分。 / Move the basket and catch a snack to earn points.',
          score: earned, successes: steered ? caught : 0, replay: () => this.startSnacks(),
        });
      }
    };
    this.readyRound(round, step, leftPad,
      '接小食，避開辣椒。 · Catch a snack to earn points; avoid chillies!',
      () => { dragId = null; held.clear(); });
  }

  // ==========================================================
  // 3. Star Ferry Harbour Dash (4-Lane Victoria Harbour Arcade!)
  // ==========================================================
  startFerryDash() {
    this.stopCurrent();
    this.activeGame = 'ferry';
    this.titleEl.textContent = '⛴️ 天星小輪維港衝浪 · Harbour Dash';
    this.subEl.textContent = '點航道或按 ↑/↓，收集黃鴨和利是，避開帆船及浮標！ · Tap a lane or use ↑/↓. Collect ducks and red packets; avoid boats and buoys.';
    const round = this.makeRound();
    this.stageEl.replaceChildren();

    const canvas = this.doc.createElement('canvas');
    canvas.width = 460;
    canvas.height = 245;
    canvas.className = 'snack-canvas';
    this.stageEl.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const pad = this.doc.createElement('div');
    pad.className = 'snack-touch-controls';
    const upBtn = this.doc.createElement('button');
    upBtn.type = 'button'; upBtn.className = 'snack-pad-btn'; upBtn.textContent = '▲ 上航道 Up';
    const dnBtn = this.doc.createElement('button');
    dnBtn.type = 'button'; dnBtn.className = 'snack-pad-btn'; dnBtn.textContent = '▼ 下航道 Down';
    pad.append(upBtn, dnBtn);
    this.stageEl.append(pad, this.makeBackMenuButton());

    const LANES = 4;
    const topH = 48;
    const laneH = (canvas.height - topH) / LANES;
    let lane = 1;
    let ferryY = topH + 1.5 * laneH;
    let score = 0;
    let turboUntil = 0;
    const ROUND_SECONDS = 20;
    let spawnAcc = 0;
    let spawned = 0;
    let consecutiveHazards = 0;
    let collected = 0;
    let steered = false;
    const objs = [];
    const pops = [];

    const listen = { signal: round.signal };
    const chooseLane = target => {
      if (round.time() == null) return;
      const next = clamp(target, 0, LANES - 1);
      if (next !== lane) steered = true;
      lane = next;
    };
    upBtn.addEventListener('click', () => chooseLane(lane - 1), listen);
    dnBtn.addEventListener('click', () => chooseLane(lane + 1), listen);
    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      const { y } = arcadePoint(canvas, e);
      if (y >= topH) chooseLane(Math.floor((y - topH) / laneH));
    }, listen);
    const keys = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 };
    window.addEventListener('keydown', e => {
      const direction = keys[e.code];
      if (!direction || round.time() == null) return;
      if (!arcadeKey(e)) { if (e.repeat) e.preventDefault(); return; }
      e.preventDefault();
      chooseLane(lane + direction);
    }, listen);

    const POOL = [
      { emoji: '🐤', pts: 25, kind: 'good', label: '黃鴨 +25!' },
      { emoji: '🧧', pts: 35, kind: 'good', label: '利是 +35!' },
      { emoji: '⭐', pts: 15, kind: 'good', label: '+15' },
      { emoji: '🌊', pts: 20, kind: 'turbo', label: '⚡海浪衝刺!' },
      { emoji: '⛵', pts: -15, kind: 'bad', label: '小心帆船!' },
      { emoji: '🛟', pts: -10, kind: 'bad', label: '撞到浮標!' },
    ];

    const step = (dt, waveT) => {
      let turbo = waveT < turboUntil;
      const speedMult = turbo ? 1.55 : 1;

      const targetY = topH + (lane + 0.5) * laneH;
      ferryY += (targetY - ferryY) * Math.min(1, dt * 14);

      spawnAcc += dt * speedMult;
      if (spawnAcc >= .44) {
        spawnAcc -= .44;
        const first = spawned++ === 0;
        const spec = first ? POOL[0] : POOL[Math.floor(Math.random() * (consecutiveHazards >= 2 ? 4 : POOL.length))];
        const ln = first ? 2 : Math.floor(Math.random() * LANES);
        consecutiveHazards = spec.kind === 'bad' ? consecutiveHazards + 1 : 0;
        objs.push({ ...spec, x: canvas.width + 24, y: topH + (ln + .5) * laneH });
      }

      // Central HK Island Skyline Silhouette at Top
      ctx.fillStyle = '#0e1b3d';
      ctx.fillRect(0, 0, canvas.width, topH);
      const towers = [[20, 14, 22], [65, 8, 28], [130, 16, 18], [195, 6, 26], [275, 12, 24], [355, 9, 25], [415, 18, 20]];
      for (const [tx, ty, tw] of towers) {
        ctx.fillStyle = '#1f3b68';
        ctx.fillRect(tx, ty, tw, topH - ty);
        ctx.fillStyle = '#ffd86b';
        ctx.fillRect(tx + 4, ty + 5, tw - 8, 3);
      }

      // 4 Sparkling Victoria Harbour Lanes
      for (let i = 0; i < LANES; i++) {
        const y0 = topH + i * laneH;
        ctx.fillStyle = i === lane ? '#176593' : (i % 2 === 0 ? '#115888' : '#0e4c78');
        ctx.fillRect(0, y0, canvas.width, laneH);
        ctx.strokeStyle = 'rgba(160, 232, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let wx = 0; wx < canvas.width; wx += 28) {
          const wy = y0 + laneH * 0.5 + Math.sin(waveT * 5 + wx * 0.08 + i) * 3;
          wx === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }

      // Update & draw harbour items
      ctx.font = '26px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const ferryX = 76;
      const boatY = ferryY + Math.sin(waveT * 7) * 2;
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i];
        const before = o.x;
        o.x -= 175 * speedMult * dt;
        const itemY = o.y + Math.sin(waveT * 6 + i) * 2.5;
        ctx.fillText(o.emoji, o.x, itemY);

        if (o.x < ferryX + 34 && before > ferryX - 34 && Math.abs(itemY - boatY) < laneH * .48) {
          const pickup = ferryPickup(o, turbo);
          if (pickup.hazard) {
            score = Math.max(0, score + pickup.points);
            this.sfx.wrong();
            pops.push({ x: o.x, y: o.y - 12, text: o.label, color: '#ff8a8a', life: 0.65 });
          } else {
            if (pickup.startsTurbo) { turboUntil = waveT + 4; turbo = true; }
            if (pickup.counted) collected++;
            score = Math.min(ARCADE_REWARDS.ferry.max, score + pickup.points);
            this.sfx.coin();
            pops.push({ x: o.x, y: o.y - 12, text: o.kind === 'bad' ? '💥衝破 +15!' : o.label, color: '#ffe066', life: 0.7 });
          }
          objs.splice(i, 1);
        } else if (o.x < -30) {
          objs.splice(i, 1);
        }
      }

      // Draw Iconic Green & Cream Star Ferry Boat!
      ctx.save();
      ctx.translate(ferryX, boatY);
      if (turbo) {
        ctx.strokeStyle = '#68f7ff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#196e48';
      ctx.beginPath(); ctx.roundRect(-28, 2, 56, 13, 6); ctx.fill();
      ctx.fillStyle = '#f7f3e6';
      ctx.beginPath(); ctx.roundRect(-22, -10, 44, 13, 4); ctx.fill();
      ctx.fillStyle = '#196e48';
      ctx.fillRect(-24, -13, 48, 4);
      ctx.fillStyle = '#e6b84c';
      ctx.fillRect(-4, -20, 8, 7);
      ctx.restore();

      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.y -= dt * 34; p.life -= dt;
        if (p.life <= 0) { pops.splice(i, 1); continue; }
        ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }

      const seconds = Math.max(0, Math.ceil(ROUND_SECONDS - waveT));
      this.setStatus('⚓ ' + seconds + 's · 航道 Lane ' + (lane + 1) + '/4 · 收集 Collected ' + collected + ' · 得分 Score +' + score
        + (turbo ? ' · 🌊 衝刺 / Turbo' : ''));
      if (waveT >= ROUND_SECONDS) {
        return this.finishRound({
          kind: 'ferry', heading: '⛴️ 成功橫渡維港 · Reached Central!',
          detail: '收集：' + collected + ' · Pickups collected: ' + collected
            + (steered && collected ? ' · 維港渡輪印章 / Harbour ferry stamp' : ' · 換航道收集物品才有旅程加分。 / Steer and collect a pickup to earn points.'),
          score, successes: steered ? collected : 0, replay: () => this.startFerryDash(),
        });
      }
    };
    this.readyRound(round, step, upBtn, '切換航道收集物品。 · Switch lanes and collect a pickup to earn points.');
  }

  // ==========================================================
  // 4. HK Skyline Paparazzi (Moving Viewfinder Snapshot Hunt!)
  // ==========================================================
  startDetective() {
    this.stopCurrent();
    this.activeGame = 'detective';
    this.titleEl.textContent = '📸 香江霓虹快拍神探 · Skyline Paparazzi';
    this.subEl.textContent = '看線索，點圖示或按 1–5 影相。不用鬥快，共拍五張！ · Read each clue, then tap a badge or press 1–5. Take five photos at your own pace.';
    const round = this.makeRound();
    this.stageEl.replaceChildren();

    const missionCue = this.doc.createElement('div');
    missionCue.className = 'detective-clue';
    this.stageEl.appendChild(missionCue);

    const canvas = this.doc.createElement('canvas');
    canvas.width = 460;
    canvas.height = 230;
    canvas.className = 'snack-canvas viewfinder-canvas';
    const choices = this.doc.createElement('div');
    choices.className = 'arcade-targets';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', '快拍選擇 · Photo targets');
    this.stageEl.append(canvas, choices, this.makeBackMenuButton());
    const ctx = canvas.getContext('2d');

    const missions = shuffled(SNAPSHOT_TARGETS).slice(0, 5);
    if (missions[0].name === this.lastSnapshot) [missions[0], missions[1]] = [missions[1], missions[0]];
    this.lastSnapshot = missions[0].name;
    let index = 0, score = 0, combo = 0, bestCombo = 0, bornAt = 0;
    let awaitingNext = false;
    let reticle = { x: 230, y: 115 };
    let sprites = [];
    let visible = [];
    let pops = [];
    const reduced = this.doc.body.classList.contains('reduced-motion');
    const listen = { signal: round.signal };

    const makeChoice = (text, primary = false) => {
      const button = this.doc.createElement('button');
      button.type = 'button';
      button.className = primary ? 'big-btn' : 'secondary-btn';
      button.textContent = text;
      return button;
    };
    const setupRound = () => {
      const target = missions[index];
      bornAt = round.time() ?? 0;
      awaitingNext = false;
      missionCue.textContent = '🔍 ' + (index + 1) + '/' + missions.length + ' · ' + target.clue;
      const wrong = shuffled(SNAPSHOT_TARGETS.filter(t => t !== target)).slice(0, 4);
      sprites = shuffled([target, ...wrong]).map((item, i) => ({
        ...item, index: i, homeX: 54 + i * 88,
        homeY: item.zone === 'sky' ? 68 : (item.zone === 'sea' ? 178 : 126),
        // Each badge has its own path: it cannot hide behind a different answer.
        amplitude: reduced ? 0 : 12 + Math.random() * 4,
        speed: 2.7 + index * .4 + Math.random() * .5,
        phase: Math.random() * Math.PI * 2, isTarget: item === target,
      }));
      choices.replaceChildren(...sprites.map((item, i) => {
        const btn = makeChoice((i + 1) + ' · ' + item.emoji + ' ' + item.name);
        btn.dataset.arcadeTarget = String(i + 1);
        btn.addEventListener('click', () => snap(visible[i]), listen);
        return btn;
      }));
      this.setStatus('📷 已拍 ' + index + '/5 · Photos ' + index + '/5 · 得分 Score +' + score, true);
      step(0, bornAt);
    };
    const snap = hit => {
      if (awaitingNext || round.time() == null) return;
      if (!hit || !hit.isTarget) {
        combo = 0;
        this.sfx.wrong();
        this.setStatus(hit
          ? '影錯了 ' + hit.name + '。再試試！ · That is not the target. Try again!'
          : '未對準目標。 · Tap a badge or choose its number.', true);
        return;
      }
      reticle = { x: hit.x, y: hit.y };
      combo++;
      bestCombo = Math.max(bestCombo, combo);
      const points = 30 + combo * 6;
      score += points;
      this.sfx.camera?.();
      this.sfx.correct();
      pops.push({ x: hit.x, y: hit.y - 24, text: '📸 +' + points, color: '#ffe066', life: .85 });
      index++;
      if (index === missions.length) {
        this.finishRound({
          kind: 'detective', heading: '🏆 首席攝影神探 · Skyline photographer!',
          detail: '5 張相全部拍好了 · All 5 photos captured · 最佳連擊 / Best combo ×' + bestCombo,
          score, successes: index, replay: () => this.startDetective(),
        });
        return;
      }
      awaitingNext = true;
      missionCue.textContent = '📸 ' + hit.name + ' · 找到了！ / Photo captured!';
      const next = makeChoice('下一張相 · Next photo', true);
      next.dataset.arcadeNext = '';
      next.addEventListener('click', () => {
        setupRound();
        choices.firstElementChild?.focus();
      }, { ...listen, once: true });
      choices.replaceChildren(next);
      this.setStatus('📷 已拍 ' + index + '/5 · Photos ' + index + '/5 · 得分 Score +' + score, true);
      next.focus();
    };
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') reticle = arcadePoint(canvas, e);
    }, listen);
    canvas.addEventListener('click', e => {
      if (e.button !== 0 || awaitingNext) return;
      reticle = arcadePoint(canvas, e);
      snap(nearestSnapshot(visible, reticle));
    }, listen);
    window.addEventListener('keydown', e => {
      if (awaitingNext || !arcadeKey(e)) return;
      const number = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)?.[1];
      if (!number) return;
      e.preventDefault();
      snap(visible[Number(number) - 1]);
    }, listen);

    const step = (dt, elapsed) => {

      // Sunset-to-Night Hong Kong Harbour Panorama Bands
      const sky = ctx.createLinearGradient(0, 0, 0, 150);
      sky.addColorStop(0, '#162052');
      sky.addColorStop(1, '#4a2c68');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, 150);
      ctx.fillStyle = '#252b48';
      ctx.fillRect(0, 104, canvas.width, 48);
      ctx.fillStyle = '#104e7a';
      ctx.fillRect(0, 152, canvas.width, canvas.height - 152);

      // Hit-tests use these exact visible coordinates, with no per-device offset.
      visible = sprites.map(sprite => ({ ...sprite, ...snapshotPosition(sprite, reduced ? 0 : elapsed - bornAt) }));
      for (const sp of visible) {
        const bobY = sp.y;

        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(sp.x, bobY, 26, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,216,102,0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '28px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sp.emoji, sp.x, bobY - 2);
        ctx.font = 'bold 10.5px "Microsoft JhengHei", sans-serif';
        ctx.fillStyle = '#fff5d6';
        ctx.fillText((sp.index + 1) + ' · ' + sp.name.split(' ')[0], sp.x, bobY + 21);
      }

      // Camera Viewfinder Corner Brackets & Crosshair Reticle
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      const m = 12, L = 18;
      for (const [cx, cy, sx, sy] of [
        [m, m, 1, 1], [canvas.width - m, m, -1, 1],
        [m, canvas.height - m, 1, -1], [canvas.width - m, canvas.height - m, -1, -1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + sy * L); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * L, cy);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffd84d';
      ctx.beginPath(); ctx.arc(reticle.x, reticle.y, 22, 0, Math.PI * 2); ctx.stroke();

      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.y -= dt * 30; p.life -= dt;
        if (p.life <= 0) { pops.splice(i, 1); continue; }
        ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }

    };
    setupRound();
    round.play(step);
  }
}
