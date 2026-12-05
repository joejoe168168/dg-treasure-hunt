// ============================================================
// DGJS & Hong Kong Cultural Mini-Games Suite:
//   1. 'bells'    — 🎵 女拔手鈴音樂挑戰 (DGJS Handbell Choir Memory)
//   2. 'snacks'   — 🧋 街頭小食接接樂 (HK Street Snack Catcher)
//   3. 'detective'— 🕵️‍♀️ 香江地標神探 (HK Landmark Match Detective)
// ============================================================

const BELL_NOTES = [
  { label: '1 · Do', freq: 523.25, color: '#ff6b8b', emoji: '🔔' },
  { label: '2 · Re', freq: 587.33, color: '#ffb347', emoji: '🔔' },
  { label: '3 · Mi', freq: 659.25, color: '#ffd35c', emoji: '🔔' },
  { label: '4 · Sol', freq: 783.99, color: '#5cd68d', emoji: '🔔' },
  { label: '5 · La', freq: 880.00, color: '#6cb8ff', emoji: '🔔' },
];

const LANDMARK_CLUES = [
  { place: '拔萃女小學 DGJS', clue: '位於佐敦道一號，身穿白裙藍領校服，以音樂與合唱團聞名全港' },
  { place: '尖沙咀鐘樓 Clock Tower', clue: '高 44 米紅磚花崗岩古蹟，前九廣鐵路火車總站唯一保留建築' },
  { place: '中銀大廈 BOC Tower', clue: '由建築大師貝聿銘設計，以竹節與幾何三角稜柱玻璃構成中環地標' },
  { place: '油麻地果欄 Fruit Market', clue: '建於 1913 年的百年批發市場，鄰近紅磚屋與舊油麻地警署' },
  { place: '天星小輪 Star Ferry', clue: '綠白雙色船身橫渡維多利亞港超過一世紀，連接尖沙咀與中環' },
  { place: '香港太空館 Space Museum', clue: '尖沙咀海旁著名的白色半蛋形天象廳建築' },
  { place: '1881 Heritage', clue: '前身為水警總部，設有每日報時給船隻的圓形時間球塔' },
  { place: 'K11 MUSEA', clue: '位於維港文化匯，外牆鋪滿垂直綠化植物牆的海濱藝術館商場' },
  { place: '旺角朗豪坊 Langham Place', clue: '位於旺角心臟地帶，設有全港著名室內「通天梯」及星空天幕圓頂' },
  { place: '西九戲曲中心 Xiqu Centre', clue: '位於西九文化區東面入口，外形猶如拉開舞台帷幕的中國傳統彩燈' },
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

  playBellTone(freq, dur = 0.34) {
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const t0 = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const overtone = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      overtone.frequency.setValueAtTime(freq * 2, t0);
      gain.gain.setValueAtTime(0.22, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      overtone.connect(gain);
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

  renderMenu() {
    this.activeGame = 'menu';
    this.titleEl.textContent = '🎮 香港尋寶小遊戲中心 · Mini-Games';
    this.subEl.textContent = '挑戰女拔手鈴、街頭小食神手或地標神探，贏取額外分數及加速獎勵！';
    this.statusEl.textContent = '選擇一個小遊戲開始 Choose a mini-game to play!';
    this.stageEl.replaceChildren();

    const cards = [
      { id: 'bells', icon: '🎵', title: '女拔手鈴音樂挑戰', en: 'DGJS Handbell Choir', desc: '聆聽並重彈校園五音手鈴旋律（支援數字鍵 1–5） · 最高 +120 分' },
      { id: 'snacks', icon: '🧋', title: '街頭小食接接樂', en: 'HK Street Snack Rush', desc: '20 秒移動竹篩接住雞蛋仔、蛋撻、魚蛋同絲襪奶茶 · 最高 +150 分 + 加速' },
      { id: 'detective', icon: '🕵️‍♀️', title: '香江地標神探配對', en: 'HK Landmark Detective', desc: '配對油麻地、佐敦、尖沙咀及中環地標歷史線索 · 最高 +120 分' },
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
  // 1. DGJS Handbell Choir Memory
  // ==========================================================
  startBells() {
    this.activeGame = 'bells';
    this.titleEl.textContent = '🎵 女拔手鈴音樂挑戰 · DGJS Handbells';
    this.subEl.textContent = '留心聽手鈴旋律，然後按次序敲響手鈴（可點擊或按鍵盤 1–5）！';
    this.stageEl.replaceChildren();

    let round = 1;
    const maxRounds = 3;
    let sequence = [];
    let playerIdx = 0;
    let locked = true;
    let disposed = false;
    const timers = new Set();
    const later = (fn, ms) => {
      const id = setTimeout(() => { timers.delete(id); if (!disposed) fn(); }, ms);
      timers.add(id);
    };

    const row = this.doc.createElement('div');
    row.className = 'bell-row';
    const buttons = BELL_NOTES.map((n, idx) => {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = 'bell-btn';
      b.style.setProperty('--bell-color', n.color);
      b.innerHTML = `<span class="bell-emoji">${n.emoji}</span><b>${n.label}</b>`;
      b.addEventListener('click', () => pressBell(idx));
      row.appendChild(b);
      return b;
    });

    const backMenu = this.doc.createElement('button');
    backMenu.type = 'button';
    backMenu.className = 'secondary-btn';
    backMenu.textContent = '← 返回小遊戲選單 All Mini-Games';
    backMenu.addEventListener('click', () => this.renderMenu());
    this.stageEl.append(row, backMenu);

    const flashBell = (idx) => {
      const btn = buttons[idx];
      if (!btn) return;
      btn.classList.add('ringing');
      this.playBellTone(BELL_NOTES[idx].freq);
      later(() => btn.classList.remove('ringing'), 280);
    };

    const playSequence = () => {
      locked = true;
      playerIdx = 0;
      const len = round + 2; // 3, 4, 5 notes
      sequence = Array.from({ length: len }, () => Math.floor(Math.random() * BELL_NOTES.length));
      this.statusEl.textContent = `第 ${round} / ${maxRounds} 關：請留心聆聽 ${len} 個音符… Listen carefully!`;
      sequence.forEach((noteIdx, step) => {
        later(() => flashBell(noteIdx), 450 + step * 520);
      });
      later(() => {
        locked = false;
        this.statusEl.textContent = `輪到你喇！請重彈 ${sequence.length} 個手鈴音符 Your turn! (0/${sequence.length})`;
      }, 520 + sequence.length * 520);
    };

    const pressBell = (idx) => {
      if (locked || disposed) return;
      flashBell(idx);
      if (idx === sequence[playerIdx]) {
        playerIdx++;
        this.statusEl.textContent = `做得好！(${playerIdx}/${sequence.length})`;
        if (playerIdx >= sequence.length) {
          locked = true;
          if (round >= maxRounds) {
            this.sfx.fanfare();
            this.statusEl.textContent = '🌟 完美合奏！獲得 +120 分及校歌金鈴榮譽！';
            this.onReward?.({ kind: 'bells', points: 120, boostMs: 0, message: '🎵 女拔手鈴挑戰滿分！+120 分！' });
            later(() => this.close(), 1300);
          } else {
            round++;
            this.sfx.correct();
            this.statusEl.textContent = `👏 第 ${round - 1} 關通過！準備下一關…`;
            later(playSequence, 900);
          }
        }
      } else {
        locked = true;
        this.sfx.wrong();
        this.statusEl.textContent = '😅 音符唔啱喎，再聽一次試吓！ Let\'s try this melody again!';
        later(playSequence, 1000);
      }
    };

    const onKey = (e) => {
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
      if (idx >= 0) {
        e.preventDefault();
        pressBell(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    this.cleanupFn = () => {
      disposed = true;
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
    };

    playSequence();
  }

  // ==========================================================
  // 2. HK Street Snack Catcher (2D Canvas Arcade)
  // ==========================================================
  startSnacks() {
    this.activeGame = 'snacks';
    this.titleEl.textContent = '🧋 街頭小食接接樂 · Street Snack Rush';
    this.subEl.textContent = '用滑鼠、觸控或 A / D / 方向鍵移動竹篩，接住雞蛋仔、蛋撻、魚蛋同奶茶，避開辣椒！';
    this.stageEl.replaceChildren();

    const canvas = this.doc.createElement('canvas');
    canvas.width = 460;
    canvas.height = 270;
    canvas.className = 'snack-canvas';
    this.stageEl.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    // Dedicated thumb pads for mobile/tablet so fingers don't cover falling snacks!
    const touchPad = this.doc.createElement('div');
    touchPad.className = 'snack-touch-controls';
    const leftPad = this.doc.createElement('button');
    leftPad.type = 'button'; leftPad.className = 'snack-pad-btn'; leftPad.textContent = '◀ 左移 Left';
    const rightPad = this.doc.createElement('button');
    rightPad.type = 'button'; rightPad.className = 'snack-pad-btn'; rightPad.textContent = '右移 Right ▶';
    touchPad.append(leftPad, rightPad);
    this.stageEl.appendChild(touchPad);

    let basketX = 230;
    let earned = 0;
    let timeLeft = 18;
    let items = [];
    let spawnAcc = 0;
    let moveDir = 0;
    let rafId = null;
    let lastTs = performance.now();
    let finished = false;

    const GOODS = [
      { emoji: '🧇', pts: 15, speed: 125 },
      { emoji: '🥧', pts: 15, speed: 135 },
      { emoji: '🍢', pts: 20, speed: 150 },
      { emoji: '🧋', pts: 30, speed: 170 },
      { emoji: '🌶️', pts: -15, speed: 165, bad: true },
    ];

    const onPointer = (e) => {
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
      basketX = Math.max(38, Math.min(canvas.width - 38, rel * canvas.width));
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
      timeLeft = Math.max(0, timeLeft - dt);
      if (moveDir) {
        basketX = Math.max(38, Math.min(canvas.width - 38, basketX + moveDir * 290 * dt));
      }
      spawnAcc += dt;
      if (spawnAcc > 0.42) {
        spawnAcc = 0;
        const spec = GOODS[Math.floor(Math.random() * GOODS.length)];
        items.push({ ...spec, x: 30 + Math.random() * (canvas.width - 60), y: -16 });
      }

      ctx.fillStyle = '#182048';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // Festive awning stripes at top
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#d93848' : '#fff4e0';
        ctx.fillRect(i * 46, 0, 46, 14);
      }

      ctx.font = '26px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.speed * dt;
        ctx.fillText(it.emoji, it.x, it.y);
        if (it.y > canvas.height - 42 && it.y < canvas.height - 10 && Math.abs(it.x - basketX) < 42) {
          earned = Math.max(0, Math.min(160, earned + it.pts));
          if (it.bad) this.sfx.wrong();
          else this.sfx.coin();
          items.splice(i, 1);
        } else if (it.y > canvas.height + 20) {
          items.splice(i, 1);
        }
      }

      // Bamboo basket
      ctx.fillStyle = '#e0a958';
      ctx.beginPath();
      ctx.roundRect(basketX - 38, canvas.height - 32, 76, 20, 9);
      ctx.fill();
      ctx.strokeStyle = '#8c5a20';
      ctx.lineWidth = 3;
      ctx.stroke();

      this.statusEl.textContent = `⏱ 剩餘 ${Math.ceil(timeLeft)}s  ·  😋 小食得分：+${earned} 分`;

      if (timeLeft <= 0) {
        finished = true;
        const rewardPts = Math.max(25, earned);
        this.sfx.fanfare();
        this.statusEl.textContent = `🎉 大豐收！贏得 +${rewardPts} 分 + 10 秒街頭小食加速！`;
        this.onReward?.({
          kind: 'snacks',
          points: rewardPts,
          boostMs: 10000,
          message: `🧋 小食神手完成！+${rewardPts} 分 & ⚡加速 10 秒！`,
        });
        setTimeout(() => { if (this.activeGame === 'snacks') this.close(); }, 1200);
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
  // 3. HK Landmark Detective Match
  // ==========================================================
  startDetective() {
    this.activeGame = 'detective';
    this.titleEl.textContent = '🕵️‍♀️ 香江地標神探 · Landmark Detective';
    this.subEl.textContent = '根據建築與歷史線索，選出正確嘅香港地標（共 4 題）！';
    this.stageEl.replaceChildren();

    const pool = [...LANDMARK_CLUES].sort(() => Math.random() - 0.5).slice(0, 4);
    let idx = 0;
    let earned = 0;
    let disposed = false;

    const box = this.doc.createElement('div');
    box.className = 'detective-box';
    this.stageEl.appendChild(box);

    const renderRound = () => {
      if (disposed) return;
      if (idx >= pool.length) {
        this.sfx.fanfare();
        const totalPts = Math.max(30, earned);
        this.statusEl.textContent = `🏆 神探過關！共得 +${totalPts} 分！`;
        this.onReward?.({
          kind: 'detective',
          points: totalPts,
          boostMs: 0,
          message: `🕵️‍♀️ 香江地標神探完成！+${totalPts} 分！`,
        });
        setTimeout(() => { if (!disposed) this.close(); }, 1100);
        return;
      }
      const target = pool[idx];
      const distractors = LANDMARK_CLUES
        .filter(item => item.place !== target.place)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      const choices = [target, ...distractors].sort(() => Math.random() - 0.5);

      this.statusEl.textContent = `線索 ${idx + 1} / ${pool.length}  ·  目前獎勵 +${earned} 分`;
      box.innerHTML = `<p class="detective-clue">🔍 「${target.clue}」</p>`;
      const grid = this.doc.createElement('div');
      grid.className = 'detective-choices';
      choices.forEach(ch => {
        const btn = this.doc.createElement('button');
        btn.type = 'button';
        btn.className = 'answer-btn';
        btn.textContent = ch.place;
        btn.addEventListener('click', () => {
          [...grid.children].forEach(b => { b.disabled = true; });
          if (ch.place === target.place) {
            btn.classList.add('correct');
            earned += 30;
            this.sfx.correct();
          } else {
            btn.classList.add('wrong');
            [...grid.children].find(b => b.textContent === target.place)?.classList.add('correct');
            this.sfx.wrong();
          }
          idx++;
          setTimeout(renderRound, 850);
        }, { once: true });
        grid.appendChild(btn);
      });
      box.appendChild(grid);
    };

    this.cleanupFn = () => { disposed = true; };
    renderRound();
  }
}
