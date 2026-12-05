import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

function createRoomRelayMiddleware() {
  const rooms = new Map();
  const STALE_MS = 12000;
  const MAX_ROOMS = 80;

  const cleanRoom = (code) => {
    const key = String(code || 'DG88').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'DG88';
    if (!rooms.has(key)) {
      if (rooms.size >= MAX_ROOMS) {
        const oldest = rooms.keys().next().value;
        rooms.delete(oldest);
      }
      rooms.set(key, { players: new Map(), events: [] });
    }
    const room = rooms.get(key);
    const now = Date.now();
    for (const [id, p] of room.players) {
      if (now - p.updatedAt > STALE_MS) room.players.delete(id);
    }
    room.events = room.events.filter(ev => now - ev.at < 15000).slice(-12);
    return { key, room, now };
  };

  return (req, res, next) => {
    if (!req.url?.startsWith('/api/room')) return next();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET') {
      const { key, room } = cleanRoom(url.searchParams.get('room'));
      res.end(JSON.stringify({ room: key, players: [...room.players.values()], events: room.events }));
      return;
    }
    if (req.method === 'POST') {
      let raw = '';
      req.on('data', chunk => { if (raw.length < 16384) raw += chunk; });
      req.on('end', () => {
        try {
          const body = JSON.parse(raw || '{}');
          const { key, room, now } = cleanRoom(body.room);
          if (body.leave && body.id) {
            room.players.delete(String(body.id).slice(0, 32));
          } else if (body.player?.id) {
            const p = body.player;
            const id = String(p.id).slice(0, 32);
            room.players.set(id, {
              id,
              name: String(p.name || 'Classmate').replace(/[<>]/g, '').slice(0, 16),
              variant: String(p.variant || 'classic').slice(0, 16),
              x: Number(p.x) || 0,
              z: Number(p.z) || 0,
              ry: Number(p.ry) || 0,
              score: Math.max(0, Math.round(Number(p.score) || 0)),
              chests: Math.max(0, Math.round(Number(p.chests) || 0)),
              moving: Boolean(p.moving),
              emote: p.emote ? String(p.emote).slice(0, 8) : '',
              emoteAt: Number(p.emoteAt) || 0,
              updatedAt: now,
            });
          }
          if (body.event?.text) {
            room.events.push({
              id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
              text: String(body.event.text).replace(/[<>]/g, '').slice(0, 80),
              at: now,
            });
          }
          res.end(JSON.stringify({ room: key, players: [...room.players.values()], events: room.events }));
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'invalid payload' }));
        }
      });
      return;
    }
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'method not allowed' }));
  };
}

const roomRelayPlugin = {
  name: 'dg-multiplayer-room-relay',
  configureServer(server) {
    server.middlewares.use(createRoomRelayMiddleware());
  },
  configurePreviewServer(server) {
    server.middlewares.use(createRoomRelayMiddleware());
  },
};

export default defineConfig({
  plugins: [roomRelayPlugin],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/examples')) return 'three-addons';
          if (id.includes('node_modules/three')) return 'three-core';
        },
      },
    },
  },
});
