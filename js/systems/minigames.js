// ============================================================
// DGJS & Hong Kong Cultural Arcade Mini-Games Suite (V2.4):
//   1. 'bells'    — 🎵 女拔手鈴節奏大合奏 (5-Lane Rhythm Hero + 3 Songs!)
//   2. 'snacks'   — 🧋 旺角街頭小食狂熱 (Order Cravings, Magnet & Combos!)
//   3. 'ferry'    — ⛴️ 天星小輪維港衝浪 (4-Lane Victoria Harbour Dash!)
//   4. 'detective'— 📸 香江霓虹快拍神探 (Moving Skyline Viewfinder Shutter!)
// ============================================================

const BELL_NOTES = [
  { key: '1', label: '1 · Do',  freq: 523.25, color: '#ff6b9a', glow: '#ff9ec2' },
  { key: '2', label: '2 · Re',  freq: 587.33, color: '#ffb347', glow: '#ffd68a' },
  { key: '3', label: '3 · Mi',  freq: 659.25, color: '#ffd84d', glow: '#fff09e' },
  { key: '4', label: '4 · Sol', freq: 783.99, color: '#4cd98c', glow: '#9ef6c4' },
  { key: '5', label: '5 · La',  freq: 880.00, color: '#5cb8ff', glow: '#a8dcff' },
];

// Real pentatonic & classical melodies mapped onto lanes 0..4!
const HANDBELL_SONGS = [
  {
    id: 'joy',
    name: '🎶 歡樂頌 Ode to Joy',
    bpm: 112,
    notes: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 0],
  },
  {
    id: 'twinkle',
    name: '✨ 小星星進行曲 Twinkle',
    bpm: 124,
    notes: [0, 0, 3, 3, 4, 4, 3, 2, 2, 1, 1, 0, 3, 3, 2, 2, 1, 3, 2, 1, 0, 4, 3, 2, 0],
  },
  {
    id: 'orient',
    name: '🏮 香江維港協奏曲 HK Finale',
    bpm: 136,
    notes: [0, 1, 2, 3, 4, 3, 2, 3, 4, 2, 1, 0, 1, 2, 4, 3, 1, 2, 0, 2, 3, 4, 2, 3, 4, 0],
  },
];

const SNAPSHOT_TARGETS = [
  { emoji: '🏫', name: '拔萃女小學 DGJS',       clue: '佐敦道一號 · 白裙藍領與音樂手鈴名校', zone: 'street' },
  { emoji: '🕰️', name: '尖沙咀鐘樓 Clock Tower', clue: '44米紅磚花崗岩古蹟 · 前火車總站地標', zone: 'sky' },
  { emoji: '🏦', name: '中銀大廈 BOC Tower',     clue: '貝聿銘設計 · 幾何三角水晶稜柱摩天大樓', zone: 'sky' },
  { emoji: '🎡', name: '香港摩天輪 Wheel',       clue: '中環海濱 60 米高粉紫霓虹觀景摩天輪', zone: 'sky' },
  { emoji: '🚋', name: '叮叮雙層電車 Tram',      clue: '行駛香港島超過一百年嘅雙層綠色電車', zone: 'street' },
  { emoji: '⛵', name: '鴨靈號帆船 Dukling',     clue: '張保仔紅帆傳統中式木帆船橫渡維港', zone: 'sea' },
  { emoji: '🦩', name: '九龍公園紅鸛 Flamingo',  clue: '住喺九龍公園鳥湖入面嘅粉紅色水鳥', zone: 'street' },
  { emoji: '🎭', name: '西九戲曲中心 Xiqu',      clue: '外形猶如舞台拉開銀色帷幕與彩燈殿堂', zone: 'sky' },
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
    this.audioCtx = null;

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

  playBellTone(freq, dur = 0.36, shimmer = false) {
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const t0 = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const overtone = this.audioCtx.createOscillator();
      const fifth = shimmer ? this.audioCtx.createOscillator() : null;
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      overtone.frequency.setValueAtTime(freq * 2, t0);
      gain.gain.setValueAtTime(0.24, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      overtone.connect(gain);
      if (fifth) {
        fifth.type = 'sine';
        fifth.frequency.setValueAtTime(freq * 1.5, t0);
        fifth.connect(gain);
        fifth.start(t0);
        fifth.stop(t0 + dur + 0.03);
      }
      gain.connect(this.audioCtx.destination);
      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + dur + 0.03);
      overtone.stop(t0 + dur + 0.03);
    } catch { /* headless / muted browser safe */ }
  }

  open(kind = 'menu') {
    if (!this.modal) return;
    this.stopCurrent();
    this.modal.classList.remove('hidden');
    if (kind === 'bells') this.startBells();
    else if (kind === 'snacks') this.startSnacks();
    else if (kind === 'ferry') this.startFerryDash();
    else if (kind === 'detective') this.startDetective();
    else this.renderMenu();
  }

  close() {
    this.stopCurrent();
    this.modal?.classList.add('hidden');
    this.onClose?.();
  }

  stopCurrent() {
    if (this.cleanupFn) {
      this.cleanupFn();
      this.cleanupFn = null;
    }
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
    this.activeGame = 'menu';
    this.titleEl.textContent = '🎮 香港尋寶街機中心 · HK Arcade';
    this.subEl.textContent = '4 款動感香港主題街機小遊戲！連擊 Fever 贏取高分、印章同極速衝刺！';
    this.statusEl.textContent = '揀一款小遊戲即刻開局 Choose an arcade game!';
    this.stageEl.replaceChildren();

    const cards = [
      {
        id: 'bells',
        icon: '🎵',
        title: '女拔手鈴節奏大合奏',
        en: 'DGJS Handbell Rhythm Hero · 3 首名曲',
        desc: '五線落音符音樂節奏街機！踏準拍子敲響金鈴衝擊 Fever 連擊 · 贏校鈴印章 +200 分',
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
        desc: '駕駛天星小輪穿梭四條海浪航道，收集巨型黃鴨與利是、避開紅帆船 · 最高 +200 分',
      },
      {
        id: 'detective',
        icon: '📸',
        title: '香江霓虹快拍神探',
        en: 'HK Skyline Paparazzi · 動態取景快門',
        desc: '移動相機鏡頭鎖定閃現嘅香港地標、電車同紅鸛，一擊快門影靚相 · 最高 +180 分',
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
  }

  // ==========================================================
  // 1. DGJS Handbell Rhythm Hero (60-FPS 5-Lane Rhythm Highway!)
  // ==========================================================
  startBells(songIdx = 0) {
    this.stopCurrent();
    this.activeGame = 'bells';
    this.titleEl.textContent = '🎵 女拔手鈴節奏大合奏 · Rhythm Hero';
    this.subEl.textContent = '音符落到金色拍子線時，點擊下方手鈴 / 畫面音軌或按鍵盤 1–5 奏響旋律！';
    this.stageEl.replaceChildren();

    const song = HANDBELL_SONGS[songIdx % HANDBELL_SONGS.length];

    // Song switcher pills
    const songBar = this.doc.createElement('div');
    songBar.className = 'mg-song-bar';
    HANDBELL_SONGS.forEach((s, idx) => {
      const sb = this.doc.createElement('button');
      sb.type = 'button';
      sb.className = 'mg-song-pill' + (idx === songIdx ? ' active' : '');
      sb.textContent = s.name;
      sb.addEventListener('click', () => this.startBells(idx));
      songBar.appendChild(sb);
    });
    this.stageEl.appendChild(songBar);

    const canvas = this.doc.createElement('canvas');
    canvas.width = 460;
    canvas.height = 205;
    canvas.className = 'snack-canvas rhythm-canvas';
    this.stageEl.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const row = this.doc.createElement('div');
    row.className = 'bell-row';
    const buttons = BELL_NOTES.map((n, idx) => {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = 'bell-btn';
      b.style.setProperty('--bell-color', n.color);
      b.innerHTML = `<span class="bell-emoji">🔔</span><b>${n.label}</b>`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); hitLane(idx); });
      row.appendChild(b);
      return b;
    });
    this.stageEl.append(row, this.makeBackMenuButton());

    const beatSec = 60 / song.bpm;
    const leadIn = 1.35;
    const fallTime = 1.55; // seconds from top of highway to hitY
    const hitY = 172;
    const laneW = canvas.width / 5;

    const chart = song.notes.map((lane, i) => ({
      lane,
      hitAt: leadIn + i * beatSec * 0.92,
      judged: false,
    }));
    const endTime = chart[chart.length - 1].hitAt + 1.25;

    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let perfects = 0;
    let greats = 0;
    let finished = false;
    let rafId = null;
    const startAt = performance.now();
    const ripples = [];
    const sparks = [];
    const popups = [];
    const laneFlash = [0, 0, 0, 0, 0];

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
      if (finished) return;
      const elapsed = (performance.now() - startAt) / 1000;
      laneFlash[lane] = 1.0;
      const btn = buttons[lane];
      if (btn) {
        btn.classList.add('ringing');
        setTimeout(() => btn.classList.remove('ringing'), 180);
      }

      // Find nearest unjudged note in this lane within timing window
      let best = null;
      let bestDiff = Infinity;
      for (const n of chart) {
        if (n.judged || n.lane !== lane) continue;
        const diff = Math.abs(n.hitAt - elapsed);
        if (diff < bestDiff) { bestDiff = diff; best = n; }
      }

      const cx = (lane + 0.5) * laneW;
      if (best && bestDiff <= 0.36) {
        best.judged = true;
        combo++;
        maxCombo = Math.max(maxCombo, combo);
        const feverMult = combo >= 8 ? 2 : combo >= 4 ? 1.5 : 1;
        if (bestDiff <= 0.14) {
          perfects++;
          const pts = Math.round(12 * feverMult);
          score += pts;
          this.playBellTone(BELL_NOTES[lane].freq, 0.42, combo >= 5);
          addBurst(cx, hitY, BELL_NOTES[lane].color, `PERFECT! +${pts}`, '#ffe66d');
        } else {
          greats++;
          const pts = Math.round(8 * feverMult);
          score += pts;
          this.playBellTone(BELL_NOTES[lane].freq, 0.32, false);
          addBurst(cx, hitY, BELL_NOTES[lane].glow, `GREAT! +${pts}`, '#9ef6c4');
        }
      } else {
        // Free-play chime even when tapping between beats!
        this.playBellTone(BELL_NOTES[lane].freq, 0.22, false);
        ripples.push({ x: cx, y: hitY, r: 8, alpha: 0.65, color: BELL_NOTES[lane].color });
      }
    };

    const onCanvasDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / Math.max(1, rect.width) * canvas.width;
      const lane = Math.max(0, Math.min(4, Math.floor(rx / laneW)));
      hitLane(lane);
    };
    const onKey = (e) => {
      const map = {
        Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
        KeyA: 0, KeyS: 1, KeyD: 2, KeyJ: 3, KeyK: 4,
      };
      if (map[e.code] != null && !e.repeat) {
        e.preventDefault();
        hitLane(map[e.code]);
      }
    };
    canvas.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('keydown', onKey);

    let lastFrame = performance.now();
    const render = (now) => {
      if (finished) return;
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      const elapsed = (now - startAt) / 1000;

      // Royal DGJS velvet concert hall stage background
      const fever = combo >= 6;
      const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      bgGrad.addColorStop(0, fever ? '#2d1854' : '#121b46');
      bgGrad.addColorStop(1, fever ? '#4a1d5e' : '#1f2f72');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 5 lanes + lane flash beams
      for (let i = 0; i < 5; i++) {
        const x0 = i * laneW;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x0, 0, laneW, canvas.height);
        if (laneFlash[i] > 0.01) {
          ctx.fillStyle = BELL_NOTES[i].color + Math.round(laneFlash[i] * 95).toString(16).padStart(2, '0');
          ctx.fillRect(x0 + 3, 0, laneW - 6, canvas.height);
          laneFlash[i] = Math.max(0, laneFlash[i] - dt * 5.5);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, canvas.height); ctx.stroke();
      }

      // Golden Hit Bar & Target Receptor Circles
      ctx.fillStyle = fever ? 'rgba(255, 216, 77, 0.34)' : 'rgba(255, 211, 92, 0.22)';
      ctx.fillRect(0, hitY - 12, canvas.width, 24);
      for (let i = 0; i < 5; i++) {
        const cx = (i + 0.5) * laneW;
        ctx.strokeStyle = BELL_NOTES[i].color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, hitY, 16, 0, Math.PI * 2); ctx.stroke();
      }

      // Falling Musical Handbell Orbs!
      for (const n of chart) {
        if (n.judged) continue;
        const dtHit = n.hitAt - elapsed;
        if (dtHit < -0.34) {
          n.judged = true;
          combo = 0;
          popups.push({ x: (n.lane + 0.5) * laneW, y: hitY - 10, text: 'MISS', color: '#ff8a9e', life: 0.45 });
          continue;
        }
        if (dtHit > fallTime) continue;
        const progress = 1 - (dtHit / fallTime);
        const ny = 14 + progress * (hitY - 14);
        const nx = (n.lane + 0.5) * laneW;
        const spec = BELL_NOTES[n.lane];

        // Glowing trail + orb + bell icon
        ctx.fillStyle = spec.glow + '44';
        ctx.beginPath(); ctx.roundRect(nx - 11, ny - 26, 22, 26, 8); ctx.fill();
        ctx.fillStyle = spec.color;
        ctx.beginPath(); ctx.arc(nx, ny, 15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#141a3a';
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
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
      const songProg = Math.min(1, elapsed / endTime);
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

      this.statusEl.textContent =
        `🎼 ${song.name}  ·  得分 +${score}  ·  最高連擊 ×${maxCombo}`;

      if (elapsed >= endTime) {
        finished = true;
        const rewardPts = Math.max(60, Math.min(220, score));
        const grade = perfects >= 14 ? '🏆 S 級首席金鈴手' : (perfects + greats >= 12 ? '🌟 A 級合奏達人' : '🎵 B 級手鈴新星');
        this.sfx.fanfare();
        this.statusEl.textContent = `${grade}！共得 +${rewardPts} 分（最高連擊 ×${maxCombo}）！`;
        this.onReward?.({
          kind: 'bells',
          points: rewardPts,
          boostMs: 8000,
          message: `🎵 ${grade}！獲得 +${rewardPts} 分 & 校鈴印章！`,
        });
        setTimeout(() => { if (this.activeGame === 'bells') this.close(); }, 1500);
        return;
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    this.cleanupFn = () => {
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onCanvasDown);
      window.removeEventListener('keydown', onKey);
    };
  }

  // ==========================================================
  // 2. Mong Kok Street Snack Fever (Cravings, Magnet, Golden Bun & Combos!)
  // ==========================================================
  startSnacks() {
    this.stopCurrent();
    this.activeGame = 'snacks';
    this.titleEl.textContent = '🧋 旺角街頭小食狂熱 · Snack Fever';
    this.subEl.textContent = '接住「🎯雙倍訂單」小食、🧲磁石吸星同🍍金菠蘿油衝高連擊，避開🌶️地獄辣椒！';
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
    let timeLeft = 22;
    let magnetUntil = 0;
    let shakeUntil = 0;
    let craving = SNACK_POOL[0];
    let nextCravingAt = 5.5;
    let elapsed = 0;
    let spawnAcc = 0;
    let moveDir = 0;
    let rafId = null;
    let lastTs = performance.now();
    let finished = false;
    const items = [];
    const pops = [];

    const onPointer = (e) => {
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
      const nextX = Math.max(40, Math.min(canvas.width - 40, rel * canvas.width));
      basketTilt = Math.max(-0.25, Math.min(0.25, (nextX - basketX) * 0.015));
      basketX = nextX;
    };
    const onKeyDown = (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveDir = -1;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') moveDir = 1;
    };
    const onKeyUp = (e) => {
      if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && moveDir < 0) moveDir = 0;
      if ((e.code === 'ArrowRight' || e.code === 'KeyD') && moveDir > 0) moveDir = 0;
    };
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);
    leftPad.addEventListener('pointerdown', () => { moveDir = -1; });
    leftPad.addEventListener('pointerup', () => { if (moveDir < 0) moveDir = 0; });
    leftPad.addEventListener('pointerleave', () => { if (moveDir < 0) moveDir = 0; });
    rightPad.addEventListener('pointerdown', () => { moveDir = 1; });
    rightPad.addEventListener('pointerup', () => { if (moveDir > 0) moveDir = 0; });
    rightPad.addEventListener('pointerleave', () => { if (moveDir > 0) moveDir = 0; });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const step = (now) => {
      if (finished) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      elapsed += dt;
      timeLeft = Math.max(0, timeLeft - dt);

      if (elapsed > nextCravingAt) {
        nextCravingAt = elapsed + 5.5;
        craving = SNACK_POOL[Math.floor(Math.random() * SNACK_POOL.length)];
      }
      if (moveDir) {
        basketX = Math.max(40, Math.min(canvas.width - 40, basketX + moveDir * 320 * dt));
        basketTilt = moveDir * 0.18;
      } else {
        basketTilt *= 0.85;
      }

      spawnAcc += dt;
      if (spawnAcc > 0.34) {
        spawnAcc = 0;
        const roll = Math.random();
        const spec = roll < 0.68
          ? SNACK_POOL[Math.floor(Math.random() * SNACK_POOL.length)]
          : SPECIALS[Math.floor(Math.random() * SPECIALS.length)];
        items.push({
          ...spec,
          x: 32 + Math.random() * (canvas.width - 64),
          y: 28,
          vx: (Math.random() - 0.5) * 28,
          rot: (Math.random() - 0.5) * 0.4,
        });
      }

      const magnetOn = now < magnetUntil;
      ctx.save();
      if (now < shakeUntil) {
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

        if (it.id === craving.id || it.gold) {
          ctx.fillStyle = it.gold ? 'rgba(255,215,64,0.32)' : 'rgba(125,255,178,0.26)';
          ctx.beginPath(); ctx.arc(it.x, it.y, 18, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillText(it.emoji, it.x, it.y);

        if (it.y > canvas.height - 48 && it.y < canvas.height - 8 && Math.abs(it.x - basketX) < 46) {
          if (it.bad) {
            combo = 0;
            earned = Math.max(0, earned + it.pts);
            shakeUntil = now + 260;
            this.sfx.wrong();
            pops.push({ x: it.x, y: it.y - 10, text: '🌶️ 好辣呀! 連擊歸零', color: '#ff7b7b', life: 0.7 });
          } else {
            combo++;
            if (it.magnet) {
              magnetUntil = now + 5000;
              this.sfx.chestFound();
              pops.push({ x: it.x, y: it.y - 12, text: '🧲 吸星大法 5s!', color: '#7df0ff', life: 0.85 });
            } else if (it.extraTime) {
              timeLeft += it.extraTime;
              this.sfx.correct();
              pops.push({ x: it.x, y: it.y - 12, text: '⏰ +3 秒!', color: '#9ef6c4', life: 0.85 });
            }
            const mult = (it.id === craving.id ? 2 : 1) * (combo >= 8 ? 1.5 : 1);
            const pts = Math.round(it.pts * mult);
            earned = Math.min(220, earned + pts);
            this.sfx.coin();
            pops.push({
              x: it.x,
              y: it.y - 10,
              text: `${it.id === craving.id ? '🔥雙倍 ' : ''}+${pts}`,
              color: it.gold || it.id === craving.id ? '#ffe066' : '#ffffff',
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

      this.statusEl.textContent =
        `⏱ ${Math.ceil(timeLeft)}s  ·  😋 得分 +${earned}  ·  🔥 連擊 ×${combo}${magnetOn ? '  ·  🧲磁石中!' : ''}`;

      if (timeLeft <= 0) {
        finished = true;
        const rewardPts = Math.max(40, earned);
        this.sfx.fanfare();
        this.statusEl.textContent = `🎉 街頭食神大豐收！贏得 +${rewardPts} 分 + ⚡10 秒衝刺加速！`;
        this.onReward?.({
          kind: 'snacks',
          points: rewardPts,
          boostMs: 10000,
          message: `🧋 旺角小食狂熱完成！+${rewardPts} 分 & ⚡加速 10 秒！`,
        });
        setTimeout(() => { if (this.activeGame === 'snacks') this.close(); }, 1350);
        return;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    this.cleanupFn = () => {
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }

  // ==========================================================
  // 3. Star Ferry Harbour Dash (4-Lane Victoria Harbour Arcade!)
  // ==========================================================
  startFerryDash() {
    this.stopCurrent();
    this.activeGame = 'ferry';
    this.titleEl.textContent = '⛴️ 天星小輪維港衝浪 · Harbour Dash';
    this.subEl.textContent = '點擊海浪航道或用 W/S / 上下鍵切換航線，收集🐤巨型黃鴨與🧧利是，避開⛵帆船！';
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
    let timeLeft = 20;
    let spawnAcc = 0;
    let waveT = 0;
    let finished = false;
    let rafId = null;
    let lastTs = performance.now();
    const objs = [];
    const pops = [];

    const shiftLane = (d) => { lane = Math.max(0, Math.min(LANES - 1, lane + d)); };
    upBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); shiftLane(-1); });
    dnBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); shiftLane(1); });
    const onCanvasTap = (e) => {
      const rect = canvas.getBoundingClientRect();
      const ry = (e.clientY - rect.top) / Math.max(1, rect.height) * canvas.height;
      if (ry >= topH) {
        lane = Math.max(0, Math.min(LANES - 1, Math.floor((ry - topH) / laneH)));
      }
    };
    const onKey = (e) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); shiftLane(-1); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); shiftLane(1); }
    };
    canvas.addEventListener('pointerdown', onCanvasTap);
    window.addEventListener('keydown', onKey);

    const POOL = [
      { emoji: '🐤', pts: 25, kind: 'good', label: '黃鴨 +25!' },
      { emoji: '🧧', pts: 35, kind: 'good', label: '利是 +35!' },
      { emoji: '⭐', pts: 15, kind: 'good', label: '+15' },
      { emoji: '🌊', pts: 20, kind: 'turbo', label: '⚡海浪衝刺!' },
      { emoji: '⛵', pts: -15, kind: 'bad', label: '小心帆船!' },
      { emoji: '🛟', pts: -10, kind: 'bad', label: '撞到浮標!' },
    ];

    const step = (now) => {
      if (finished) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      waveT += dt;
      timeLeft = Math.max(0, timeLeft - dt);
      const turbo = now < turboUntil;
      const speedMult = turbo ? 1.55 : 1.0;

      const targetY = topH + (lane + 0.5) * laneH;
      ferryY += (targetY - ferryY) * Math.min(1, dt * 14);

      spawnAcc += dt * speedMult;
      if (spawnAcc > 0.44) {
        spawnAcc = 0;
        const spec = POOL[Math.floor(Math.random() * POOL.length)];
        const ln = Math.floor(Math.random() * LANES);
        objs.push({ ...spec, lane: ln, x: canvas.width + 24, y: topH + (ln + 0.5) * laneH });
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
        ctx.fillStyle = i % 2 === 0 ? '#115888' : '#0e4c78';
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
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i];
        o.x -= 175 * speedMult * dt;
        ctx.fillText(o.emoji, o.x, o.y + Math.sin(waveT * 6 + i) * 2.5);

        if (Math.abs(o.x - ferryX) < 34 && Math.abs(o.y - ferryY) < laneH * 0.48) {
          if (o.kind === 'bad' && !turbo) {
            score = Math.max(0, score + o.pts);
            this.sfx.wrong();
            pops.push({ x: o.x, y: o.y - 12, text: o.label, color: '#ff8a8a', life: 0.65 });
          } else {
            if (o.kind === 'turbo') turboUntil = now + 4000;
            const gain = o.kind === 'bad' ? 15 : o.pts;
            score = Math.min(220, score + gain);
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
      ctx.translate(ferryX, ferryY + Math.sin(waveT * 7) * 2);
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

      this.statusEl.textContent =
        `⚓ 距離中環 ${Math.ceil(timeLeft)}s  ·  ⛴️ 航行得分 +${score}${turbo ? '  ·  🌊無敵衝刺中!' : ''}`;

      if (timeLeft <= 0) {
        finished = true;
        const rewardPts = Math.max(45, score);
        this.sfx.fanfare();
        this.statusEl.textContent = `⚓ 成功橫渡維港！贏得 +${rewardPts} 分 + 維港渡輪榮譽！`;
        this.onReward?.({
          kind: 'ferry',
          points: rewardPts,
          boostMs: 8000,
          message: `⛴️ 維港衝浪完成！+${rewardPts} 分 & ⚡加速 8 秒！`,
        });
        setTimeout(() => { if (this.activeGame === 'ferry') this.close(); }, 1350);
        return;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    this.cleanupFn = () => {
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onCanvasTap);
      window.removeEventListener('keydown', onKey);
    };
  }

  // ==========================================================
  // 4. HK Skyline Paparazzi (Moving Viewfinder Snapshot Hunt!)
  // ==========================================================
  startDetective() {
    this.stopCurrent();
    this.activeGame = 'detective';
    this.titleEl.textContent = '📸 香江霓虹快拍神探 · Skyline Paparazzi';
    this.subEl.textContent = '睇實上方任務線索，喺移動風景入面搵出正確香港地標直接點擊影相（共 5 張）！';
    this.stageEl.replaceChildren();

    const missionCue = this.doc.createElement('div');
    missionCue.className = 'detective-clue';
    this.stageEl.appendChild(missionCue);

    const canvas = this.doc.createElement('canvas');
    canvas.width = 460;
    canvas.height = 230;
    canvas.className = 'snack-canvas viewfinder-canvas';
    this.stageEl.appendChild(canvas);
    this.stageEl.appendChild(this.makeBackMenuButton());
    const ctx = canvas.getContext('2d');

    const missions = [...SNAPSHOT_TARGETS].sort(() => Math.random() - 0.5).slice(0, 5);
    let round = 0;
    let score = 0;
    let combo = 0;
    let flashAlpha = 0;
    let reticle = { x: 230, y: 115 };
    let sprites = [];
    let pops = [];
    let finished = false;
    let rafId = null;
    let lastTs = performance.now();

    const setupRound = () => {
      const target = missions[round];
      missionCue.textContent = `🔍 第 ${round + 1}/5 張快拍目標：「${target.clue}」`;
      const others = SNAPSHOT_TARGETS.filter(t => t.name !== target.name).sort(() => Math.random() - 0.5).slice(0, 4);
      const all = [target, ...others].sort(() => Math.random() - 0.5);
      sprites = all.map((item, i) => {
        const baseY = item.zone === 'sky' ? 68 : (item.zone === 'sea' ? 178 : 126);
        return {
          ...item,
          x: 55 + i * 86,
          y: baseY + (Math.random() - 0.5) * 18,
          vx: (i % 2 === 0 ? 1 : -1) * (58 + round * 12 + Math.random() * 28),
          phase: Math.random() * Math.PI * 2,
          isTarget: item.name === target.name,
        };
      });
    };
    setupRound();

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      reticle.x = (e.clientX - rect.left) / Math.max(1, rect.width) * canvas.width;
      reticle.y = (e.clientY - rect.top) / Math.max(1, rect.height) * canvas.height;
    };
    const onSnap = (e) => {
      if (finished) return;
      onMove(e);
      flashAlpha = 0.85;
      let hit = null;
      for (const sp of sprites) {
        if (Math.hypot(sp.x - reticle.x, sp.y - reticle.y) < 38) {
          hit = sp;
          break;
        }
      }
      if (hit && hit.isTarget) {
        combo++;
        const pts = 30 + combo * 6;
        score += pts;
        this.sfx.camera?.();
        this.sfx.correct();
        pops.push({ x: hit.x, y: hit.y - 18, text: `📸 完美快拍! ${hit.name.split(' ')[0]} +${pts}`, color: '#ffe066', life: 0.85 });
        round++;
        if (round >= missions.length) {
          finished = true;
          this.sfx.fanfare();
          this.statusEl.textContent = `🏆 首席攝影神探！5 張地標靚相全數完成，贏得 +${score} 分！`;
          this.onReward?.({
            kind: 'detective',
            points: score,
            boostMs: 0,
            message: `📸 香江快拍神探過關！+${score} 分！`,
          });
          setTimeout(() => { if (this.activeGame === 'detective') this.close(); }, 1350);
        } else {
          setupRound();
        }
      } else {
        combo = 0;
        this.sfx.wrong();
        pops.push({
          x: reticle.x,
          y: reticle.y - 12,
          text: hit ? `😅 影錯咗 ${hit.name.split(' ')[0]}！再瞄準目標！` : '📷 未對準目標，點擊移動圖示！',
          color: '#ff9aa8',
          life: 0.75,
        });
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onSnap);

    const step = (now) => {
      if (finished) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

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

      // Moving Target & Decoy Badges
      for (const sp of sprites) {
        sp.x += sp.vx * dt;
        sp.phase += dt * 3.5;
        if (sp.x < 34) { sp.x = 34; sp.vx = Math.abs(sp.vx); }
        if (sp.x > canvas.width - 34) { sp.x = canvas.width - 34; sp.vx = -Math.abs(sp.vx); }
        const bobY = sp.y + Math.sin(sp.phase) * 5;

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
        ctx.fillText(sp.name.split(' ')[0], sp.x, bobY + 21);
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

      if (flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${flashAlpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        flashAlpha = Math.max(0, flashAlpha - dt * 4.5);
      }

      this.statusEl.textContent = `📷 進度 ${round}/${missions.length}  ·  得分 +${score}  ·  連擊 ×${combo}`;
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    this.cleanupFn = () => {
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onSnap);
    };
  }
}
