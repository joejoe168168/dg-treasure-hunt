// ============================================================
// Live Multiplayer Co-op & Race Presence System
//   • Instant Cross-Tab sync via BroadcastChannel (0ms local)
//   • Cross-Device LAN / Vercel Room Code sync via /api/room
//   • Optional Friendly DGJS Classmate Bots for solo race fun!
//   • Renders real 3D animated DGJS schoolgirls in their chosen
//     body/hair variants + floating name/score/emote tags!
// ============================================================
import * as THREE from 'three';
import { createGirl, animateGirl } from '../character.js';

const BOT_PROFILES = [
  { id: 'bot-chloe', name: 'Chloe 晴晴', variant: 'tall', waypoints: [[8, -75], [8, 25], [-20, 95], [-66, 108], [32, 118], [34, -83]] },
  { id: 'bot-sophie', name: 'Sophie 柔柔', variant: 'petite', waypoints: [[-10, -20], [-32, -12], [-56, 88], [-18, 106], [19, 60], [-28, -58]] },
];

function makeNameTagSprite(name, score, emote = '') {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 96;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(20, 28, 76, 0.88)';
  g.beginPath();
  g.roundRect(12, 18, 296, 62, 24);
  g.fill();
  g.strokeStyle = '#ffd35c';
  g.lineWidth = 4;
  g.stroke();

  g.fillStyle = '#ffffff';
  g.font = 'bold 26px "Microsoft JhengHei", "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const label = emote ? `${emote} ${name}` : `👧 ${name}`;
  g.fillText(label.slice(0, 16), 160, 42);
  g.fillStyle = '#ffd35c';
  g.font = 'bold 20px "Segoe UI", sans-serif';
  g.fillText(`${score} pts`, 160, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(2.8, 0.84, 1);
  sprite.position.y = 2.45;
  sprite.userData.labelKey = `${name}|${score}|${emote}`;
  return sprite;
}

export class MultiplayerSystem {
  constructor({ scene, getLocalSnapshot, onToast }) {
    this.scene = scene;
    this.getLocalSnapshot = getLocalSnapshot;
    this.onToast = onToast;

    this.clientId = `p-${Math.random().toString(36).slice(2, 10)}`;
    this.roomCode = '';
    this.roomGeneration = 0;
    this.enabled = false;
    this.botsEnabled = false;
    this.peers = new Map(); // id -> { data, group, model, tag, targetPos }
    this.bots = [];
    this.seenEvents = new Set();

    this.currentEmote = '';
    this.emoteUntil = 0;
    this.syncTimer = null;
    this.channel = null;

    window.addEventListener('beforeunload', () => this.leaveRoom());
  }

  get active() { return this.enabled || this.botsEnabled; }

  joinRoom(code, { withBots = false } = {}) {
    const cleaned = String(code || 'DG88').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 10) || 'DG88';
    if (this.enabled && this.roomCode === cleaned) {
      this.setBots(withBots);
      return this.roomCode;
    }
    this.leaveRoom();
    this.roomCode = cleaned;
    this.enabled = true;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(`dg-th-room-${this.roomCode}`);
        this.channel.onmessage = (ev) => this.handleChannelMessage(ev.data);
      } catch { /* fallback to HTTP relay only */ }
    }

    this.setBots(withBots);
    this.broadcastLocal({ announce: true });
    this.syncHttp({ announce: true });
    this.syncTimer = setInterval(() => {
      this.broadcastLocal();
      this.syncHttp();
    }, 900);

    return this.roomCode;
  }

  leaveRoom() {
    if (this.syncTimer) { clearInterval(this.syncTimer); this.syncTimer = null; }
    if (this.enabled && this.roomCode) {
      this.channel?.postMessage({ type: 'leave', id: this.clientId });
      fetch('/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: this.roomCode, leave: true, id: this.clientId }),
        keepalive: true,
      }).catch(() => {});
    }
    this.channel?.close();
    this.channel = null;
    this.enabled = false;
    this.roomCode = '';
    this.roomGeneration++;
    this.seenEvents.clear();
    this.currentEmote = '';
    this.emoteUntil = 0;
    this.setBots(false);
    for (const id of this.peers.keys()) this.removePeer(id);
  }

  removePeer(id) {
    const peer = this.peers.get(id);
    if (!peer) return;
    this.scene.remove(peer.group);
    // Only dispose per-run resources, never shared avatar meshes/materials.
    peer.tag.material.map?.dispose();
    peer.tag.material.dispose();
    peer.ring.geometry.dispose();
    peer.ring.material.dispose();
    this.peers.delete(id);
  }

  setBots(active) {
    this.botsEnabled = Boolean(active);
    if (!this.botsEnabled) {
      for (const b of this.bots) this.removePeer(b.id);
      this.bots = [];
      return;
    }
    if (this.bots.length) return;
    this.bots = BOT_PROFILES.map((prof, idx) => ({
      ...prof,
      wpIndex: 0,
      x: prof.waypoints[0][0],
      z: prof.waypoints[0][1],
      ry: 0,
      score: 120 + idx * 50,
      chests: 1,
      nextPointAt: performance.now() + 9000 + idx * 4000,
      emote: '👋',
      emoteUntil: performance.now() + 3500,
    }));
  }

  sendEmote(emoji) {
    this.currentEmote = emoji;
    this.emoteUntil = Date.now() + 4000;
    if (this.enabled) {
      const snap = this.getLocalSnapshot();
      this.broadcastLocal({ eventText: `${snap.name} 發送了 ${emoji}!` });
      this.syncHttp({ eventText: `${snap.name} 發送了 ${emoji}!` });
    }
  }

  localPayload() {
    const snap = this.getLocalSnapshot();
    const activeEmote = Date.now() < this.emoteUntil ? this.currentEmote : '';
    return {
      id: this.clientId,
      name: snap.name || 'Player',
      variant: snap.variant || 'classic',
      x: Math.round(snap.x * 100) / 100,
      z: Math.round(snap.z * 100) / 100,
      ry: Math.round(snap.ry * 100) / 100,
      score: snap.score || 0,
      chests: snap.chests || 0,
      moving: Boolean(snap.moving),
      emote: activeEmote,
      emoteAt: this.emoteUntil,
    };
  }

  broadcastLocal({ announce = false, eventText = '' } = {}) {
    if (!this.channel || !this.enabled) return;
    const player = this.localPayload();
    this.channel.postMessage({
      type: 'state',
      player,
      event: announce ? `${player.name} 加入了房間 ${this.roomCode}！` : eventText,
    });
  }

  handleChannelMessage(msg) {
    if (!msg || msg.player?.id === this.clientId) return;
    if (msg.type === 'leave' && msg.id) {
      this.removePeer(msg.id);
      return;
    }
    if (msg.type === 'state' && msg.player) {
      this.upsertPeer(msg.player);
      if (msg.event) this.onToast?.(`👯 ${msg.event}`);
    }
  }

  async syncHttp({ announce = false, eventText = '' } = {}) {
    if (!this.enabled || !this.roomCode) return;
    const generation = this.roomGeneration;
    const player = this.localPayload();
    const event = announce
      ? { text: `${player.name} 加入了房間 ${this.roomCode}！` }
      : eventText ? { text: eventText } : undefined;
    try {
      const res = await fetch('/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: this.roomCode, player, event }),
      });
      if (!res.ok) return;
      const data = await res.json();
      // A slow response from a previous run must not repopulate the map.
      if (!this.enabled || generation !== this.roomGeneration) return;
      if (Array.isArray(data?.players)) {
        const liveIds = new Set(data.players.map(p => p.id));
        for (const p of data.players) {
          if (p.id === this.clientId) continue;
          this.upsertPeer(p);
        }
        for (const [id, peer] of this.peers) {
          if (id.startsWith('bot-')) continue;
          if (!liveIds.has(id) && Date.now() - peer.lastSeen > 8000) {
            this.removePeer(id);
          }
        }
      }
      if (Array.isArray(data?.events)) {
        for (const ev of data.events) {
          if (ev.id && !this.seenEvents.has(ev.id)) {
            this.seenEvents.add(ev.id);
            if (!ev.text.startsWith(player.name)) this.onToast?.(`👯 ${ev.text}`);
          }
        }
      }
    } catch { /* offline / static host still works via BroadcastChannel + bots */ }
  }

  upsertPeer(data) {
    let peer = this.peers.get(data.id);
    if (!peer || peer.variant !== data.variant) {
      if (peer) this.removePeer(data.id);
      const group = new THREE.Group();
      const model = createGirl(data.variant || 'classic');
      model.scale.setScalar(1.45 * (model.userData.baseScale || 1));
      group.add(model);

      // Teal multiplayer ring under classmate's shoes
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.68, 18),
        new THREE.MeshBasicMaterial({ color: 0x5cffe8, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      group.add(ring);

      const tag = makeNameTagSprite(data.name, data.score, data.emote);
      group.add(tag);
      group.position.set(data.x || 0, 0, data.z ?? -15);
      this.scene.add(group);
      peer = {
        id: data.id,
        variant: data.variant || 'classic',
        group,
        model,
        ring,
        tag,
        data,
        targetX: data.x || 0,
        targetZ: data.z ?? -15,
        targetRy: data.ry || 0,
        lastSeen: Date.now(),
      };
      this.peers.set(data.id, peer);
    }

    peer.data = data;
    peer.targetX = data.x;
    peer.targetZ = data.z;
    peer.targetRy = data.ry;
    peer.lastSeen = Date.now();

    const activeEmote = data.emote && (!data.emoteAt || Date.now() < data.emoteAt) ? data.emote : '';
    const nextKey = `${data.name}|${data.score}|${activeEmote}`;
    if (peer.tag.userData.labelKey !== nextKey) {
      peer.group.remove(peer.tag);
      peer.tag.material.map?.dispose();
      peer.tag.material.dispose();
      peer.tag = makeNameTagSprite(data.name, data.score, activeEmote);
      peer.group.add(peer.tag);
    }
  }

  update(dt) {
    const now = performance.now();
    if (this.botsEnabled) {
      const snap = this.getLocalSnapshot();
      for (const b of this.bots) {
        const [wx, wz] = b.waypoints[b.wpIndex];
        const dx = wx - b.x, dz = wz - b.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.5) {
          b.wpIndex = (b.wpIndex + 1) % b.waypoints.length;
        } else {
          const spd = 6.4 * dt;
          b.x += (dx / dist) * spd;
          b.z += (dz / dist) * spd;
          b.ry = Math.atan2(dx, dz);
        }
        if (now > b.nextPointAt) {
          b.score += 35;
          b.nextPointAt = now + 11000 + Math.random() * 6000;
        }
        if (Math.hypot(b.x - snap.x, b.z - snap.z) < 7 && now > b.emoteUntil + 8000) {
          b.emote = ['👋', '🎉', '⭐'][Math.floor(Math.random() * 3)];
          b.emoteUntil = now + 3200;
        }
        this.upsertPeer({
          id: b.id,
          name: b.name,
          variant: b.variant,
          x: b.x,
          z: b.z,
          ry: b.ry,
          score: b.score,
          chests: b.chests,
          moving: dist >= 1.5,
          emote: now < b.emoteUntil ? b.emote : '',
          emoteAt: Date.now() + (now < b.emoteUntil ? 1000 : -1),
        });
      }
    }

    for (const peer of this.peers.values()) {
      const gx = peer.group.position.x;
      const gz = peer.group.position.z;
      const dx = peer.targetX - gx;
      const dz = peer.targetZ - gz;
      const dist = Math.hypot(dx, dz);
      const lerpK = Math.min(1, dt * 8);
      peer.group.position.x += dx * lerpK;
      peer.group.position.z += dz * lerpK;

      let dry = peer.targetRy - peer.model.rotation.y;
      while (dry > Math.PI) dry -= Math.PI * 2;
      while (dry < -Math.PI) dry += Math.PI * 2;
      peer.model.rotation.y += dry * Math.min(1, dt * 10);

      const moving = peer.data.moving || dist > 0.08;
      animateGirl(peer.model, dt, moving ? 0.95 : 0);
    }
  }

  minimapPeers() {
    return [...this.peers.values()].map(p => ({
      x: p.group.position.x,
      z: p.group.position.z,
      name: p.data.name,
      score: p.data.score,
    }));
  }

  scoreboard() {
    const snap = this.getLocalSnapshot();
    const list = [
      { name: `${snap.name || 'You'} (你)`, score: snap.score || 0, chests: snap.chests || 0, self: true },
      ...[...this.peers.values()].map(p => ({
        name: p.data.name,
        score: p.data.score || 0,
        chests: p.data.chests || 0,
        self: false,
      })),
    ];
    return list.sort((a, b) => b.score - a.score);
  }
}
