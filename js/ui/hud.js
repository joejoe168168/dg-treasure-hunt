import { WEST_PARK } from '../systems/harbour-route.js';

export class GameHud {
  constructor({ document, isTouch, map, roads }) {
    this.doc = document;
    this.isTouch = isTouch;
    this.map = map;
    this.roads = roads;
    this.mapLayers = new Map();
    this.score = document.getElementById('hud-score');
    this.streak = document.getElementById('hud-streak');
    this.chests = document.getElementById('hud-chests');
    this.collectibles = document.getElementById('hud-coins');
    this.scorePops = document.getElementById('score-pops');
    this.sessionTime = document.getElementById('hud-session-time');
    this.announcer = document.getElementById('screen-reader-announcer');
    this.lastSessionSecond = null;
    this.toastElement = document.getElementById('toast');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.actionButton = document.getElementById('action-btn');
    this.objective = document.getElementById('objective-guide');
    this.objectiveArrow = document.getElementById('objective-arrow');
    this.objectiveName = document.getElementById('objective-name');
    this.objectiveDistance = document.getElementById('objective-distance');
    this.hintButton = document.getElementById('hint-btn');
    this.minimap = document.getElementById('minimap');
    this.context = this.minimap.getContext('2d');
    this.fullMapCanvas = document.getElementById('full-map-canvas');
    this.fullMapCtx = this.fullMapCanvas?.getContext('2d') || null;
    this.toastTimer = null;
    this.stampBtn = document.getElementById('stamp-btn');
    this.albumBtn = document.getElementById('album-btn');
    this.albumThumbs = document.getElementById('album-thumbs');
    this.questBanner = document.getElementById('quest-banner');
    this.albumGrid = document.getElementById('album-grid');
    this.albumEmpty = document.getElementById('album-empty');
    this.stampGrid = document.getElementById('stamp-grid');
    this.mpHudCard = document.getElementById('mp-hud-card');
    this.mpRoomLabel = document.getElementById('mp-room-label');
    this.mpPeerList = document.getElementById('mp-peer-list');
  }

  update(state, totalChests) {
    this.score.textContent = `分數 Score: ${state.score}`;
    this.chests.textContent = `寶箱 🎁 ${state.chestsOpened} / ${totalChests}`;
    this.collectibles.innerHTML = `💰 ${state.coinsCollected} &nbsp;⭐ ${state.starsCollected}`;
    if (this.streak) {
      const show = state.streak >= 2;
      this.streak.classList.toggle('hidden', !show);
      if (show) {
        this.streak.textContent = `🔥 連擊 Combo ${state.streak}`;
        this.streak.classList.toggle('hot', state.streak >= 5);
      }
    }
  }

  updateMultiplayerHud(mp) {
    if (!this.mpHudCard) return;
    this.mpHudCard.classList.toggle('hidden', !mp?.active);
    if (!mp?.active) { this.lastPeerBoard = null; return; }
    const label = mp.enabled ? `👯 房號 ${mp.roomCode}` : '🤖 AI 同學 · Local';
    const board = mp.scoreboard().slice(0, 4);
    const key = JSON.stringify([label, board]);
    if (this.lastPeerBoard === key) return;
    this.lastPeerBoard = key;
    if (this.mpRoomLabel) this.mpRoomLabel.textContent = label;
    if (this.mpPeerList) {
      this.mpPeerList.replaceChildren(...board.map(item => {
        const row = this.doc.createElement('div');
        row.className = 'mp-peer-row' + (item.self ? ' self' : '');
        const name = this.doc.createElement('span');
        const score = this.doc.createElement('b');
        name.textContent = item.name;
        score.textContent = String(item.score);
        row.append(name, score);
        return row;
      }));
    }
  }

  popScore(text, clientX, clientY) {
    if (!this.scorePops) return;
    const el = this.doc.createElement('div');
    el.className = 'score-pop';
    el.textContent = text;
    el.style.left = `${clientX}px`;
    el.style.top = `${clientY}px`;
    this.scorePops.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  updateSessionClock(secondsRemaining) {
    const hidden = secondsRemaining == null;
    this.sessionTime.classList.toggle('hidden', hidden);
    if (hidden || secondsRemaining === this.lastSessionSecond) return;
    this.lastSessionSecond = secondsRemaining;
    const minutes = Math.floor(secondsRemaining / 60);
    const seconds = String(secondsRemaining % 60).padStart(2, '0');
    this.sessionTime.textContent = `⏱ ${minutes}:${seconds}`;
    this.sessionTime.classList.toggle('urgent', secondsRemaining <= 60);
    if ([60, 30, 10].includes(secondsRemaining)) {
      this.announcer.textContent = `快線剩餘 ${secondsRemaining} 秒。 Quick Hunt: ${secondsRemaining} seconds remaining.`;
    }
  }

  toast(message, duration = 2400) {
    this.toastElement.textContent = message;
    this.toastElement.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastElement.classList.add('hidden'), duration);
  }

  setPrompt(html) {
    const hidden = html === null;
    this.interactPrompt.classList.toggle('hidden', hidden);
    if (!hidden) this.interactPrompt.innerHTML = html;
    if (this.isTouch) this.actionButton.classList.toggle('hidden', hidden);
  }

  bindHint(callback) { this.hintButton.addEventListener('click', callback); }

  showObjective({ hint, distance, angle, inactive }) {
    this.objectiveArrow.style.transform = `rotate(${angle}rad)`;
    this.objectiveName.textContent = hint;
    this.objectiveDistance.textContent = `目標距離 · ${Math.round(distance)}m`;
    this.hintButton.classList.toggle('attention', inactive);
    this.objective.classList.remove('hidden');
  }

  hideObjective() { this.objective.classList.add('hidden'); }

  showQuest(text) {
    if (!this.questBanner) return;
    this.questBanner.textContent = text;
    this.questBanner.classList.remove('hidden');
  }

  hideQuest() { this.questBanner?.classList.add('hidden'); }

  setStamps(stamps, defs) {
    const earned = defs.filter(d => stamps[d.id]).length;
    if (this.stampBtn) this.stampBtn.textContent = `🎫 ${earned}/${defs.length}`;
    if (!this.stampGrid) return;
    this.stampGrid.replaceChildren(...defs.map(def => {
      const slot = this.doc.createElement('div');
      slot.className = 'stamp-slot' + (stamps[def.id] ? ' earned' : '');
      slot.innerHTML = `<div class="stamp-emoji">${def.emoji}</div><b>${def.title}</b><small>${stamps[def.id] ? def.done : def.hint}</small>`;
      return slot;
    }));
  }

  addPolaroid({ thumbnail, album }) {
    if (this.albumBtn) this.albumBtn.textContent = `📷 ${album.length}`;
    if (this.albumThumbs && thumbnail) {
      const thumb = this.doc.createElement('div');
      thumb.className = 'polaroid-thumb';
      thumb.appendChild(thumbnail);
      this.albumThumbs.appendChild(thumb);
    }
    this.renderAlbum(album);
  }

  renderAlbum(album) {
    if (!this.albumGrid) return;
    const empty = !album.length;
    this.albumEmpty?.classList.toggle('hidden', !empty);
    this.albumGrid.replaceChildren(...album.map(item => {
      const fig = this.doc.createElement('figure');
      fig.className = 'polaroid';
      if (item.image) fig.appendChild(item.image);
      const cap = this.doc.createElement('figcaption');
      cap.textContent = item.name;
      fig.appendChild(cap);
      return fig;
    }));
  }

  clearHintAttention() { this.hintButton.classList.remove('attention'); }

  mapPoint(x, z, width = this.minimap.width, height = this.minimap.height) {
    return [
      (this.map.maxX - x) / (this.map.maxX - this.map.minX) * width,
      (this.map.maxZ - z) / (this.map.maxZ - this.map.minZ) * height,
    ];
  }

  worldFromMap(px, py, width, height) {
    return {
      x: this.map.maxX - (px / width) * (this.map.maxX - this.map.minX),
      z: this.map.maxZ - (py / height) * (this.map.maxZ - this.map.minZ),
    };
  }

  // Streets, footprints and labels are static. Cache one transparent canvas
  // per size, keeping pins, players, chests and other live data out of it.
  mapBase(world, width, height, detailed) {
    const cached = this.mapLayers.get(detailed);
    if (cached && cached.world === world && cached.items === world.minimapItems.length &&
        cached.roads === this.roads.length && cached.canvas.width === width &&
        cached.canvas.height === height) return cached.canvas;
    const canvas = this.doc.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = 'rgba(18, 22, 58, 0.94)';
    context.fillRect(0, 0, width, height);

    // Victoria Harbour water channel between Kowloon (z=130) and Central HK Island (z=216)
    const [, centralShoreY] = this.mapPoint(0, WEST_PARK.shoreZ, width, height);
    const [, kowloonShoreY] = this.mapPoint(0, 130, width, height);
    context.fillStyle = '#124a78';
    context.fillRect(0, centralShoreY, width, kowloonShoreY - centralShoreY);
    // The west promenade is solid land, including on the small minimap.
    const [parkLeft, parkTop] = this.mapPoint(WEST_PARK.maxX, 235, width, height);
    const [parkRight, parkBottom] = this.mapPoint(WEST_PARK.minX, WEST_PARK.seaZ, width, height);
    context.fillStyle = '#27634e';
    context.fillRect(parkLeft, parkTop, parkRight - parkLeft, parkBottom - parkTop);

    // Dashed Star Ferry harbour crossing routes +Pier Badges
    const [tstFx, tstFy] = this.mapPoint(-86, 118, width, height);
    const [promFx, promFy] = this.mapPoint(-33, 122, width, height);
    const [cenFx, cenFy] = this.mapPoint(-42, 224, width, height);
    context.save();
    context.setLineDash([4, 4]);
    context.strokeStyle = 'rgba(125, 255, 190, 0.82)';
    context.lineWidth = detailed ? 2.4 : 1.3;
    context.beginPath();
    context.moveTo(tstFx, tstFy);
    context.lineTo(cenFx, cenFy);
    context.moveTo(promFx, promFy);
    context.lineTo(cenFx, cenFy);
    context.stroke();
    context.restore();

    // Street grid
    context.strokeStyle = '#525b7e';
    for (const road of this.roads) {
      context.lineWidth = Math.max(detailed ? 3 : 2, (road.vertical ? road.w : road.d) / (detailed ? 3.2 : 5.5));
      const a = road.vertical
        ? this.mapPoint(road.x, road.z - road.d / 2, width, height)
        : this.mapPoint(road.x - road.w / 2, road.z, width, height);
      const b = road.vertical
        ? this.mapPoint(road.x, road.z + road.d / 2, width, height)
        : this.mapPoint(road.x + road.w / 2, road.z, width, height);
      context.beginPath();
      context.moveTo(a[0], a[1]);
      context.lineTo(b[0], b[1]);
      context.stroke();
    }

    // Buildings & park footprints
    const scale = detailed ? 1.8 : 1;
    for (const item of world.minimapItems) {
      const [x, y] = this.mapPoint(item.x, item.z, width, height);
      context.fillStyle = item.color;
      const r = item.r * scale;
      context.fillRect(x - r / 2, y - r / 2, r, r);
    }

    // District, Ferry & MTR labels on full map
    if (detailed) {
      context.font = 'bold 12.5px "Microsoft JhengHei", "Segoe UI", sans-serif';
      context.textAlign = 'center';
      const labels = [
        [0, 272, '🏙️ 中環 CENTRAL (HK ISLAND)', '#8be9ff'],
        [-81, 224, '中山紀念公園', '#d2ffd5'],
        [10, 173, '⛴️ 維多利亞港 VICTORIA HARBOUR', '#bfe8ff'],
        [-8, 68, '✨ 尖沙咀 TSIM SHA TSUI', '#ffd35c'],
        [-68, -46, '🎭 西九 WEST KOWLOON', '#ffcf80'],
        [34, -56, '🏫 拔萃女小學 DGJS', '#ff9ec2'],
        [-4, -76, '🚇 佐敦 JORDAN', '#e2d8ff'],
        [-34, -142, '🏮 油麻地 YAU MA TEI', '#ffb878'],
        [0, -204, '🛍️ 旺角 MONG KOK', '#7dffb2'],
      ];
      for (const [lx, lz, text, col] of labels) {
        const [px, py] = this.mapPoint(lx, lz, width, height);
        context.fillStyle = 'rgba(10,14,38,0.75)';
        const tw = context.measureText(text).width + 12;
        context.fillRect(px - tw / 2, py - 9, tw, 18);
        context.fillStyle = col;
        context.fillText(text, px, py + 4);
      }
      // Highlight Star Ferry piers & Central MTR on full map
      context.font = 'bold 11px "Microsoft JhengHei", sans-serif';
      for (const [fx, fz, tag, bg] of [
        [-86, 112, '⛴️天星', '#15734d'],
        [-33, 122, '⛴️渡輪', '#15734d'],
        [-42, 228, '⛴️中環碼頭', '#15734d'],
        [-8, 256, '🚇中環站', '#b92b3d'],
      ]) {
        const [px, py] = this.mapPoint(fx, fz, width, height);
        const tw = context.measureText(tag).width + 8;
        context.fillStyle = bg;
        context.fillRect(px - tw / 2, py - 7, tw, 14);
        context.fillStyle = '#ffffff';
        context.fillText(tag, px, py + 4);
      }
    }

    this.mapLayers.set(detailed, { world, canvas, items: world.minimapItems.length, roads: this.roads.length });
    return canvas;
  }

  renderMapSurface(context, width, height, { world, chests, player, now, dog = null, photos = [], peers = [], waypoint = null, detailed = false }) {
    context.clearRect(0, 0, width, height);
    context.drawImage(this.mapBase(world, width, height, detailed), 0, 0);

    // Unopened active chests (pulsing gold)
    const pulse = .6 + Math.sin(now / 250) * .4;
    for (const chest of chests) {
      if (chest.userData.active === false) continue;
      const [x, y] = this.mapPoint(chest.position.x, chest.position.z, width, height);
      if (chest.userData.opened) {
        if (detailed) {
          context.fillStyle = 'rgba(120, 220, 150, 0.7)';
          context.beginPath(); context.arc(x, y, 4, 0, 7); context.fill();
        }
        continue;
      }
      context.fillStyle = `rgba(255, 211, 92, ${.55 + pulse * .45})`;
      context.beginPath();
      context.arc(x, y, (detailed ? 5.5 : 3.2) + pulse * 1.8, 0, 7);
      context.fill();
    }

    // Photo spots
    for (const photo of photos || []) {
      const [px, py] = this.mapPoint(photo.x, photo.z, width, height);
      context.fillStyle = '#7df0ff';
      context.beginPath(); context.arc(px, py, detailed ? 4.5 : 2.8, 0, 7); context.fill();
    }

    // Custom waypoint pin
    if (waypoint) {
      const [wx, wy] = this.mapPoint(waypoint.x, waypoint.z, width, height);
      context.strokeStyle = '#ff6b8b';
      context.lineWidth = 2.5;
      context.beginPath(); context.arc(wx, wy, 7 + pulse * 3, 0, 7); context.stroke();
    }

    // Puppy
    if (dog) {
      const [dx, dy] = this.mapPoint(dog.position.x, dog.position.z, width, height);
      context.fillStyle = '#c89058';
      context.beginPath(); context.arc(dx, dy, detailed ? 4.5 : 3.2, 0, 7); context.fill();
    }

    // Multiplayer peers (cyan-mint dots)
    for (const peer of peers || []) {
      const [px, py] = this.mapPoint(peer.x, peer.z, width, height);
      context.fillStyle = '#5cffe8';
      context.beginPath(); context.arc(px, py, detailed ? 5.5 : 3.8, 0, 7); context.fill();
      if (detailed && peer.name) {
        context.fillStyle = '#5cffe8';
        context.textAlign = 'center';
        context.font = 'bold 11px sans-serif';
        context.fillText(peer.name, px, py - 9);
      }
    }

    // Player dot (#ff8fb6 pink — exact RGB tested by chest-check.mjs!)
    const [x, y] = this.mapPoint(player.position.x, player.position.z, width, height);
    context.fillStyle = '#ff8fb6';
    context.beginPath(); context.arc(x, y, detailed ? 7 : 5, 0, 7); context.fill();
    context.strokeStyle = '#fff'; context.lineWidth = 2; context.stroke();
  }

  drawMinimap(params) {
    this.renderMapSurface(this.context, this.minimap.width, this.minimap.height, { ...params, detailed: false });
    if (this.fullMapCtx && !this.doc.getElementById('map-screen')?.classList.contains('hidden')) {
      this.renderMapSurface(this.fullMapCtx, this.fullMapCanvas.width, this.fullMapCanvas.height, { ...params, detailed: true });
    }
  }
}
